import React from 'react';
import { HelpCircle, MessageCircle } from 'lucide-react';
import { buildClinicWhatsAppUrl } from '../../config/contact';
import { openExternal } from '../../services/links';

const QueryBanner = ({
    type = 'amber',
    title = 'Taking Longer?',
    buttonText = 'Raise Query',
    whatsappMessage = 'Hi, I need help with my order.',
    onClick = null,
    className = ""
}) => {
    const handleAction = () => {
        if (onClick) { onClick(); return; }
        openExternal(buildClinicWhatsAppUrl(whatsappMessage));
    };

    const styles = {
        amber: {
            bg: '#fffbf0',
            border: '1px solid rgba(217, 119, 6, 0.20)',
            icon: '#d97706',
            text: '#78350f',
            btnBorder: 'rgba(217,119,6,0.50)',
            btnText: '#d97706'
        },
        green: {
            bg: '#f0f9f0',
            border: '1px solid rgba(63, 100, 55, 0.15)',
            icon: '#3f6437',
            text: '#1a3d18',
            btnBorder: 'rgba(63,100,55,0.40)',
            btnText: '#3f6437'
        }
    };

    const current = styles[type] || styles.amber;

    return (
        <div
            className={className}
            style={{
                width: '100%',
                background: current.bg,
                border: current.border,
                borderRadius: '20px',
                padding: '16px 20px',
                // On narrow phones the button drops under the title instead of squeezing it
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                flexWrap: 'wrap', gap: '10px',
                marginBottom: '16px',
                overflow: 'hidden',
                boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
            }}
        >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: '1 1 160px', minWidth: 0 }}>
                <HelpCircle size={20} style={{ color: current.icon, flexShrink: 0 }} />
                <span style={{
                    color: current.text, fontSize: '14px', fontWeight: 600,
                    fontFamily: 'var(--font-heading)'
                }}>
                    {title}
                </span>
            </div>
            <button
                type="button"
                onClick={handleAction}
                style={{
                    background: 'transparent',
                    border: `1.5px solid ${current.btnBorder}`,
                    borderRadius: '12px', padding: '6px 14px', minHeight: '36px',
                    color: current.btnText, fontSize: '13px', fontWeight: 700,
                    cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px',
                    fontFamily: 'var(--font-body)', transition: 'transform 0.2s ease',
                    flexShrink: 0,
                }}
                onMouseDown={e => e.currentTarget.style.transform = 'scale(0.95)'}
                onMouseUp={e => e.currentTarget.style.transform = 'scale(1)'}
            >
                <MessageCircle size={14} />
                {buttonText}
            </button>
        </div>
    );
};

export default QueryBanner;
