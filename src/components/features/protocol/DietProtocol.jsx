import React, { useState, useEffect } from 'react';
import HeroBanner from '../../ui/HeroBanner';
import { Download, ExternalLink, Apple, ChevronLeft, Sprout, MessageCircle, AlertCircle, RefreshCw } from 'lucide-react';
import { useAuth } from '../../../services/AuthContext';
import { buildClinicWhatsAppUrl } from '../../../config/contact';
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
    const { user, patientData, patientId } = auth;
    const [dietData, setDietData] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);
    const [fileAction, setFileAction] = useState(null); // 'view' | 'download' while the PDF loads

    const fetchDietData = async (isSilent = false) => {
        if (!isSilent) setIsLoading(true);
        setError(null);

        try {
            const data = await fetchFromPatientWebhook('patient-diet', auth);
            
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
        } catch (err) {
            console.error('Failed to fetch diet plan:', err);
            if (!isSilent) {
                setError("We Couldn't Load Your Diet Plan. Please Try Again.");
            }
        } finally {
            if (!isSilent) setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchDietData();

        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                fetchDietData(true);
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);
        return () => {
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, [patientData, patientId, user?.idToken]);

    const openDietFile = async (type) => {
        if (!dietData?.has_pdf || fileAction) return;

        // Open the tab now, while still inside the tap, so phones don't block it as a pop-up
        const viewer = type === 'view' ? window.open('', '_blank') : null;
        setFileAction(type);

        try {
            const blob = await fetchPatientFile('diet', auth, { type });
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
                alert("We Couldn't Open Your Diet Plan. Please Try Again.");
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
                    <AlertCircle size={32} style={{ color: '#1B4332', opacity: 0.7, position: 'relative', zIndex: 1 }} />
                    <p style={{ fontWeight: 600, color: '#1B4332', margin: 0, position: 'relative', zIndex: 1 }}>
                        Could Not Load Diet Plan
                    </p>
                    <p style={{ fontSize: '0.85rem', color: '#2D6A4F', opacity: 0.7, margin: 0, position: 'relative', zIndex: 1 }}>
                        {error}
                    </p>
                    <button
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
                    <Sprout size={40} strokeWidth={1.5} style={{ color: '#2D5E44', opacity: 0.75, position: 'relative', zIndex: 1 }} />
                    <h2 style={{
                        fontFamily: 'var(--font-heading)',
                        fontSize: '1.2rem',
                        fontWeight: 700,
                        color: '#1B4332',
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
                {/* View Row */}
                <div 
                    onClick={handleViewPDF}
                    className="hero-card"
                    style={{
                        borderRadius: '20px',
                        padding: '16px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '16px',
                        cursor: 'pointer',
                        transition: 'transform 0.2s',
                        ...heroSurfaceStyle
                    }}
                >
                    <HeroSurfaceDecorations />
                    <div style={{
                        width: '56px',
                        height: '56px',
                        background: 'rgba(27, 67, 50, 0.06)',
                        border: '1px solid rgba(27, 67, 50, 0.1)',
                        borderRadius: '16px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#1B4332',
                        position: 'relative',
                        zIndex: 1
                    }}>
                        <ExternalLink size={24} />
                    </div>
                    <div style={{ flex: 1, position: 'relative', zIndex: 1 }}>
                        <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 600, color: '#1B4332' }}>View Your Plan</h4>
                        <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: '#2D5E44', opacity: 0.7, fontWeight: 400 }}>See Your Full Nutrition Plan</p>
                    </div>
                    <div style={{
                        background: '#1B4332',
                        color: '#fff',
                        padding: '8px 16px',
                        borderRadius: '12px',
                        fontSize: '0.85rem',
                        fontWeight: 500,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                        position: 'relative',
                        zIndex: 1
                    }}>
                        {fileAction === 'view' ? 'Opening…' : <>Open <ChevronLeft size={16} style={{ transform: 'rotate(180deg)' }} /></>}
                    </div>
                </div>

                {/* Download Row */}
                <div 
                    onClick={handleDownload}
                    className="hero-card"
                    style={{
                        borderRadius: '20px',
                        padding: '16px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '16px',
                        cursor: 'pointer',
                        transition: 'transform 0.2s',
                        ...heroSurfaceStyle
                    }}
                >
                    <HeroSurfaceDecorations />
                    <div style={{
                        width: '56px',
                        height: '56px',
                        background: 'rgba(27, 67, 50, 0.06)',
                        border: '1px solid rgba(27, 67, 50, 0.1)',
                        borderRadius: '16px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#1B4332',
                        position: 'relative',
                        zIndex: 1
                    }}>
                        <Download size={24} />
                    </div>
                    <div style={{ flex: 1, position: 'relative', zIndex: 1 }}>
                        <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 600, color: '#1B4332' }}>Download as PDF</h4>
                        <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: '#2D5E44', opacity: 0.7, fontWeight: 400 }}>Save to Your Device</p>
                    </div>
                    <div style={{
                        background: 'rgba(27, 67, 50, 0.08)',
                        color: '#1B4332',
                        padding: '8px 16px',
                        borderRadius: '12px',
                        fontSize: '0.85rem',
                        fontWeight: 500,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        border: '1px solid rgba(27, 67, 50, 0.15)',
                        position: 'relative',
                        zIndex: 1
                    }}>
                        {fileAction === 'download' ? 'Saving…' : <>Save <ChevronLeft size={16} style={{ transform: 'rotate(180deg)' }} /></>}
                    </div>
                </div>
            </div>

            {/* Help Banner */}
            <div className="animate-slide-up" style={{ animationDelay: '0.4s', marginTop: '40px' }}>
                <div className="hero-card" style={{
                    borderRadius: '24px',
                    padding: '16px 20px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    ...heroSurfaceStyle
                }}>
                    <HeroSurfaceDecorations />
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', position: 'relative', zIndex: 1 }}>
                        <div style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '50%',
                            border: '1.5px solid #E67700',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#E67700',
                            fontSize: '1rem',
                            fontWeight: 600
                        }}>?</div>
                        <span style={{ fontSize: '0.95rem', fontWeight: 600, color: '#1B4332' }}>Questions About Your Plan?</span>
                    </div>

                    <button 
                        onClick={() => window.open(buildClinicWhatsAppUrl(), '_blank')}
                        style={{
                            background: 'rgba(230, 119, 0, 0.05)',
                            border: '1.2px solid rgba(230, 119, 0, 0.4)',
                            color: '#E67700',
                            padding: '8px 16px',
                            borderRadius: '12px',
                            fontSize: '0.85rem',
                            fontWeight: 600,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            cursor: 'pointer',
                            position: 'relative',
                            zIndex: 1
                        }}
                    >
                        <MessageCircle size={16} />
                        Ask Now
                    </button>
                </div>
            </div>
        </div>
    );
};

export default DietProtocol;
