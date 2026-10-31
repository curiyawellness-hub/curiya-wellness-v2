import React from 'react';

const Button = ({ children, onClick, variant = 'primary', className = '', style = {} }) => {
    const baseStyle = {
        padding: '14px 24px',
        cursor: 'pointer',
        transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px',
        fontSize: '0.95rem',
        fontWeight: 600,
        position: 'relative',
        overflow: 'hidden',
        borderRadius: '50px',
    };

    const variants = {
        primary: {},
        secondary: {
            background: '#ffffff',
            color: 'var(--color-primary)',
            border: '1.5px solid rgba(63,100,55,0.30)',
            boxShadow: '0 1px 4px rgba(63,100,55,0.08)',
        },
        outline: {
            background: 'transparent',
            border: '1.5px solid var(--color-primary)',
            color: 'var(--color-primary)',
        },
        danger: {
            background: 'transparent',
            border: '1.5px solid #EF4444',
            color: '#EF4444',
        }
    };

    return (
        <button
            onClick={onClick}
            style={{ ...baseStyle, ...variants[variant], ...style }}
            className={`btn-${variant} ${className}`}
        >
            <span style={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', gap: '8px' }}>
                {children}
            </span>
        </button>
    );
};

export default Button;
