import { jwtDecode } from 'jwt-decode';

const N8N_WEBHOOK_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const INTERNAL_AUTH_SECRET = import.meta.env.VITE_AUTHORIZATION_SECRET || '';

// The patient's Google sign-in pass (ID token) travels in this header, so it is not written
// into web addresses (which end up in server logs).
const ID_TOKEN_HEADER = 'X-Id-Token';
// TEMPORARY: the n8n workflows Reports List, Report Results, View & Download Reports,
// Diet Protocol, View & Download Diet and Yoga still read the pass from the address.
// Once their updated versions (which read the header) are imported, set this to false.
const TOKEN_IN_URL = true;

// Every path the app calls is the exact Webhook path of its n8n workflow (checked
// against the exported workflows). There are no fallback addresses: an unknown
// path would only ever fail, or reach the wrong workflow.

/**
 * Normalizes a patient ID to string and removes any leading '#' or whitespace.
 */
export const normalizePatientId = (id) => {
    if (id === null || id === undefined) return null;
    return String(id).trim().replace(/^#/, '');
};

/**
 * Normalizes an email address.
 */
export const normalizeEmail = (email) => {
    if (!email) return null;
    return String(email).trim().toLowerCase();
};

/**
 * Resolves patient identity from multiple potential sources.
 * Sources are checked in order. First one to provide a valid ID or Email wins.
 */
export const resolvePatientIdentity = (...sources) => {
    let patientId = null;
    let email = null;

    for (const source of sources) {
        if (!source || typeof source !== 'object') continue;

        const foundId = normalizePatientId(
            source.patient_id
            || source.patientId
            || source.id
        );

        if (foundId && !patientId) {
            patientId = foundId;
        }

        const foundEmail = normalizeEmail(
            source.email 
            || source.Email 
            || source['E-mail']
            || source.patient_email
            || source.patientEmail
            || source.user?.email
        );
        if (foundEmail && !email) {
            email = foundEmail;
        }
    }

    return { patientId, email };
};

/**
 * Safely parses a JSON string, returning null on error.
 */
export const parseJsonSafely = (text) => {
    if (!text || !text.trim()) return null;
    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
};

/**
 * Normalizes an identity object to ensure it has patientId and email.
 */
export const normalizeIdentity = (identity) => {
    if (!identity) return { patientId: null, email: null };
    return {
        patientId: normalizePatientId(identity.patientId || identity.patient_id),
        email: normalizeEmail(identity.email)
    };
};

/**
 * Builds the identity parameters (query or body) based on the identity object.
 */
export const buildIdentityParams = (identity, extras = {}, includeToken = true) => {
    const params = { ...extras };

    if (identity?.patientId) {
        params.patient_id = identity.patientId;
    }

    if (identity?.email) {
        params.email = identity.email;
    }

    // Session validation token (request bodies only, unless TOKEN_IN_URL is still on)
    if (includeToken && identity?.idToken) {
        params.idToken = identity.idToken;
    }

    return params;
};

/**
 * Builds a basic webhook URL for a specific path and extra params.
 */
export const buildWebhookUrl = (path, extras = {}) => {
    const sanitizedPath = String(path || '').replace(/^\/+/, '');
    const url = new URL(`${N8N_WEBHOOK_BASE}/${sanitizedPath}`);

    Object.entries(extras).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
            url.searchParams.set(key, value);
        }
    });

    return url.toString();
};

/**
 * Builds a patient-scoped body (for POST) or params (for GET) based on identity.
 */
export const buildPatientScopedBody = (identity, extras = {}) => {
    return buildIdentityParams(identity, extras);
};

/**
 * Builds a patient-scoped URL with identity params in the query string.
 */
export const buildPatientScopedUrl = (path, identity, extras = {}) => {
    const params = buildIdentityParams(identity, extras);
    return buildWebhookUrl(path, params);
};

/**
 * Internal Auth Headers for n8n communication.
 */
export const getInternalAuthHeaders = () => ({
    'Authorization': `Bearer ${INTERNAL_AUTH_SECRET}`
});

/**
 * Fired on window when the Google ID token has expired or n8n rejects it.
 * AuthContext listens for it and signs the user out with a clear message.
 */
export const SESSION_EXPIRED_EVENT = 'curiya:session-expired';

