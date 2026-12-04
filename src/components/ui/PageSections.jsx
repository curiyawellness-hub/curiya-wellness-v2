import React from 'react';

// Building blocks shared by the inner pages (Lab reports, Diet, Herbals, Yoga) so they all
// load the same way: banner, brief card and section label show at once; only the content loads.

// The app's standard olive (see --color-* in index.css), plus a warm turmeric accent
const colors = {
    g1: '#1a3d18', // --color-primary-dark
    g2: '#3f6437', // --color-primary
    g3: '#4a7a40', // --color-btn-top
    g4: '#5a8a50', // --color-primary-light
    accent: '#b45309', // turmeric
};

const glassCardStyle = {
    position: 'relative',
    overflow: 'hidden',
    background: 'var(--glass-bg)',
    backdropFilter: 'blur(var(--glass-blur)) saturate(var(--glass-saturate))',
    WebkitBackdropFilter: 'blur(var(--glass-blur)) saturate(var(--glass-saturate))',
    border: 'var(--glass-border)',
    boxShadow: 'var(--glass-shadow)',
    borderRadius: '24px',
};

// Fixed intro card under the hero banner; it needs no data, so it never waits on loading
export const BriefCard = ({ icon, title, subtitle, children }) => (
    <div style={{ ...glassCardStyle, padding: '18px 20px', marginBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
            <div style={{
                width: '38px', height: '38px', borderRadius: '13px',
                background: `linear-gradient(135deg, ${colors.g3}, ${colors.g2})`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: '0 3px 10px rgba(63,100,55,0.15)', flexShrink: 0
            }}>
                {React.createElement(icon, { size: 18, color: 'white' })}
            </div>
            <div>
                <div style={{ fontFamily: 'var(--font-heading)', fontSize: '14px', fontWeight: 600, color: colors.g1 }}>{title}</div>
                <div style={{ fontSize: '11px', color: colors.accent, marginTop: '2px', fontWeight: 500 }}>{subtitle}</div>
            </div>
        </div>
        <div style={{ height: '1px', background: 'rgba(63,100,55,0.12)', marginBottom: '10px' }} />
        <div style={{ fontSize: '12.5px', color: colors.g2, lineHeight: 1.65 }}>
            {children}
        </div>
    </div>
);

export const SectionLabel = ({ children }) => (
    <div style={{ padding: '0 4px 10px', fontSize: '10px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.14em', color: colors.g4 }}>
        {children}
    </div>
);

// The one loading placeholder used for page content
export const ContentLoader = ({ count = 3, height = 76 }) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {Array.from({ length: count }).map((_, i) => (
            <div key={i} style={{
                ...glassCardStyle,
                height: `${height}px`,
                background: 'rgba(255,255,255,0.05)',
                animation: 'content-loader-pulse 1.5s infinite linear',
            }} />
        ))}
        <style>{`@keyframes content-loader-pulse { 0%{opacity:0.5} 50%{opacity:1} 100%{opacity:0.5} }`}</style>
    </div>
);
