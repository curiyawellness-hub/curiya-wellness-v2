import React, { useState, useEffect, useRef, useCallback } from 'react';
import HeroBanner from '../../ui/HeroBanner';
import { Download, ExternalLink, Apple, ChevronRight, Sprout, AlertCircle, RefreshCw } from 'lucide-react';
import QueryBanner from '../../ui/QueryBanner';
import { useAuth } from '../../../services/AuthContext';
import { buildClinicWhatsAppUrl } from '../../../config/contact';
import { openExternal } from '../../../services/links';
import { BriefCard, SectionLabel, ContentLoader } from '../../ui/PageSections';
import {
    fetchFromPatientWebhook,
    fetchPatientFile
} from '../../../services/patientApi';

const heroSurfaceStyle = {
    background: 'var(--glass-bg)',
    backdropFilter: 'blur(var(--glass-blur)) saturate(var(--glass-saturate))',
    WebkitBackdropFilter: 'blur(var(--glass-blur)) saturate(var(--glass-saturate))',
    border: 'var(--glass-border)',
    boxShadow: 'var(--glass-shadow)',
    position: 'relative',
    overflow: 'hidden'
};

const HeroSurfaceDecorations = () => (
    <>
        <div
            style={{
                position: 'absolute',
                inset: 0,
                background: 'linear-gradient(180deg, rgba(255, 255, 255, 0.26) 0%, rgba(255, 255, 255, 0.18) 100%)',
                pointerEvents: 'none'
            }}
        />
    </>
);

