import React, { useState, useEffect, useCallback } from 'react';
import { Pill, Utensils, Zap, Moon, ChevronRight, FileText } from 'lucide-react';
import HeroBanner from '../components/ui/HeroBanner';
import { BriefCard, SectionLabel, ContentLoader } from '../components/ui/PageSections';
import Prescription from './Prescription';
import LabReports from './LabReports';
import DietProtocol from '../components/features/protocol/DietProtocol';
import RelaxationPlayer from '../components/features/protocol/RelaxationPlayer';
import { useAuth } from '../services/AuthContext';
import { fetchFromWebhook } from '../services/patientApi';
import { useBackButton } from '../services/backButton';
import { openExternal } from '../services/links';

const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

// "Today", "Tomorrow", or "Mon, 7 Dec" for a session start
const describeSessionDay = (isoString) => {
    if (!isoString) return 'Today';
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return 'Today';
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    if (sameDay(date, today)) return 'Today';
    if (sameDay(date, tomorrow)) return 'Tomorrow';
    return date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
};

const ProtocolGrid = ({ onSelect, flags = {} }) => {
    const items = [
        // Earthy icon colours: olive, turmeric, terracotta, ochre, dusk plum
        { id: 'meds', label: 'Herbs & Supplements', subline: 'Your Prescribed Formulas', icon: Pill, color: 'rgba(63,100,55,0.12)', iconColor: '#3f6437' },
        { id: 'reports', label: 'Lab Reports', subline: 'Track Your Diagnostics', icon: FileText, color: 'rgba(217,119,6,0.12)', iconColor: '#d97706' },
        { id: 'diet', label: 'Nutrition Plan', subline: 'Your Personalised Diet', icon: Utensils, color: 'rgba(184,92,56,0.12)', iconColor: '#b85c38' },
        { id: 'yoga', label: 'Yoga Therapy', subline: 'Movement For Healing', icon: Zap, color: 'rgba(161,98,7,0.12)', iconColor: '#a16207' },
        { id: 'sleep', label: 'Sleep & Recovery', subline: 'Rest Is Part Of Healing', icon: Moon, color: 'rgba(124,90,115,0.12)', iconColor: '#7c5a73', enabled: flags.audio_enabled !== false }
    ].filter(item => item.enabled !== false);

    return (
        <div>
            <HeroBanner
                title="Your Wellness Plan"
                subtitle="Crafted by Curiya's Wellness Experts"
                label="CURATED FOR YOU"
            />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '12px' }}>
                {items.map((item) => (
                    <div key={item.id}>
                        <button
                            onClick={() => onSelect(item.id)}
                            className="glass-card action-card"
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                padding: '20px 24px',
                                cursor: 'pointer',
                                textAlign: 'left',
                                background: 'var(--glass-bg)',
                                border: 'var(--glass-border)',
                                borderRadius: 'var(--radius-lg)',
                                width: '100%',
                                marginBottom: 0,
                            }}
                        >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                            <div className="glass-bubble" style={{
                                width: '48px', height: '48px',
                                background: item.color,
                                color: item.iconColor,
                                border: '1px solid rgba(255,255,255,0.5)'
                            }}>
                                <item.icon size={22} strokeWidth={1.5} />
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column' }}>
                                <span style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--color-primary-dark)', lineHeight: '1.2' }}>
                                    {item.label}
                                </span>
                                {item.subline && (
                                    <span style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', opacity: 0.6, marginTop: '2px', fontWeight: 500 }}>
                                        {item.subline}
                                    </span>
                                )}
                            </div>
                        </div>
                        <ChevronRight size={20} color="var(--color-secondary)" opacity={0.5} />
                        </button>
                    </div>
                ))}
            </div>
        </div>
    );
};

