import React, { useState, useEffect, useRef } from 'react';
import GreetingCard from '../components/features/home/GreetingCard';
import ConsultationInfo from '../components/features/home/ConsultationInfo';
import ContactModal from '../components/features/home/ContactModal';
import { RefreshCw } from 'lucide-react';
import { useAuth } from '../services/AuthContext';
import GlobalShimmer from '../components/ui/GlobalShimmer';
import QueryBanner from '../components/ui/QueryBanner';
import '../components/ui/shimmer.css';

const pickFirst = (...values) => values.find((value) => value !== undefined && value !== null && value !== '');

const Home = () => {
    const { user, patientData, patientId, refreshData, loading, patientLoading, accessError, lastSyncedAt, isDataFresh } = useAuth();
    const isFetching = useRef(false);
    const [isContactOpen, setIsContactOpen] = useState(false);
    // Only changes after a successful load (set in AuthContext), never on a failed refresh
    const lastUpdated = lastSyncedAt
        ? new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : '--';

    // refreshData changes identity every time it updates the user, so read it from a
    // ref — depending on it directly re-triggers this effect after each refresh (a loop).
    const refreshDataRef = useRef(refreshData);
    useEffect(() => {
        refreshDataRef.current = refreshData;
    }, [refreshData]);

    // Sync visibility and data
    useEffect(() => {
        if (!user?.idToken) return;

        const performRefresh = async (isSilent = false) => {
            if (isFetching.current) return;
            if (document.visibilityState === 'hidden' && isSilent) return;

            isFetching.current = true;
            try {
                await refreshDataRef.current(isSilent);
            } finally {
                isFetching.current = false;
            }
        };

        // Silent refresh on mount, skipped if the data was loaded moments ago
        // (opening the Home tab shouldn't hit n8n every time)
        if (!isDataFresh()) performRefresh(true);
        // Periodic refresh is handled by the AuthContext interval
    }, [user?.idToken, isDataFresh]);

    const activeData = patientData || {};

    const currentPatient = {
        id: pickFirst(
            activeData?.patient_id,
            activeData?.patientId,
            activeData?.['Patient ID'],
            activeData?.id,
            patientId
        ),
        name: pickFirst(
            activeData?.name,
            activeData?.Name,
            user?.name,
            'Wellness Guest'
        ),
        doctor: pickFirst(
            activeData?.doctor,
            activeData?.handled_by,
            activeData?.['Handled by'],
            'Consultant Assigned'
        ),
        chiefComplaint: pickFirst(
            activeData?.chief_complaint,
            activeData?.complaint,
            activeData?.['Chief Complaint'],
            activeData?.['C/o'],
            'Consultation Pending'
        ),
        consultDate: pickFirst(
            activeData?.consult_date,
            activeData?.consultDate,
            activeData?.Date,
            '--/--/--'
        ),
        followUpDate: pickFirst(
            activeData?.follow_up_date,
            activeData?.followUp,
            activeData?.['Follow-up'],
            '--/--/--'
        ),
        status: pickFirst(
            activeData?.status,
            activeData?.Status,
            'Processing'
        ),
        quote: pickFirst(
            activeData?.quote,
            "Healing is a journey, not a destination."
        )
    };

    if (!user) return null;

    if ((loading || patientLoading) && !patientData) {
        return (
            <div>
                <GlobalShimmer type="greeting" style={{ marginBottom: '16px' }} />
                <GlobalShimmer type="card" count={2} />
            </div>
        );
    }

    return (
        <div>
            {/* Non-blocking Connection Info */}
            {accessError && patientData && (
                <div style={{
                    background: '#fffbf0',
                    borderRadius: '16px',
                    padding: '10px 16px',
                    marginBottom: '16px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    color: '#D97706',
                    fontSize: '0.85rem',
                    border: '1px solid rgba(217, 119, 6, 0.2)'
                }}>
                    <RefreshCw size={14} className="animate-spin" />
                    <span>Using offline data. Attempting to sync...</span>
                </div>
            )}

            <div className="animate-slide-up" style={{ animationDelay: '0.1s' }}>
                <GreetingCard name={currentPatient.name} quote={currentPatient.quote} />
            </div>

            <div className="animate-slide-up" style={{ animationDelay: '0.2s' }}>
                <ConsultationInfo
                    doctor={currentPatient.doctor}
                    complaint={currentPatient.chiefComplaint}
                    consultDate={currentPatient.consultDate}
                    followUp={currentPatient.followUpDate}
                    status={currentPatient.status}
                />
            </div>

            <div className="animate-slide-up" style={{ animationDelay: '0.3s' }}>
                <QueryBanner
                    type="green"
                    title="Have a question about your care?"
                    buttonText="Talk to us"
                    onClick={() => setIsContactOpen(true)}
                    className="action-card"
                />
            </div>

            <p style={{
                textAlign: 'center',
                fontSize: '0.75rem',
                color: 'var(--color-text-muted)',
                marginTop: '12px',
                fontStyle: 'italic'
            }}>
                Last Synchronized: {lastUpdated}
            </p>

            <ContactModal
                isOpen={isContactOpen}
                onClose={() => setIsContactOpen(false)}
                patientId={currentPatient.id}
            />

            <style>{`
                @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
                .animate-spin { animation: spin 2s linear infinite; }
            `}</style>
        </div>
    );
};

export default Home;