// Shown on the sign-in screen when the access check couldn't be reached (no internet);
// the saved sign-in is kept so "Try Again" can open the app without signing in again
export const OFFLINE_MESSAGE = "We Couldn't Connect. Please Check Your Internet and Try Again.";

export const notifySessionExpired = () => {
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
};

/**
 * True when a Google ID token is past its expiry (with a 30s safety margin).
 * The dev-only mock token never expires.
 */
export const isTokenExpired = (idToken) => {
    if (!idToken || idToken === 'mock-token') return false;
    try {
        const { exp } = jwtDecode(idToken);
        return !exp || exp * 1000 <= Date.now() + 30 * 1000;
    } catch {
        return true;
    }
};

/**
 * True when an n8n response means the ID token was rejected.
 */
export const isTokenRejected = (status, payload) => (
    status === 403 && /idtoken/i.test(String(payload?.reason || payload?.error || ''))
);

/**
 * Fetch helper for an n8n webhook path; handles auth headers and expired tokens.
 */
export const fetchFromWebhook = async (path, options = {}) => {
    const {
        method = 'GET',
        extras = {}, 
        bodyExtras = {},
        identity = {},
        headers = {},
        cache = 'no-store'
    } = options;

    const normalizedMethod = method.toUpperCase();

    // Don't send requests n8n is guaranteed to reject — end the session instead
    if (isTokenExpired(identity?.idToken)) {
        notifySessionExpired();
        throw new Error('Session Expired. Please Sign In Again.');
    }

    // Some n8n DELETE workflows read from the query string instead of the body,
    // so we include identity and extras in the URL for GET and DELETE requests.
    // The sign-in pass goes in the header (DELETE also has it in the body).
    const requestExtras = (normalizedMethod === 'GET' || normalizedMethod === 'DELETE')
        ? buildIdentityParams(identity, extras, normalizedMethod === 'GET' && TOKEN_IN_URL)
        : extras;

    const url = buildWebhookUrl(path, requestExtras);

    // Build the request init
    const init = {
        method: normalizedMethod,
        cache,
        headers: {
            ...getInternalAuthHeaders(),
            ...(identity?.idToken && { [ID_TOKEN_HEADER]: identity.idToken }),
            ...headers
        }
    };

    if (cache === 'no-store') {
        init.headers['Cache-Control'] = 'no-cache, no-store, must-revalidate';
        init.headers['Pragma'] = 'no-cache';
    }

    // Add body if not GET
    if (normalizedMethod !== 'GET') {
        init.headers['Content-Type'] = 'application/json';
        init.body = JSON.stringify(buildIdentityParams(identity, bodyExtras));
    }

    const response = await fetch(url, init);
    const text = await response.text();
    const payload = parseJsonSafely(text);

    if (!response.ok) {
        if (isTokenRejected(response.status, payload) && identity?.idToken !== 'mock-token') {
            notifySessionExpired();
            throw new Error('Session Expired. Please Sign In Again.');
        }
        throw new Error(`Webhook failed with status ${response.status}: ${text}`);
    }

    return payload;
};

/**
 * Scoped fetch helper that resolves patient identity automatically.
 */
export const fetchFromPatientWebhook = async (path, authContext, options = {}) => {
    const { user, patientData, patientId } = authContext;
    const identity = resolvePatientIdentity(patientData, user, { patient_id: patientId });
    
    // Add idToken for session validation
    if (user?.idToken) {
        identity.idToken = user.idToken;
    }

    return fetchFromWebhook(path, {
        ...options,
        identity
    });
};

/**
 * Fetches a private file (e.g. the diet PDF) as a Blob. A plain link can't carry
 * the auth header, so files are fetched here and opened from memory instead.
 */
export const fetchPatientFile = async (path, authContext, extras = {}) => {
    const { user, patientData, patientId } = authContext;
    const identity = resolvePatientIdentity(patientData, user, { patient_id: patientId });

    if (user?.idToken) {
        identity.idToken = user.idToken;
    }

    if (isTokenExpired(identity.idToken)) {
        notifySessionExpired();
        throw new Error('Session Expired. Please Sign In Again.');
    }

    const response = await fetch(buildWebhookUrl(path, buildIdentityParams(identity, extras, TOKEN_IN_URL)), {
        cache: 'no-store',
        headers: {
            ...getInternalAuthHeaders(),
            ...(identity.idToken && { [ID_TOKEN_HEADER]: identity.idToken })
        }
    });

    if (!response.ok) {
        const payload = parseJsonSafely(await response.text());
        if (isTokenRejected(response.status, payload) && identity.idToken !== 'mock-token') {
            notifySessionExpired();
            throw new Error('Session Expired. Please Sign In Again.');
        }
        throw new Error(`File request failed with status ${response.status}`);
    }

    return response.blob();
};

