import React, { useState, useEffect, useRef } from 'react';
import GreetingCard from '../components/features/home/GreetingCard';
import ConsultationInfo from '../components/features/home/ConsultationInfo';
import ContactModal from '../components/features/home/ContactModal';
import RescheduleModal from '../components/features/home/RescheduleModal';
import FollowUpReminder from '../components/features/home/FollowUpReminder';
import {
    MAX_CHANGES, WINDOW_DAYS, REMINDER_DAYS, localDayKey, toDayKey, addDays, daysBetween
} from '../components/features/home/followUpDates';
import { RefreshCw, AlertCircle } from 'lucide-react';
import { useAuth } from '../services/AuthContext';
import GlobalShimmer from '../components/ui/GlobalShimmer';
import QueryBanner from '../components/ui/QueryBanner';
import '../components/ui/shimmer.css';

const pickFirst = (...values) => values.find((value) => value !== undefined && value !== null && value !== '');

const Home = () => {
    const { user, patientData, patientId, refreshData, loading, patientLoading, accessError, lastSyncedAt, isDataFresh } = useAuth();
    const isFetching = useRef(false);
    const [isContactOpen, setIsContactOpen] = useState(false);
    const [contactCategory, setContactCategory] = useState(undefined);
    const [isRescheduleOpen, setIsRescheduleOpen] = useState(false);
    // The patient's own change, shown straight away until the next sync brings it back from Notion
    const [localChange, setLocalChange] = useState(null);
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

    // Follow-up: the local change wins only while Notion still shows the date it replaced
    const savedFollowUpKey = toDayKey(currentPatient.followUpDate);
    const change = localChange && localChange.from === savedFollowUpKey ? localChange : null;
    const followUpKey = change ? change.date : savedFollowUpKey;
    const followUpSlot = change ? change.slot : (activeData?.follow_up_slot || '');
    const rescheduledBy = change ? 'Patient' : (activeData?.rescheduled_by || '');
    const changesUsed = change ? change.used : (Number(activeData?.reschedule_count) || 0);
    const originalKey = toDayKey(activeData?.original_follow_up) || savedFollowUpKey;
    const lastAllowedKey = originalKey ? addDays(originalKey, WINDOW_DAYS) : null;
    const todayKey = localDayKey();
    const daysUntil = followUpKey ? daysBetween(todayKey, followUpKey) : null;
    const isActivePatient = currentPatient.status !== 'Dropped';
    const changesLeft = Math.max(0, MAX_CHANGES - changesUsed);
    const canReschedule = !!followUpKey && isActivePatient && changesLeft > 0
        && !!lastAllowedKey && lastAllowedKey >= addDays(todayKey, 1);
    const showReminder = !!followUpKey && isActivePatient && daysUntil >= 0
        && (daysUntil <= REMINDER_DAYS || rescheduledBy === 'Team');

    const openContact = (category) => {
        setContactCategory(category);
        setIsContactOpen(true);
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

    // Loading finished without the patient's details: say so and offer Try Again,
    // instead of showing "--/--/--" and "Consultation Pending" as if they were real
    if (!patientData) {
        return (
            <div>
                <div className="animate-slide-up" style={{ animationDelay: '0.1s' }}>
                    <GreetingCard name={currentPatient.name} quote={currentPatient.quote} />
                </div>

                <div className="animate-slide-up" role="alert" style={{
                    animationDelay: '0.2s', opacity: 0,
                    background: 'var(--color-surface)', border: '1px solid var(--color-border)',
                    boxShadow: 'var(--shadow-card)', borderRadius: 'var(--radius-lg)',
                    padding: '28px 22px', marginBottom: '16px', textAlign: 'center',
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px',
                }}>
                    <AlertCircle size={30} color="#d97706" />
                    <h3 style={{ fontSize: '1.05rem', margin: 0 }}>We Couldn't Load Your Details</h3>
                    <p style={{ fontSize: '0.88rem', color: 'var(--color-secondary)', lineHeight: 1.55, maxWidth: '270px', margin: 0 }}>
                        Please Check Your Internet Connection and Try Again. If This Keeps Happening, Talk to Us.
                    </p>
                    <button
                        type="button"
                        onClick={() => refreshDataRef.current(false)}
                        className="btn-primary"
                        style={{ width: 'auto', margin: '8px auto 0', padding: '10px 22px', fontSize: '0.9rem' }}
                    >
                        <RefreshCw size={15} /> Try Again
                    </button>
                </div>

                <div className="animate-slide-up" style={{ animationDelay: '0.3s' }}>
                    <QueryBanner
                        type="amber"
                        title="Have a Question About Your Care?"
                        buttonText="Talk to Us"
                        onClick={() => openContact(undefined)}
                        className="action-card"
                    />
                </div>

                <ContactModal
                    isOpen={isContactOpen}
                    onClose={() => setIsContactOpen(false)}
                    initialCategory={contactCategory}
                    patientId={currentPatient.id}
                />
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
                    <span>Using Offline Data. Attempting to Sync...</span>
                </div>
            )}

            <div className="animate-slide-up" style={{ animationDelay: '0.1s' }}>
                <GreetingCard name={currentPatient.name} quote={currentPatient.quote} />
            </div>

            {showReminder && (
                <div className="animate-slide-up" style={{ animationDelay: '0.15s' }}>
                    <FollowUpReminder
                        dateKey={followUpKey}
                        daysUntil={daysUntil}
                        slot={followUpSlot}
                        movedByTeam={rescheduledBy === 'Team'}
                        canReschedule={canReschedule}
                        changesLeft={changesLeft}
                        onReschedule={() => setIsRescheduleOpen(true)}
                        onContact={() => openContact('medical')}
                    />
                </div>
            )}

            <div className="animate-slide-up" style={{ animationDelay: '0.2s' }}>
                <ConsultationInfo
                    doctor={currentPatient.doctor}
                    complaint={currentPatient.chiefComplaint}
                    consultDate={currentPatient.consultDate}
                    followUp={followUpKey || currentPatient.followUpDate}
                    status={currentPatient.status}
                    followUpSlot={followUpSlot}
                    rescheduledBy={rescheduledBy}
                    changesUsed={changesUsed}
                    maxChanges={MAX_CHANGES}
                    canReschedule={canReschedule}
                    onReschedule={() => setIsRescheduleOpen(true)}
                    onContact={() => openContact('medical')}
                />
            </div>

            <div className="animate-slide-up" style={{ animationDelay: '0.3s' }}>
                <QueryBanner
                    type="amber"
                    title="Have a Question About Your Care?"
                    buttonText="Talk to Us"
                    onClick={() => openContact(undefined)}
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

            <RescheduleModal
                isOpen={isRescheduleOpen}
                onClose={() => setIsRescheduleOpen(false)}
                currentDate={followUpKey}
                currentSlot={followUpSlot}
                lastDate={lastAllowedKey}
                changesLeft={changesLeft}
                onContact={() => {
                    setIsRescheduleOpen(false);
                    openContact('medical');
                }}
                onRescheduled={({ date, slot, used }) => {
                    setLocalChange({ from: savedFollowUpKey, date, slot, used: used || changesUsed + 1 });
                    refreshDataRef.current(true);
                }}
            />

            <ContactModal
                isOpen={isContactOpen}
                onClose={() => setIsContactOpen(false)}
                initialCategory={contactCategory}
                patientId={currentPatient.id}
            />

        </div>
    );
};

export default Home;
