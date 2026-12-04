import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { jwtDecode } from 'jwt-decode';
import {
    fetchFromWebhook,
    resolvePatientIdentity,
    selectScopedPatientRecord,
    SESSION_EXPIRED_EVENT,
    OFFLINE_MESSAGE
} from './patientApi';

const AuthContext = createContext(null);
// Background refresh while the app is on screen — kept low so n8n isn't flooded
const PATIENT_REFRESH_INTERVAL_MS = 5 * 60 * 1000;
// Returning to the app / opening Home only refreshes if the data is older than this
const MIN_REFRESH_GAP_MS = 2 * 60 * 1000;

const SESSION_EXPIRED_MESSAGE = 'Your Session Has Expired. Please Sign In Again.';

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [patientData, setPatientData] = useState(null);
    const [accessError, setAccessError] = useState(null);
    const [loading, setLoading] = useState(true);
    const [patientLoading, setPatientLoading] = useState(false);
    // Bumped on every logout so requests that were in flight can't sign the user back in
    const sessionRef = useRef(0);
    // True when the last access check failed because the network was down (not because access was refused)
    const lastCheckOfflineRef = useRef(false);
    // Time of the last successful patient-data load (drives "Last synchronized")
    const [lastSyncedAt, setLastSyncedAt] = useState(null);
    const lastSyncedRef = useRef(0);

    const markSynced = useCallback(() => {
        const now = Date.now();
        lastSyncedRef.current = now;
        setLastSyncedAt(now);
    }, []);

    // True while a load is already in progress, so callers don't send a duplicate request
    const patientFetchInFlight = useRef(false);

    const isDataFresh = useCallback(() => (
        patientFetchInFlight.current || Date.now() - lastSyncedRef.current < MIN_REFRESH_GAP_MS
    ), []);

    const logout = useCallback((message) => {
        sessionRef.current += 1;
        lastSyncedRef.current = 0;
        setLastSyncedAt(null);
        const errorMsg = typeof message === 'string' ? message : null;
        setUser(null);
        setIsAuthenticated(false);
        setPatientData(null);
        setPatientLoading(false);
        setAccessError(errorMsg);
        localStorage.removeItem('curiya_user');
    }, []);

    // Any API call that finds the Google token expired/rejected ends the session
    useEffect(() => {
        const handleSessionExpired = () => logout(SESSION_EXPIRED_MESSAGE);
        window.addEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
        return () => window.removeEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
    }, [logout]);

    const fetchPatientData = useCallback(async (authenticatedUser, isSilent = false) => {
        if (!authenticatedUser?.email) return null;

        if (import.meta.env.DEV && authenticatedUser?.idToken === 'mock-token') {
            const mockRecord = {
                patient_id: 'CW-P-000',
                name: 'Test Patient',
                doctor: 'Dr. Test',
                chief_complaint: 'Acidity Management',
                consult_date: '25 Jan, 2025',
                follow_up_date: '30 Jan, 2026',
                status: 'Payment Link Ready',
                quote: "Healing takes time, and asking for help is a courageous step."
            };
            setPatientData(mockRecord);
            setAccessError(null);
            markSynced();
            return mockRecord;
        }

        if (!isSilent) {
            setPatientLoading(true);
        }

        patientFetchInFlight.current = true;
        try {
            const session = sessionRef.current;
            const identity = resolvePatientIdentity(authenticatedUser);
            identity.idToken = authenticatedUser.idToken;

            const payload = await fetchFromWebhook('fetch-patient', {
                method: 'POST',
                identity
            });
            if (session !== sessionRef.current) return null;

            if (payload) {
                const record = selectScopedPatientRecord(payload, identity);
                if (record) {
                    setPatientData(record);
                    setAccessError(null);
                    markSynced();
                    return record;
                } else {
                    console.warn('Patient identity resolved but no record found in payload');
                    setPatientData(null);
                }
            }
            return null;
        } catch (err) {
            console.error('Patient data fetch failed:', err);
            if (!isSilent) {
                // Technical details stay in the console; the screen shows a friendly message
                setAccessError("We Couldn't Load Your Details. Please Try Again.");
            }
            throw err;
        } finally {
            patientFetchInFlight.current = false;
            setPatientLoading(false);
        }
    }, [markSynced]);

    const verifyAccess = useCallback(async (token, isSilent = false) => {
        lastCheckOfflineRef.current = false;
        if (!token) {
            console.warn('⚠️ verifyAccess called without token');
            if (!isSilent) logout();
            return false;
        }

        if (import.meta.env.DEV && token === 'mock-token') {
            const workerUser = {
                email: 'test@example.com',
                name: 'Test Patient',
                picture: '',
                id: 'mock-id',
                idToken: 'mock-token',
                allowed: true
            };
            setUser(workerUser);
            setIsAuthenticated(true);
            setAccessError(null);
            return workerUser;
        }

        try {
            const session = sessionRef.current;
            const authResponse = await fetch(`https://solitary-frost-385a.curiyawellness.workers.dev/`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            const authData = await authResponse.json();
            if (session !== sessionRef.current) return false;

            if (!authResponse.ok) {
                throw new Error("Worker request failed");
            }

            if (authData.allowed === true) {
                const workerUser = authData.user || {};
                setUser(workerUser);
                setIsAuthenticated(true);
                setAccessError(null);
                return workerUser;
            } else {
                setUser(null);
                setIsAuthenticated(false);
                throw new Error(authData.reason || "Access Denied.");
            }
        } catch (err) {
            console.error('Access verification failed:', err);
            // fetch() throws a TypeError only when the request never got an answer (no internet)
            if (err instanceof TypeError) lastCheckOfflineRef.current = true;
            if (!isSilent) {
                setAccessError(lastCheckOfflineRef.current ? OFFLINE_MESSAGE : (err.message || 'System Offline. Please Try Again Later.'));
            }
            return false;
        }
    }, [logout]);

    const getValidToken = useCallback(async () => {
        if (!user?.idToken) {
            throw new Error('No User Session Found. Please Log In.');
        }

        if (import.meta.env.DEV && user.idToken === 'mock-token') {
            return 'mock-token';
        }

        try {
            const decoded = jwtDecode(user.idToken);
            const expiresAt = decoded.exp * 1000;
            const now = Date.now();
            const fiveMinutes = 5 * 60 * 1000;

            if (now >= expiresAt - fiveMinutes) {
                logout(SESSION_EXPIRED_MESSAGE);
                throw new Error(SESSION_EXPIRED_MESSAGE);
            }
            return user.idToken;
        } catch (error) {
            if (error.message === SESSION_EXPIRED_MESSAGE) {
                throw error;
            }
            throw new Error('Failed to Validate Session. Please Log In Again.');
        }
    }, [user, logout]);

    const login = useCallback(async (credentialResponse) => {
        try {
            const idToken = credentialResponse.credential;
            // jwtDecode reads names written in any language correctly (plain atob doesn't)
            const payload = jwtDecode(idToken);
            const email = payload.email?.toLowerCase().trim();

            const userData = {
                email: email,
                name: payload.name,
                picture: payload.picture,
                id: payload.sub,
                idToken: idToken
            };

            const workerUser = await verifyAccess(userData.idToken);
            if (workerUser) {
                const finalUser = { ...userData, ...workerUser };
                setUser(finalUser);
                localStorage.setItem('curiya_user', JSON.stringify(finalUser));
                // A failed patient load shows its own message and Try Again on Home
                await fetchPatientData(finalUser).catch(() => null);
                return finalUser;
            }
        } catch (error) {
            console.error('✗ LOGIN FAILED:', error);
            throw error;
        }
    }, [fetchPatientData, verifyAccess]);

    const refreshData = useCallback(async (isSilent) => {
        const session = sessionRef.current;
        try {
            const validToken = await getValidToken();
            if (session !== sessionRef.current) return false;
            const workerUser = await verifyAccess(validToken, isSilent);
            if (!workerUser || session !== sessionRef.current) {
                return false;
            }

            const refreshedUser = { ...user, ...workerUser, idToken: validToken };
            setUser(refreshedUser);
            localStorage.setItem('curiya_user', JSON.stringify(refreshedUser));
            // await, so a failed load is handled here instead of surfacing as an unhandled error
            return await fetchPatientData(refreshedUser, isSilent);
        } catch (e) {
            console.error('Refresh failed:', e);
            return false;
        }
    }, [fetchPatientData, getValidToken, user, verifyAccess]);

    // Opens the saved sign-in when the app starts (and again from "Try Again" after a connection problem)
    const restoreSession = useCallback(async () => {
        let savedUser = localStorage.getItem('curiya_user');
        if (import.meta.env.DEV && !savedUser) {
            const mockUser = {
                email: 'test@example.com',
                name: 'Test Patient',
                picture: '',
                id: 'mock-id',
                idToken: 'mock-token'
            };
            localStorage.setItem('curiya_user', JSON.stringify(mockUser));
            savedUser = JSON.stringify(mockUser);
        }
        if (savedUser) {
            try {
                const parsedUser = JSON.parse(savedUser);
                const workerUser = await verifyAccess(parsedUser.idToken, true);
                if (workerUser) {
                    const mergedUser = { ...parsedUser, ...workerUser, idToken: parsedUser.idToken };
                    setUser(mergedUser);
                    await fetchPatientData(mergedUser, true).catch(() => null);
                } else if (lastCheckOfflineRef.current) {
                    // No internet: keep the saved sign-in and offer Try Again instead of signing out
                    setAccessError(OFFLINE_MESSAGE);
                } else {
                    localStorage.removeItem('curiya_user');
                }
            } catch (error) {
                console.error('❌ Failed to parse saved user:', error);
                localStorage.removeItem('curiya_user');
            }
        }
        setLoading(false);
    }, [fetchPatientData, verifyAccess]);

    const retrySession = useCallback(async () => {
        setAccessError(null);
        setLoading(true);
        await restoreSession();
    }, [restoreSession]);

    useEffect(() => {
        restoreSession();
    }, [restoreSession]);

    useEffect(() => {
        if (!isAuthenticated || !user?.idToken) return undefined;

        const refreshLivePatientData = () => {
            if (document.visibilityState === 'hidden') return;
            if (isDataFresh()) return;
            refreshData(true).catch((error) => {
                console.error('Silent patient refresh failed:', error);
            });
        };

        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                refreshLivePatientData();
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);
        // Restarts after every refresh (refreshData changes), so it fires 5 min after the last one
        const timer = setInterval(refreshLivePatientData, PATIENT_REFRESH_INTERVAL_MS);
        return () => {
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            clearInterval(timer);
        };
    }, [isAuthenticated, isDataFresh, refreshData, user?.idToken]);

    const authValue = React.useMemo(() => ({
        user,
        patientData,
        patientId: resolvePatientIdentity(patientData, user).patientId,
        accessError,
        login,
        logout,
        getValidToken,
        refreshData,
        fetchPatientData,
        retrySession,
        isAuthenticated,
        isVerifying: loading,
        patientLoading,
        loading,
        lastSyncedAt,
        isDataFresh
    }), [
        user, patientData, accessError, login, logout, getValidToken,
        refreshData, fetchPatientData, retrySession, isAuthenticated, loading, patientLoading,
        lastSyncedAt, isDataFresh
    ]);

    return (
        <AuthContext.Provider value={authValue}>
            {children}
        </AuthContext.Provider>
    );
};

// eslint-disable-next-line react-refresh/only-export-components -- the hook belongs with its provider
export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
