import React from 'react';
import { ChevronLeft } from 'lucide-react';
import Card from './Card';

const HeroBanner = ({
    title,
    label,
    onBack = null,
    backText = "Back",
    subtitle = null,
    badge = null,
    height = '170px',
    marginBottom = '16px',
    style = {},
    children = null
}) => {
    return (
        <Card className="hero-card" style={{
            height,
            marginBottom,
            /* Flush with header — flat top, curved bottom, edge-to-edge */
            borderRadius: '0 0 28px 28px',
            marginLeft: '-16px',
            marginRight: '-16px',
            marginTop: 0,
            position: 'relative',
            overflow: 'hidden',
            ...style
        }}>
            {/* Decorative circles */}
            <div style={{ position: 'absolute', width: '220px', height: '220px', top: '-80px', right: '-60px', borderRadius: '50%', border: '1px solid rgba(255,255,255,0.08)', pointerEvents: 'none' }} />
            <div style={{ position: 'absolute', width: '140px', height: '140px', top: '-20px', right: '-20px', borderRadius: '50%', border: '1px solid rgba(255,255,255,0.06)', pointerEvents: 'none' }} />
            <div style={{ position: 'absolute', width: '90px', height: '90px', bottom: '-20px', left: '-20px', borderRadius: '50%', border: '1px solid rgba(255,255,255,0.05)', pointerEvents: 'none' }} />

            {/* Content */}
            <div style={{
                position: 'absolute', inset: 0, padding: '16px 20px',
                display: 'flex', flexDirection: 'column', justifyContent: 'space-between', zIndex: 2
            }}>
                {/* Top: Back button */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    {onBack ? (
                        <button
                            type="button"
                            onClick={onBack}
                            style={{
                                display: 'inline-flex', alignItems: 'center', gap: '5px',
                                background: 'rgba(255,255,255,0.14)',
                                border: '1px solid rgba(255,255,255,0.28)',
                                borderRadius: '20px', padding: '6px 14px', minHeight: '36px',
                                cursor: 'pointer', fontSize: '12px', fontWeight: 600,
                                color: 'rgba(255,255,255,0.95)',
                                backdropFilter: 'blur(8px)',
                            }}
                        >
                            <ChevronLeft size={12} strokeWidth={2.5} />
                            {backText}
                        </button>
                    ) : <div />}
                </div>

                {/* Bottom: Title and badge */}
                <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                        {label && (
                            <div style={{
                                fontFamily: 'var(--font-body)', fontSize: '10px', fontWeight: 600,
                                textTransform: 'uppercase', letterSpacing: '0.15em',
                                color: 'rgba(255,255,255,0.55)', marginBottom: '4px'
                            }}>
                                {label}
                            </div>
                        )}
                        <div style={{
                            fontFamily: 'var(--font-heading)',
                            fontSize: title && title.length > 22 ? '20px' : '24px',
                            fontWeight: 600, color: '#ffffff', lineHeight: 1.15
                        }}>
                            {title}
                        </div>
                        {subtitle && (
                            <div style={{
                                fontSize: '12px', color: 'rgba(255,255,255,0.65)',
                                marginTop: '5px', fontWeight: 400, lineHeight: 1.4
                            }}>
                                {subtitle}
                            </div>
                        )}
                    </div>
                    {badge && (
                        <div style={{
                            display: 'inline-flex', alignItems: 'center', gap: '5px',
                            background: 'rgba(255,255,255,0.14)',
                            border: '1px solid rgba(255,255,255,0.28)',
                            borderRadius: '20px', padding: '6px 13px', marginLeft: '12px',
                            fontSize: '11px', fontWeight: 600, color: 'rgba(255,255,255,0.95)', flexShrink: 0,
                            backdropFilter: 'blur(8px)',
                        }}>
                            {badge}
                        </div>
                    )}
                </div>
            </div>

            {children && (
                <div style={{ position: 'relative', zIndex: 3, height: '100%', pointerEvents: 'none' }}>
                    {children}
                </div>
            )}
        </Card>
    );
};

export default HeroBanner;