const YogaView = ({ onBack }) => {
    const { user } = useAuth();
    const email = user?.email;
    const idToken = user?.idToken;
    const [isLoading, setIsLoading] = useState(true);
    const [yogaData, setYogaData] = useState(null);
    const [error, setError] = useState(null);

    const fetchYogaSession = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
            const data = await fetchFromWebhook('yoga-sync', {
                method: 'GET',
                identity: { email, idToken }
            });
            setYogaData(data);
        } catch (err) {
            console.error('Yoga fetch failed:', err);
            setError('Unable to Load Session Info. Please Try Again.');
        } finally {
            setIsLoading(false);
        }
    }, [email, idToken]);

    useEffect(() => {
        fetchYogaSession();
    }, [fetchYogaSession]);

    const colors = {
        g1: '#1a3d18',
        g2: '#3f6437',
        g3: '#4a7a40',
        g4: '#5a8a50',
        g5: '#7fa673',
        g6: '#c9dec2',
    };

    // Shown straight away on every state; only the session card waits for the server
    const renderIntro = (badge = null, sectionTitle = "Today's Session") => (
        <>
            <HeroBanner title="Yoga Therapy" label="LIVE SESSIONS" onBack={onBack} backText="Back to Protocol" badge={badge} />
            <BriefCard icon={Zap} title="Daily Yoga Therapy" subtitle="Live Group Sessions with Your Therapist">
                Join from Here When Your Session Goes Live. The Button Turns On at Start Time.
            </BriefCard>
            <SectionLabel>{sectionTitle}</SectionLabel>
        </>
    );

    if (isLoading) {
        return (
            <div>
                {renderIntro('--')}
                <ContentLoader count={1} height={200} />
            </div>
        );
    }

    if (error) {
        return (
            <div>
                {renderIntro()}
                <div className="animate-slide-up" style={{ padding: '24px', background: 'var(--glass-bg)', borderRadius: '24px', border: 'var(--glass-border)', textAlign: 'center' }}>
                    <p style={{ color: colors.g1, marginBottom: '16px' }}>{error}</p>
                    <button type="button" onClick={fetchYogaSession} className="btn-primary" style={{ width: 'auto', margin: '0 auto', padding: '12px 28px' }}>Try Again</button>
                </div>
            </div>
        );
    }

    // Determine State from the new JSON structure
    const liveSession = yogaData?.liveSession;
    const nextSession = yogaData?.nextSession;
    const ui = yogaData?.ui || {};
    
    // Robust Logic: Even if the backend says "LIVE", check if the session's end time has passed.
    const now = new Date();
    const isLiveNow = ui.isLive === true && 
                      liveSession && 
                      liveSession.status === 'LIVE' && 
                      new Date(liveSession.endISO) > now;

    // Determine which session to show
    // Priority: truly live session > next upcoming session
    const activeSession = isLiveNow ? liveSession : nextSession;
    
    const uiState = isLiveNow ? 'LIVE' : (activeSession ? 'UPCOMING' : 'NO_SESSION');

    const formatSessionTime = (isoString) => {
        if (!isoString) return '';
        try {
            const date = new Date(isoString);
            return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
        } catch {
            return 'Scheduled';
        }
    };

    // A session that isn't today is shown as the next one, with its day
    const sessionDay = activeSession ? describeSessionDay(activeSession.startISO) : 'Today';
    const isToday = sessionDay === 'Today';
    const renderHero = () => renderIntro(
        isLiveNow ? 'Live Now' : (activeSession ? 'Upcoming' : 'Closed Today'),
        isLiveNow || isToday ? "Today's Session" : 'Next Session'
    );

    // Design 1: No Session Today
    if (uiState === 'NO_SESSION' || !activeSession) {
        return (
            <div>
                {renderHero()}
                <div className="animate-slide-up" style={{ padding: '40px 24px', borderRadius: '24px', background: 'var(--glass-bg)', backdropFilter: 'blur(var(--glass-blur)) saturate(var(--glass-saturate))', border: 'var(--glass-border)', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
                    <div style={{ width: '64px', height: '64px', borderRadius: '20px', background: 'rgba(26,61,24, 0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: colors.g2 }}>
                        <Zap size={32} opacity={0.3} />
                    </div>
                    <h2 style={{ fontSize: '1.2rem', fontWeight: 700, color: colors.g1, margin: 0 }}>Rest Is Healing Too</h2>
                    <p style={{ fontSize: '0.9rem', color: colors.g2, opacity: 0.7, maxWidth: '240px', lineHeight: 1.6, margin: 0 }}>
                        No Sessions Are Scheduled for Today. Use This Time to Breathe, Stretch Gently, or Simply Rest.
                    </p>
                </div>
            </div>
        );
    }

    // Design 2 & 3: Upcoming and Live
    const isLive = uiState === 'LIVE';
    const startTime = formatSessionTime(activeSession.startISO);

    return (
        <div>
            {renderHero()}
            
            <div className="animate-slide-up" style={{ padding: '24px', borderRadius: '24px', background: 'var(--glass-bg)', backdropFilter: 'blur(var(--glass-blur)) saturate(var(--glass-saturate))', border: 'var(--glass-border)', boxShadow: 'var(--glass-shadow)', position: 'relative', overflow: 'hidden' }}>
                {/* Status Indicator */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px' }}>
                    <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: isLive ? '#22c55e' : '#eab308', boxShadow: isLive ? '0 0 12px #22c55e' : 'none' }} />
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.05em', color: isLive ? '#15803d' : '#854d0e', textTransform: 'uppercase' }}>
                        {isLive ? 'Session Is Live' : 'Upcoming Session'}
                    </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '16px', marginBottom: '24px' }}>
                    <div style={{ width: '56px', height: '56px', borderRadius: '18px', background: isLive ? 'linear-gradient(135deg, #3f6437, #1a3d18)' : 'rgba(26,61,24, 0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: isLive ? 'white' : colors.g1, border: isLive ? 'none' : '1px solid rgba(26,61,24, 0.12)' }}>
                        <Zap size={28} fill={isLive ? "white" : "none"} />
                    </div>
                    <div style={{ flex: 1 }}>
                        <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, color: colors.g1, textTransform: 'capitalize' }}>{activeSession.sessionName || "Healing Yoga"}</h3>
                        <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: colors.g2, opacity: 0.8, fontWeight: 500 }}>
                            {activeSession.batch ? `${activeSession.batch} Batch • ` : ''}Daily Group Session
                        </p>
                    </div>
                </div>

                {/* Info Bar */}
                <div style={{ background: 'rgba(26,61,24, 0.04)', borderRadius: '16px', padding: '12px 16px', marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1px solid rgba(26,61,24, 0.06)' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        <span style={{ fontSize: '0.7rem', color: colors.g2, opacity: 0.6, fontWeight: 600, textTransform: 'uppercase' }}>Start Time</span>
                        <span style={{ fontSize: '0.9rem', color: colors.g1, fontWeight: 700 }}>{isToday ? (startTime || 'Today') : `${sessionDay}${startTime ? `, ${startTime}` : ''}`}</span>
                    </div>
                    {activeSession.endISO && (
                         <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', textAlign: 'right' }}>
                            <span style={{ fontSize: '0.7rem', color: colors.g2, opacity: 0.6, fontWeight: 600, textTransform: 'uppercase' }}>End Time</span>
                            <span style={{ fontSize: '0.9rem', color: colors.g1, fontWeight: 700 }}>{formatSessionTime(activeSession.endISO)}</span>
                        </div>
                    )}
                </div>
                
                <button
                    type="button"
                    onClick={() => isLive && activeSession.joinLink && openExternal(activeSession.joinLink)}
                    disabled={!isLive}
                    style={{
                        width: '100%',
                        padding: '18px',
                        borderRadius: '20px',
                        background: isLive ? 'linear-gradient(145deg, #3f6437, #1a3d18)' : 'rgba(26,61,24, 0.08)',
                        color: isLive ? 'white' : 'rgba(26,61,24, 0.4)',
                        border: isLive ? 'none' : '1px solid rgba(26,61,24, 0.1)',
                        fontWeight: 700,
                        fontSize: '1rem',
                        cursor: isLive ? 'pointer' : 'not-allowed',
                        transition: 'all 0.2s',
                        boxShadow: isLive ? '0 10px 20px rgba(26,61,24, 0.2)' : 'none',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '10px'
                    }}
                >
                    {isLive && <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'white', animation: 'pulse 1.5s infinite' }} />}
                    {isLive
                        ? (ui.buttonText || 'Join Live Session')
                        : `Next Class ${isToday ? '' : (sessionDay === 'Tomorrow' ? 'Tomorrow ' : `on ${sessionDay} `)}at ${startTime}`}
                </button>
            </div>
        </div>
    );
};

const Protocol = ({ flags = {} }) => {
    const [view, setView] = useState('grid');
    // The phone's Back button on an inner screen returns to the plan, not out of the app
    useBackButton(view !== 'grid', () => setView('grid'));

    const renderContent = () => {
        switch (view) {
            case 'meds':
                return <Prescription onBack={() => setView('grid')} />;
            case 'reports':
                return <LabReports onBack={() => setView('grid')} flags={flags} />;
            case 'diet':
                return <DietProtocol onBack={() => setView('grid')} />;
            case 'yoga':
                return <YogaView onBack={() => setView('grid')} />;
            case 'sleep':
                return <RelaxationPlayer onBack={() => setView('grid')} />;
            default:
                return <ProtocolGrid onSelect={setView} flags={flags} />;
        }
    };

    return <div>{renderContent()}</div>;
};

export default Protocol;
