import React, { useState, useEffect, useRef, useCallback } from 'react';
import HeroBanner from '../components/ui/HeroBanner';
import { Sprout, Leaf, AlertCircle, RefreshCw } from 'lucide-react';
import BillSummary from '../components/features/prescription/BillSummary';
import MedicineList from '../components/features/prescription/MedicineList';
import OrderStatus from '../components/features/prescription/OrderStatus';
import { useAuth } from '../services/AuthContext';
import { BriefCard, SectionLabel, ContentLoader } from '../components/ui/PageSections';
import {
    fetchFromPatientWebhook
} from '../services/patientApi';

// What n8n's payment result means for the page: 'success', 'failed' or null (nothing to show).
// `attempt` is the result as it stood when the patient tapped Pay (null if they haven't):
// during an attempt only a newer result counts, because Notion keeps the last failure
// until the new attempt's result arrives.
const readPaymentOutcome = (payment, attempt) => {
    const status = payment?.status;
    if (status === 'PAID') return 'success';
    if (!attempt) return status === 'FAILED' ? 'failed' : null;

    const time = payment?.time || '';
    const isNewResult = time ? time !== attempt.time : attempt.status !== 'FAILED';
    return status === 'FAILED' && isNewResult ? 'failed' : null;
};

const Prescription = ({ onBack }) => {
    const auth = useAuth();
    const { user, patientId } = auth;
    const idToken = user?.idToken;
    // Latest sign-in details, read when a request goes out. A background refresh of the
    // patient record must not reload (and blank) the bill while the patient is reading it.
    const authRef = useRef(auth);
    useEffect(() => {
        authRef.current = auth;
    });
    const [localPatientData, setLocalPatientData] = useState(null);
    const hasDataRef = useRef(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    // Payment Polling States
    const [isPolling, setIsPolling] = useState(false);
    const [pollOutcome, setPollOutcome] = useState(null);
    const [pollingStartTime, setPollingStartTime] = useState(null);
    // The payment result when the patient tapped Pay; cleared once the attempt's result is in
    const payAttempt = useRef(null);

    const fetchPrescriptionData = useCallback(async (isSilent = false) => {
        if (!authRef.current.user?.idToken) return;

        if (!isSilent) {
            setLoading(true);
            setError(false);
        }

        try {
            // Using POST as primary for medicines to ensure body identity is accepted
            const data = await fetchFromPatientWebhook('fetch-medicines', authRef.current, {
                method: 'POST'
            });

            if (data) {
                setLocalPatientData(data);
                hasDataRef.current = true;
                setError(false);

                // Detect Payment Outcomes
                const outcome = readPaymentOutcome(data.payment, payAttempt.current);
                if (outcome) {
                    payAttempt.current = null;
                    setPollOutcome(outcome);
                    setIsPolling(false);
                } else if (!payAttempt.current) {
                    // Nothing in progress and nothing to report (e.g. a new bill) → show the bill
                    setPollOutcome(null);
                }
            }
            // An empty answer means nothing has been prescribed yet ("on its way" below)
        } catch (err) {
            console.error('Prescription fetch failed:', err);
            // A quiet background check that fails keeps what's already on screen
            if (!isSilent || !hasDataRef.current) setError(true);
        } finally {
            setLoading(false);
        }
    }, []);

    const isFetching = useRef(false);

    const performFetch = useCallback(async (isSilent = false) => {
        if (!authRef.current.user?.idToken || isFetching.current) return;
        if (document.visibilityState === 'hidden' && isSilent) return;

        isFetching.current = true;
        try {
            await fetchPrescriptionData(isSilent);
        } finally {
            isFetching.current = false;
        }
    }, [fetchPrescriptionData]);

    // Initial fetch (quiet if the list is already showing) and a quiet check when the app comes back
    useEffect(() => {
        if (!idToken) return undefined;
        performFetch(hasDataRef.current);

        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                performFetch(true);
            }
        };
        document.addEventListener('visibilitychange', handleVisibilityChange);

        return () => {
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, [patientId, idToken, performFetch]);

    // Payment Polling Logic
    useEffect(() => {
        let pollTimer;

        if (isPolling && !pollOutcome) {
            pollTimer = setInterval(() => {
                performFetch(true);

                // Check for Timeout (10 minutes)
                if (pollingStartTime && (Date.now() - pollingStartTime >= 10 * 60 * 1000)) {
                    setPollOutcome('timeout');
                    setIsPolling(false);
                }
            }, 10000);
        } else if (pollOutcome === 'success') {
            pollTimer = setInterval(() => {
                performFetch(true);
            }, 30000);
        }

        return () => {
            if (pollTimer) {
                clearInterval(pollTimer);
            }
        };
    }, [isPolling, pollOutcome, pollingStartTime, performFetch]);

    const rememberCurrentResult = () => {
        const payment = localPatientData?.payment;
        payAttempt.current = { status: payment?.status || '', time: payment?.time || '' };
    };

    const handlePayInitiated = () => {
        rememberCurrentResult();
        setIsPolling(true);
        setPollingStartTime(Date.now());
        setPollOutcome(null);
    };

    // "Check Again" after a timeout: still the same attempt, so keep what was remembered at the tap
    const handleRestartPolling = () => {
        if (!payAttempt.current) rememberCurrentResult();
        setIsPolling(true);
        setPollingStartTime(Date.now());
        setPollOutcome(null);
    };

    const colors = {
        g1: '#1a3d18',
        g2: '#3f6437',
        g3: '#4a7a40',
        g4: '#5a8a50',
        g5: '#7fa673',
        g6: '#c9dec2',
    };

    const renderHeroBanner = (medCount = null, isLoadingCount = false) => (
        <HeroBanner
            title="Herbs & Supplements"
            label="WELLNESS PLAN"
            onBack={onBack}
            backText="Back to Protocol"
            badge={isLoadingCount ? "--" : `${medCount || 0} Item${medCount === 1 ? '' : 's'}`}
        />
    );

    // Shown straight away on every state; only the supplements wait for the server
    const renderIntro = (medCount = null, isLoadingCount = false) => (
        <>
            {renderHeroBanner(medCount, isLoadingCount)}
            <BriefCard icon={Leaf} title="Your Personalised Healing Protocol" subtitle="Chosen for Your Healing">
                Natural Supplements Prescribed by Your Practitioner, with Dosage and How to Take Them.
            </BriefCard>
            <SectionLabel>YOUR SUPPLEMENTS</SectionLabel>
        </>
    );

    if (loading && !localPatientData) {
        return (
            <div>
                {renderIntro(0, true)}
                <ContentLoader count={3} />
            </div>
        );
    }

    const prescriptions = localPatientData?.prescriptions || [];
    const billing = localPatientData?.billing;
    const hasMedicines = prescriptions.length > 0;
    const hasBilling = hasMedicines && billing && (billing.total > 0 || billing.total_payable > 0);

    // Couldn't reach the server: say so plainly and offer Try Again
    if (error && !localPatientData) {
        return (
            <div>
                {renderIntro()}
                <div className="animate-slide-up" style={{
                    padding: '32px 24px', borderRadius: '20px', textAlign: 'center',
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px',
                    background: 'var(--glass-bg)', border: 'var(--glass-border)', boxShadow: 'var(--glass-shadow)',
                }}>
                    <AlertCircle size={32} style={{ color: '#d97706', opacity: 0.85 }} />
                    <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.1rem', fontWeight: 700, color: colors.g1, margin: 0 }}>
                        Could Not Load Your Supplements
                    </h2>
                    <p style={{ fontSize: '0.9rem', color: 'var(--color-secondary)', lineHeight: 1.6, maxWidth: '260px', margin: 0 }}>
                        Please Check Your Internet Connection and Try Again.
                    </p>
                    <button
                        type="button"
                        onClick={() => performFetch(false)}
                        className="btn-primary"
                        style={{ width: 'auto', margin: '6px auto 0', padding: '10px 22px', fontSize: '0.9rem' }}
                    >
                        <RefreshCw size={15} /> Try Again
                    </button>
                </div>
            </div>
        );
    }

    if (!localPatientData || (!hasMedicines && !hasBilling)) {
        return (
            <div>
                {renderIntro()}

                <div style={{
                    padding: '40px 24px',
                    borderRadius: '20px',
                    textAlign: 'center',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '12px',
                    background: 'var(--glass-bg)',
                    backdropFilter: 'blur(var(--glass-blur)) saturate(var(--glass-saturate))',
                    WebkitBackdropFilter: 'blur(var(--glass-blur)) saturate(var(--glass-saturate))',
                    border: 'var(--glass-border)',
                    boxShadow: 'var(--glass-shadow)',
                    position: 'relative',
                    overflow: 'hidden'
                }}>
                    <div style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        height: '60px',
                        background: 'linear-gradient(180deg, rgba(255, 255, 255, 0.12) 0%, rgba(255, 255, 255, 0) 100%)',
                        zIndex: 1,
                        pointerEvents: 'none'
                    }} />
                    <Sprout size={40} strokeWidth={1.5} style={{ color: '#3f6437', opacity: 0.75 }} />
                    <h2 style={{
                        fontFamily: 'var(--font-heading)',
                        fontSize: '1.2rem',
                        fontWeight: 700,
                        color: colors.g1,
                        margin: 0,
                    }}>
                        Your Wellness Plan Is on Its Way
                    </h2>
                    <p style={{
                        fontFamily: 'var(--font-body)',
                        fontSize: '0.95rem',
                        color: 'var(--color-secondary)',
                        lineHeight: 1.6,
                        maxWidth: '260px',
                        margin: 0,
                        opacity: 0.85,
                    }}>
                        Your Personalised Natural Supplement Protocol Is Being Carefully Put Together by Your Health Practitioner. Check Back Soon.
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div>
            {renderIntro(prescriptions.length)}

            {hasMedicines && (
                <MedicineList medicines={prescriptions} />
            )}

            {/* Show Order Status if payment is successful/processed */}
            {pollOutcome === 'success' && (
                <OrderStatus patientData={localPatientData} />
            )}

            {/* Always show Bill Summary if billing data exists, regardless of payment status */}
            {hasBilling && (
                <div className="animate-slide-up" style={{ animationDelay: '0.2s', opacity: 0, zIndex: 1 }}>
                    <BillSummary
                        billing={billing}
                        payment={localPatientData.payment}
                        pollOutcome={pollOutcome}
                        isWaiting={isPolling && !pollOutcome}
                        onPayInitiated={handlePayInitiated}
                        onRestartPolling={handleRestartPolling}
                        patientId={patientId}
                    />
                </div>
            )}
        </div>
    );
};

export default Prescription;
