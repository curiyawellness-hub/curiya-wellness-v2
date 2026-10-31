import React from 'react';

const Badge = ({ children, type = 'neutral', className = '' }) => {
    const styles = {
        padding: '5px 14px',
        borderRadius: '20px',
        fontSize: '0.72rem',
        fontWeight: 700,
        textTransform: 'uppercase',
        letterSpacing: '0.06em',
        backgroundColor: type === 'primary' ? '#3f6437' : 'rgba(255,255,255,0.12)',
        color: '#ffffff',
        border: type === 'primary' ? '1px solid rgba(126,200,112,0.30)' : '1px solid rgba(255,255,255,0.20)',
        boxShadow: type === 'primary' ? '0 2px 12px rgba(63,100,55,0.40)' : 'none',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '5px'
    };

    return (
        <span style={styles} className={className}>
            {children}
        </span>
    );
};

export default Badge;