const DietProtocol = ({ onBack }) => {
    const auth = useAuth();
    const { user, patientId } = auth;
    const idToken = user?.idToken;
    // Latest sign-in details, read when a request goes out (a background refresh shouldn't reload this screen)
    const authRef = useRef(auth);
    useEffect(() => {
        authRef.current = auth;
    });
    const [dietData, setDietData] = useState(null);
    const hasDataRef = useRef(false);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);
    const [fileAction, setFileAction] = useState(null); // 'view' | 'download' while the PDF loads
    const [fileError, setFileError] = useState(null);

    const fetchDietData = useCallback(async (isSilent = false) => {
        if (!isSilent) setIsLoading(true);
        setError(null);

        try {
            const data = await fetchFromPatientWebhook('patient-diet', authRef.current);
            
            // Handle different payload formats from n8n
            let diet = null;
            if (data?.status === 'ready' || data?.diet_ready) {
                // The PDF itself is fetched with sign-in from the /diet webhook (see openDietFile)
                diet = { ...data, has_pdf: true };
            } else if (data?.success && data.diet) {
                diet = data.diet;
            } else if (data?.success && data.data) {
                diet = data.data;
            } else if (data && typeof data === 'object' && !data.success && data.diet) {
                diet = data.diet;
            }

            setDietData(diet);
            if (diet) hasDataRef.current = true;
        } catch (err) {
            console.error('Failed to fetch diet plan:', err);
            if (!isSilent) {
                setError("We Couldn't Load Your Diet Plan. Please Try Again.");
            }
        } finally {
            if (!isSilent) setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        if (!idToken) return undefined;
        fetchDietData(hasDataRef.current);

        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                fetchDietData(true);
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);
        return () => {
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, [patientId, idToken, fetchDietData]);

    const openDietFile = async (type) => {
        if (!dietData?.has_pdf || fileAction) return;

        // Open the tab now, while still inside the tap, so phones don't block it as a pop-up
        const viewer = type === 'view' ? window.open('', '_blank') : null;
        if (viewer) viewer.opener = null;
        setFileAction(type);
        setFileError(null);

        try {
            const blob = await fetchPatientFile('diet', authRef.current, { type });
            const url = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));

            if (viewer) {
                viewer.location.href = url;
            } else {
                const link = document.createElement('a');
                link.href = url;
                link.download = `Diet_Plan_${patientId || 'Patient'}.pdf`;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
            }
            setTimeout(() => URL.revokeObjectURL(url), 60 * 1000);
        } catch (err) {
            console.error('Failed to open diet plan:', err);
            viewer?.close();
            if (!/session expired/i.test(err?.message || '')) {
                setFileError("We Couldn't Open Your Diet Plan. Please Try Again.");
            }
        } finally {
            setFileAction(null);
        }
    };

    const handleViewPDF = () => openDietFile('view');
    const handleDownload = () => openDietFile('download');

    const renderHeroBanner = (isLoadingCount = false) => (
        <HeroBanner
            title="Your Nutrition Plan"
            label="NUTRITION PLAN"
            onBack={onBack}
            backText="Back to Protocol"
            badge={isLoadingCount || (error && !dietData) ? "--" : (dietData ? "Ready to View" : "No Plan")}
        />
    );

    // Shown straight away on every state; only the plan itself waits for the server
    const renderIntro = () => (
        <>
            {renderHeroBanner(isLoading && !dietData)}
            <BriefCard icon={Apple} title="Your 2-Week Nutrition Plan" subtitle="Personalised for Your Healing">
                Follow These Food Recommendations Consistently to Support Your Recovery. Small, Steady Steps Make the Biggest Difference.
            </BriefCard>
            <SectionLabel>YOUR DIET PLAN</SectionLabel>
        </>
    );

    if (isLoading && !dietData) {
        return (
            <div>
                {renderIntro()}
                <ContentLoader count={2} />
            </div>
        );
    }

    // Loading failed → say so, instead of the "plan is being prepared" view
    if (error && !dietData) {
        return (
            <div>
                {renderIntro()}
                <div style={{
                    padding: '32px 20px',
                    borderRadius: '20px',
                    textAlign: 'center',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '8px',
                    ...heroSurfaceStyle
                }}>
                    <HeroSurfaceDecorations />
                    <AlertCircle size={32} style={{ color: '#1a3d18', opacity: 0.7, position: 'relative', zIndex: 1 }} />
                    <p style={{ fontWeight: 600, color: '#1a3d18', margin: 0, position: 'relative', zIndex: 1 }}>
                        Could Not Load Diet Plan
                    </p>
                    <p style={{ fontSize: '0.85rem', color: '#3f6437', opacity: 0.7, margin: 0, position: 'relative', zIndex: 1 }}>
                        {error}
                    </p>
                    <button
                        type="button"
                        onClick={() => fetchDietData()}
                        className="btn-primary"
                        style={{ width: 'auto', margin: '8px auto 0', padding: '10px 22px', fontSize: '0.9rem', position: 'relative', zIndex: 1 }}
                    >
                        <RefreshCw size={15} /> Try Again
                    </button>
                </div>
            </div>
        );
    }

    if (!dietData) {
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
                    ...heroSurfaceStyle
                }}>
                    <HeroSurfaceDecorations />
                    <Sprout size={40} strokeWidth={1.5} style={{ color: '#3f6437', opacity: 0.75, position: 'relative', zIndex: 1 }} />
                    <h2 style={{
                        fontFamily: 'var(--font-heading)',
                        fontSize: '1.2rem',
                        fontWeight: 700,
                        color: '#1a3d18',
                        margin: 0,
                        position: 'relative',
                        zIndex: 1
                    }}>
                        Personalising Your Diet Plan
                    </h2>
                    <p style={{
                        fontFamily: 'var(--font-body)',
                        fontSize: '0.95rem',
                        color: 'var(--color-secondary)',
                        lineHeight: 1.6,
                        maxWidth: '260px',
                        margin: 0,
                        opacity: 0.85,
                        position: 'relative',
                        zIndex: 1
                    }}>
                        Your Nutritionist Is Crafting a Unique Dietary Protocol Tailored Specifically to Your Needs. Check Back Shortly.
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div>
            {renderIntro()}

            <div className="animate-slide-up" style={{ animationDelay: '0.1s', display: 'grid', gap: '12px' }}>
                {[
                    {
                        type: 'view', onClick: handleViewPDF, Icon: ExternalLink,
                        tone: { color: '#d97706', bg: 'rgba(217,119,6,0.10)', border: 'rgba(217,119,6,0.22)' },
                        title: 'View Your Plan', subtitle: 'See Your Full Nutrition Plan', busy: 'Opening Your Plan…',
                    },
                    {
                        type: 'download', onClick: handleDownload, Icon: Download,
                        tone: { color: '#b85c38', bg: 'rgba(184,92,56,0.10)', border: 'rgba(184,92,56,0.22)' },
                        title: 'Download as PDF', subtitle: 'Save to Your Device', busy: 'Saving to Your Device…',
                    },
                ].map((row) => {
                    const isBusy = fileAction === row.type;
                    return (
                        <div
                            key={row.type}
                            onClick={row.onClick}
                            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); row.onClick(); } }}
                            role="button"
                            tabIndex={0}
                            aria-busy={isBusy}
                            aria-label={row.title}
                            className="hero-card action-card"
                            style={{
                                borderRadius: '20px',
                                padding: '14px 16px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '12px',
                                cursor: fileAction ? 'progress' : 'pointer',
                                ...heroSurfaceStyle
                            }}
                        >
                            <HeroSurfaceDecorations />
                            <div style={{
                                width: '48px', height: '48px', flexShrink: 0,
                                background: row.tone.bg, border: `1px solid ${row.tone.border}`, borderRadius: '14px',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                color: row.tone.color, position: 'relative', zIndex: 1
                            }}>
                                <row.Icon size={22} />
                            </div>
                            <div style={{ flex: 1, minWidth: 0, position: 'relative', zIndex: 1 }}>
                                <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 600, color: '#1a3d18' }}>{row.title}</h4>
                                <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: '#3f6437', opacity: 0.75, fontWeight: 400 }}>
                                    {isBusy ? row.busy : row.subtitle}
                                </p>
                            </div>
                            <span aria-hidden="true" style={{
                                width: '36px', height: '36px', borderRadius: '50%', flexShrink: 0,
                                background: 'linear-gradient(180deg, var(--color-btn-top), var(--color-btn-bottom))',
                                color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                                boxShadow: '0 3px 10px rgba(63,100,55,0.25)', position: 'relative', zIndex: 1
                            }}>
                                {isBusy ? <RefreshCw size={15} className="animate-spin" /> : <ChevronRight size={18} strokeWidth={2.5} />}
                            </span>
                        </div>
                    );
                })}
                {fileError && (
                    <div role="alert" style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#b91c1c', fontSize: '0.85rem', fontWeight: 600, padding: '0 4px' }}>
                        <AlertCircle size={15} /> {fileError}
                    </div>
                )}
            </div>

            {/* Help Banner */}
            <div className="animate-slide-up" style={{ animationDelay: '0.4s', marginTop: '40px' }}>
                <QueryBanner
                    type="amber"
                    title="Questions About Your Plan?"
                    buttonText="Ask Now"
                    onClick={() => openExternal(buildClinicWhatsAppUrl())}
                    className="action-card"
                />
            </div>
        </div>
    );
};

export default DietProtocol;
