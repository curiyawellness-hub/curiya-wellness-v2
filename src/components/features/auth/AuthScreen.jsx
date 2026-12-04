import React, { useState } from 'react';
import { GoogleLogin } from '@react-oauth/google';
import { useAuth } from '../../../services/AuthContext';
import { OFFLINE_MESSAGE } from '../../../services/patientApi';
import { openExternal } from '../../../services/links';
import { buildClinicWhatsAppUrl } from '../../../config/contact';
import logoData from '../../../assets/curiya_logo_new.png';
import botanicalBg from '../../../assets/botanical_bg.jpg.jpg';
import { AlertCircle, MessageCircle, RefreshCw, WifiOff } from 'lucide-react';

const AuthScreen = ({ error: propError }) => {
    const { login, logout, retrySession } = useAuth();
    const [localError, setLocalError] = useState(null);
    const displayError = localError || propError;
    // No internet is not the same as being refused: offer Try Again and keep the sign-in
    const isOffline = displayError === OFFLINE_MESSAGE;

    const handleGoogleSuccess = async (credentialResponse) => {
        setLocalError(null);
        try {
            const user = await login(credentialResponse);
            if (!user) setLocalError("Your Consultation Is Not Active. Please Contact the Clinic.");
        } catch {
            setLocalError("Unable to Sign In. Please Try Again or Contact Support.");
        }
    };

    const handleWhatsAppHelp = () => {
        openExternal(buildClinicWhatsAppUrl('Hi, I am unable to access my account. My consultation status might be inactive.'));
    };

    return (
        <div style={{
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
            background: '#2a5225',
            fontFamily: 'var(--font-body)',
            position: 'relative',
            overflow: 'hidden',
        }}>
            {/* Botanical image stencil */}
            <div style={{
                position: 'absolute', inset: 0,
                backgroundImage: `url(${botanicalBg})`,
                backgroundSize: '480px auto',
                backgroundRepeat: 'repeat',
                opacity: 0.10,
                mixBlendMode: 'screen',
                pointerEvents: 'none',
                zIndex: 0,
            }} />

            {/* Hero — logo section */}
            <div style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '60px 24px 40px',
                position: 'relative',
                zIndex: 1,
            }}>
                <img
                    src={logoData}
                    alt="Curiya Wellness"
                    style={{
                        height: '140px',
                        objectFit: 'contain',
                        filter: 'brightness(0) invert(1) drop-shadow(0 4px 20px rgba(0,0,0,0.2))',
                        marginBottom: '16px',
                    }}
                />
                <span style={{
                    display: 'inline-block',
                    background: 'rgba(255,255,255,0.12)',
                    border: '1px solid rgba(255,255,255,0.20)',
                    borderRadius: '50px',
                    padding: '5px 18px',
                    fontSize: '11px',
                    fontWeight: 700,
                    color: 'rgba(255,255,255,0.75)',
                    letterSpacing: '0.14em',
                    textTransform: 'uppercase',
                }}>
                    Patient Portal
                </span>
            </div>

            {/* Bottom white panel */}
            <div style={{
                background: '#ffffff',
                borderRadius: '32px 32px 0 0',
                padding: '36px 28px 48px',
                boxShadow: '0 -8px 40px rgba(0,0,0,0.15)',
                position: 'relative',
                zIndex: 2,
            }}>
                {/* Handle */}
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '28px' }}>
                    <div style={{ width: '32px', height: '3px', borderRadius: '2px', background: 'rgba(63,100,55,0.15)' }} />
                </div>

                {displayError ? (
                    <div>
                        <div style={{ display: 'flex', gap: '14px', marginBottom: '20px', alignItems: 'flex-start' }}>
                            <div style={{ width: '44px', height: '44px', background: isOffline ? 'rgba(217,119,6,0.10)' : 'rgba(220,50,50,0.09)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                {isOffline ? <WifiOff size={22} color="#b45309" /> : <AlertCircle size={22} color="#dc2626" />}
                            </div>
                            <div>
                                <h3 style={{ margin: 0, fontSize: '1rem', color: isOffline ? '#92400e' : '#991B1B', fontWeight: 700, fontFamily: 'var(--font-heading)' }}>{isOffline ? 'No Connection' : 'Access Restricted'}</h3>
                                <p style={{ margin: '4px 0 0', fontSize: '0.9rem', color: isOffline ? '#b45309' : '#B91C1C', lineHeight: 1.5 }}>{displayError}</p>
                            </div>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            {isOffline ? (
                                <button
                                    type="button"
                                    onClick={() => { setLocalError(null); retrySession(); }}
                                    style={{ width: '100%', padding: '14px', background: 'linear-gradient(180deg,#4a7a40,#3f6437)', color: '#fff', border: 'none', borderRadius: '50px', fontSize: '0.95rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', boxShadow: '0 4px 14px rgba(63,100,55,0.28)' }}
                                >
                                    <RefreshCw size={15} /> Try Again
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => { logout(); setLocalError(null); }}
                                    style={{ width: '100%', padding: '14px', background: 'linear-gradient(180deg,#4a7a40,#3f6437)', color: '#fff', border: 'none', borderRadius: '50px', fontSize: '0.95rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', boxShadow: '0 4px 14px rgba(63,100,55,0.28)' }}
                                >
                                    <RefreshCw size={15} /> Try Another Account
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={handleWhatsAppHelp}
                                style={{ width: '100%', padding: '14px', background: '#fffbf0', color: '#d97706', border: '1.5px solid rgba(217,119,6,0.25)', borderRadius: '50px', fontSize: '0.95rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                            >
                                <MessageCircle size={15} /> Contact Clinic Support
                            </button>
                        </div>
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0' }}>
                        {/* Quote */}
                        <p style={{
                            fontFamily: 'var(--font-heading)',
                            fontSize: '1.2rem',
                            fontWeight: 600,
                            color: 'var(--color-primary-dark)',
                            textAlign: 'center',
                            lineHeight: 1.5,
                            marginBottom: '6px',
                        }}>
                            "Your Personalized Wellness Journey Begins Here."
                        </p>
                        <p style={{
                            fontSize: '0.72rem', fontWeight: 700,
                            color: 'var(--color-text-muted)',
                            textTransform: 'uppercase', letterSpacing: '0.12em',
                            marginBottom: '28px',
                        }}>
                            Curiya Wellness
                        </p>

                        {/* Divider */}
                        <div style={{ width: '100%', height: '1px', background: 'rgba(63,100,55,0.08)', marginBottom: '28px' }} />

                        {/* Sign in */}
                        <p style={{ fontSize: '0.82rem', color: 'var(--color-secondary)', fontWeight: 500, marginBottom: '16px' }}>
                            Sign In to Access Your Care Dashboard
                        </p>
                        <GoogleLogin
                            onSuccess={handleGoogleSuccess}
                            onError={() => setLocalError("Google Sign-In Was Unsuccessful. Please Try Again.")}
                            theme="filled_blue"
                            shape="pill"
                            size="large"
                            width="280"
                        />
                        <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', textAlign: 'center', lineHeight: 1.6, marginTop: '16px', maxWidth: '260px' }}>
                            By Continuing, You Agree to Our Terms of Service and Privacy Policy.
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default AuthScreen;
