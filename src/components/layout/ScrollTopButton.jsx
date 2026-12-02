import React, { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

// Appears after scrolling down about one screen; sits above the bottom nav at the
// right edge of the app column (not the browser edge on wide screens)
const ScrollTopButton = () => {
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const onScroll = () => setVisible(window.scrollY > window.innerHeight * 0.8);
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    return (
        <button
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="Back to Top"
            tabIndex={visible ? 0 : -1}
            style={{
                position: 'fixed',
                bottom: 'var(--page-bottom-space)',
                right: 'max(16px, calc(50vw - 240px + 16px))',
                width: '44px',
                height: '44px',
                borderRadius: '50%',
                border: 'none',
                padding: 0,
                cursor: 'pointer',
                background: 'var(--color-header)',
                boxShadow: '0 8px 24px rgba(0, 0, 0, 0.20), 0 2px 8px rgba(0, 0, 0, 0.12)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                // Below pop-up sheets (zIndex 1000), above page content
                zIndex: 900,
                opacity: visible ? 1 : 0,
                transform: visible ? 'translateY(0)' : 'translateY(12px)',
                pointerEvents: visible ? 'auto' : 'none',
                transition: 'opacity 0.25s ease, transform 0.25s ease',
            }}
        >
            <ArrowUp size={20} color="#ffffff" strokeWidth={2.2} />
        </button>
    );
};

export default ScrollTopButton;