/**
 * Unwraps a payload to find a list of candidates.
 */
const unwrapCandidates = (payload) => {
    if (!payload) return [];
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload.data)) return payload.data;
    if (Array.isArray(payload.patients)) return payload.patients;
    if (Array.isArray(payload.results)) return payload.results;
    if (Array.isArray(payload.items)) return payload.items;
    if (payload.patient && typeof payload.patient === 'object') return [payload.patient];
    if (payload.data && typeof payload.data === 'object') return [payload.data];
    if (typeof payload === 'object') return [payload];
    return [];
};

/**
 * Checks if a candidate record matches the identity.
 */
const matchesIdentity = (candidate, identity) => {
    const candidateIdentity = resolvePatientIdentity(candidate);

    if (identity?.patientId && candidateIdentity.patientId) {
        return candidateIdentity.patientId === identity.patientId;
    }

    if (identity?.email && candidateIdentity.email) {
        return candidateIdentity.email === identity.email;
    }

    return false;
};

/**
 * Normalizes a raw patient record from n8n to match frontend expectations.
 * Maps n8n-specific keys (complaint, consultDate, etc.) to frontend keys (chief_complaint, consult_date, etc.)
 */
export const normalizePatientRecord = (record) => {
    if (!record || typeof record !== 'object') return null;

    // Preserve original fields but ensure preferred keys exist
    const normalized = {
        ...record,
        // Map keys requested by user
        chief_complaint: record.chief_complaint || record.complaint || record.c_o || '',
        consult_date: record.consult_date || record.consultDate || record.date || '',
        follow_up_date: record.follow_up_date || record.followUp || record.follow_up || '',
        
        // Map other common variations
        doctor: record.doctor || record.handled_by || record['Handled by'] || '',
        patient_id: normalizePatientId(record.patient_id || record.patientId || record['Patient ID']),
        email: normalizeEmail(record.email || record.Email || record['Mail ID|email']),
        name: record.name || record.Name || '',
        status: record.status || record.Status || '',
        contact: record.contact || record.Contact || record.phone || ''
    };

    return normalized;
};

/**
 * Selects the best patient record from a payload based on identity.
 */
export const selectScopedPatientRecord = (payload, identity) => {
    const candidates = unwrapCandidates(payload).filter(Boolean);
    if (!candidates.length) {
        return null;
    }

    const exactMatch = candidates.find((candidate) => matchesIdentity(candidate, identity));
    if (exactMatch) {
        return normalizePatientRecord(exactMatch);
    }

    if (candidates.length === 1) {
        return normalizePatientRecord(candidates[0]);
    }

    return null;
};

/**
 * Fetches order tracking data from n8n backend for a paid prescription.
 */
export const getTrackingDetails = async (idToken, patientId) => {
    if (!idToken || !patientId) {
        throw new Error('User token or patient ID missing');
    }

    if (isTokenExpired(idToken)) {
        throw new Error('FORBIDDEN');
    }

    const url = `${N8N_WEBHOOK_BASE}/get-tracking`;
    const response = await fetch(url, {
        method: 'POST',
        headers: {
            ...getInternalAuthHeaders(),
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            idToken,
            patientId
        })
    });

    if (response.status === 401) {
        throw new Error('UNAUTHORIZED');
    }
    if (response.status === 403) {
        throw new Error('FORBIDDEN');
    }
    if (response.status === 404) {
        throw new Error('NOT_FOUND');
    }

    if (!response.ok) {
        throw new Error(`SERVER_ERROR:${response.status}`);
    }

    const text = await response.text();
    return parseJsonSafely(text);
};

export const fetchOrderTracking = async (authContext) => {
    return getTrackingDetails(authContext.user?.idToken, authContext.patientId);
};
