import React, { useState } from 'react';
import ReactDOM from 'react-dom';
import { MessageSquare, MessageCircle, Pill, Utensils, Truck, HelpCircle, ArrowLeft, CheckCircle, X, ChevronRight } from 'lucide-react';
import { buildClinicWhatsAppUrl } from '../../../config/contact';
import { openExternal } from '../../../services/links';
import { useSheet } from '../../../services/backButton';

// Earthy tile colours, matching the rest of the app (turmeric, olive, terracotta, ochre)
const CATEGORIES = [
    { id: 'medical',  label: 'Medical / Consultation', icon: MessageSquare, color: 'rgba(217,119,6,0.12)',  iconColor: '#b45309' },
    { id: 'medicine', label: 'Herbs & Supplements',    icon: Pill,          color: 'rgba(63,100,55,0.12)',  iconColor: '#3f6437' },
    { id: 'diet',     label: 'Diet Related',           icon: Utensils,      color: 'rgba(184,92,56,0.12)',  iconColor: '#b85c38' },
    { id: 'delivery', label: 'Delivery / Tracking',    icon: Truck,         color: 'rgba(161,98,7,0.12)',   iconColor: '#a16207' },
    { id: 'other',    label: 'Other',                  icon: HelpCircle,    color: '#f3f4f6',               iconColor: '#57534e' },
];


const ContactModal = ({ isOpen, onClose, initialCategory }) => {
    const [step, setStep] = useState(initialCategory ? 2 : 1);
    const [category, setCategory] = useState(initialCategory ? CATEGORIES.find(c => c.id === initialCategory) : null);
    const [message, setMessage] = useState('');
    const [sent, setSent] = useState(false);
    const [whatsappUrl, setWhatsappUrl] = useState('');

    React.useEffect(() => {
        if (isOpen) {
            setStep(initialCategory ? 2 : 1);
            setCategory(initialCategory ? CATEGORIES.find(c => c.id === initialCategory) : null);
            setMessage('');
            setSent(false);
            setWhatsappUrl('');
        }
    }, [isOpen, initialCategory]);

    const reset = () => {
        setStep(1);
        setCategory(null);
        setMessage('');
        setSent(false);
        setWhatsappUrl('');
        onClose();
    };

    const handleCategorySelect = (cat) => {
        setCategory(cat);
        setStep(2);
    };

    const handleSubmit = () => {
        if (!message.trim()) return;
        // Only the patient's own words — the clinic identifies them by their WhatsApp number
        const url = buildClinicWhatsAppUrl(message.trim());

        // Open WhatsApp synchronously inside the tap — browsers block pop-ups opened after an await.
        // Queries go straight to WhatsApp; there is no n8n/Notion log yet.
        openExternal(url);

        setWhatsappUrl(url);
        setSent(true);
    };

    // Phone Back button and Escape close the sheet; the page behind doesn't scroll
    useSheet(isOpen, reset);

    if (!isOpen) return null;

    return ReactDOM.createPortal(
        <div
            onClick={reset}
            style={{
                position: 'fixed', inset: 0,
                background: 'rgba(0,0,0,0.35)',
                zIndex: 1000,
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'center',
                padding: '0',
            }}
        >
            <div
                onClick={e => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="contact-sheet-title"
                style={{
                    background: '#ffffff',
                    borderRadius: '28px 28px 0 0',
                    width: '100%',
                    maxWidth: '480px',
                    maxHeight: '88vh',
                    overflowY: 'auto',
                    animation: 'sheetUp 0.3s cubic-bezier(0.23,1,0.32,1)',
                }}
            >
                {/* Handle bar */}
                <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '12px', paddingBottom: '4px' }}>
                    <div style={{ width: '32px', height: '3px', borderRadius: '2px', background: 'rgba(63,100,55,0.14)' }} />
                </div>

                {/* Header */}
                <div style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '16px 24px 12px',
                    borderBottom: '1px solid rgba(63,100,55,0.08)',
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        {step === 2 && !sent && (
                            <button
                                type="button"
                                onClick={() => setStep(1)}
                                aria-label="Back to Topics"
                                style={{
                                    width: '36px', height: '36px', borderRadius: '50%',
                                    background: 'rgba(63,100,55,0.08)',
                                    border: 'none', cursor: 'pointer',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    padding: 0,
                                }}
                            >
                                <ArrowLeft size={16} color="#3f6437" />
                            </button>
                        )}
                        <h2 id="contact-sheet-title" style={{
                            fontFamily: 'var(--font-heading)',
                            fontSize: '1.25rem', fontWeight: 700,
                            color: 'var(--color-primary-dark)', margin: 0,
                        }}>
                            {sent ? 'Opening WhatsApp' : step === 1 ? 'How Can We Help?' : category?.label}
                        </h2>
                    </div>
                    <button
                        type="button"
                        onClick={reset}
                        aria-label="Close"
                        style={{
                            width: '36px', height: '36px', borderRadius: '50%',
                            background: 'rgba(63,100,55,0.08)',
                            border: 'none', cursor: 'pointer',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            padding: 0,
                        }}
                    >
                        <X size={16} color="#3f6437" />
                    </button>
                </div>

                {/* Body */}
                <div style={{ padding: '20px 24px 32px' }}>
                    {sent ? (
                        <div style={{ textAlign: 'center', padding: '32px 0' }}>
                            <div style={{
                                width: '72px', height: '72px', borderRadius: '50%',
                                background: 'rgba(63,100,55,0.10)',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                margin: '0 auto 20px',
                            }}>
                                <CheckCircle size={36} color="#3f6437" />
                            </div>
                            <h3 style={{ fontSize: '1.15rem', color: 'var(--color-primary-dark)', marginBottom: '8px', fontFamily: 'var(--font-heading)' }}>
                                Almost There!
                            </h3>
                            <p style={{ color: 'var(--color-secondary)', fontSize: '0.9rem', marginBottom: '12px', lineHeight: 1.6 }}>
                                Your Message Is Ready in WhatsApp — Just Tap <strong>Send</strong> There. Our Team Will Reply on WhatsApp.
                            </p>
                            <a
                                href={whatsappUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{ display: 'inline-block', fontSize: '0.85rem', color: '#3f6437', fontWeight: 600, marginBottom: '24px' }}
                            >
                                WhatsApp Didn't Open? Tap Here
                            </a>
                            <button
                                onClick={reset}
                                style={{
                                    width: '100%', padding: '15px',
                                    background: 'linear-gradient(180deg, #4a7a40 0%, #3f6437 100%)',
                                    color: '#fff', border: 'none', borderRadius: '50px',
                                    fontWeight: 700, fontSize: '1rem', cursor: 'pointer',
                                    boxShadow: '0 4px 16px rgba(63,100,55,0.28)',
                                }}
                            >
                                Done
                            </button>
                        </div>
                    ) : step === 1 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            {CATEGORIES.map(cat => (
                                <button
                                    key={cat.id}
                                    onClick={() => handleCategorySelect(cat)}
                                    style={{
                                        display: 'flex', alignItems: 'center',
                                        justifyContent: 'space-between',
                                        padding: '16px 18px',
                                        background: '#ffffff',
                                        border: '1px solid rgba(63,100,55,0.12)',
                                        borderRadius: '16px',
                                        cursor: 'pointer',
                                        textAlign: 'left',
                                        boxShadow: '0 1px 4px rgba(63,100,55,0.06)',
                                        transition: 'all 0.18s ease',
                                        width: '100%',
                                    }}
                                    onMouseEnter={e => { e.currentTarget.style.background = 'rgba(63,100,55,0.04)'; e.currentTarget.style.borderColor = 'rgba(63,100,55,0.22)'; }}
                                    onMouseLeave={e => { e.currentTarget.style.background = '#ffffff'; e.currentTarget.style.borderColor = 'rgba(63,100,55,0.12)'; }}
                                >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                                        <div style={{
                                            width: '42px', height: '42px', borderRadius: '12px',
                                            background: cat.color,
                                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                                            flexShrink: 0,
                                        }}>
                                            <cat.icon size={20} color={cat.iconColor} strokeWidth={1.8} />
                                        </div>
                                        <span style={{ fontSize: '0.97rem', fontWeight: 600, color: 'var(--color-primary-dark)' }}>
                                            {cat.label}
                                        </span>
                                    </div>
                                    <ChevronRight size={18} color="rgba(63,100,55,0.35)" />
                                </button>
                            ))}
                        </div>
                    ) : (
                        <div>
                            {/* Selected category chip */}
                            <div style={{
                                display: 'inline-flex', alignItems: 'center', gap: '8px',
                                background: 'rgba(63,100,55,0.08)',
                                border: '1px solid rgba(63,100,55,0.15)',
                                borderRadius: '50px', padding: '6px 14px',
                                marginBottom: '16px',
                            }}>
                                {category && <category.icon size={14} color={category.iconColor || '#3f6437'} />}
                                <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#3f6437' }}>{category?.label}</span>
                            </div>

                            <textarea
                                placeholder="Type Your Message Here..."
                                aria-label="Your Message"
                                value={message}
                                onChange={e => setMessage(e.target.value)}
                                maxLength={1000}
                                style={{
                                    width: '100%', minHeight: '140px',
                                    padding: '16px 18px',
                                    borderRadius: '18px',
                                    border: '1px solid rgba(63,100,55,0.15)',
                                    background: 'rgba(63,100,55,0.03)',
                                    fontFamily: 'inherit', fontSize: '0.97rem',
                                    color: 'var(--color-primary-dark)',
                                    outline: 'none', resize: 'none',
                                    marginBottom: '6px',
                                    lineHeight: 1.6,
                                }}
                                onFocus={e => e.target.style.borderColor = '#3f6437'}
                                onBlur={e => e.target.style.borderColor = 'rgba(63,100,55,0.15)'}
                            />
                            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', textAlign: 'right', marginBottom: '16px' }}>
                                {message.length}/1000
                            </div>

                            <button
                                onClick={handleSubmit}
                                disabled={!message.trim()}
                                style={{
                                    width: '100%', padding: '15px',
                                    background: message.trim()
                                        ? 'linear-gradient(180deg, #4a7a40 0%, #3f6437 100%)'
                                        : 'rgba(63,100,55,0.18)',
                                    color: message.trim() ? '#ffffff' : 'rgba(63,100,55,0.45)',
                                    border: 'none', borderRadius: '50px',
                                    fontWeight: 700, fontSize: '1rem',
                                    cursor: message.trim() ? 'pointer' : 'not-allowed',
                                    boxShadow: message.trim() ? '0 4px 16px rgba(63,100,55,0.28)' : 'none',
                                    transition: 'all 0.2s',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                                }}
                            >
                                <MessageCircle size={18} /> Send on WhatsApp
                            </button>
                        </div>
                    )}
                </div>
            </div>

            <style>{`
                @keyframes sheetUp {
                    from { transform: translateY(40px); opacity: 0; }
                    to   { transform: translateY(0);    opacity: 1; }
                }
            `}</style>
        </div>,
        document.body
    );
};

export default ContactModal;
