import React from 'react';
import { Home, ClipboardList, User } from 'lucide-react';

const BottomNav = ({ activeTab, onTabChange, flags = {} }) => {
    const containerStyle = {
        position: 'fixed',
        bottom: 'var(--nav-bottom)',
        left: '50%',
        transform: 'translateX(-50%)',
        width: '300px',
        height: 'var(--nav-height)',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-around',
        padding: '0 16px',
    };

    const btnStyle = (isActive) => ({
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'none',
        border: 'none',
        cursor: 'pointer',
        padding: 0,
        transition: 'transform 0.2s ease',
        transform: isActive ? 'scale(1.08)' : 'scale(1)',
    });

    const bubbleStyle = (isActive) => ({
        width: '44px',
        height: '44px',
        borderRadius: '50%',
        background: isActive ? 'rgba(255,255,255,0.18)' : 'transparent',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transition: 'background 0.25s ease',
    });

    return (
        <nav style={containerStyle} className="nav-pill">
            <button
                style={btnStyle(activeTab === 'home')}
                type="button"
                onClick={() => onTabChange('home')}
                aria-current={activeTab === 'home' ? 'page' : undefined}
                aria-label="Home"
            >
                <div style={bubbleStyle(activeTab === 'home')}>
                    <Home
                        size={22}
                        strokeWidth={activeTab === 'home' ? 2.2 : 1.7}
                        color={activeTab === 'home' ? '#ffffff' : 'rgba(255,255,255,0.42)'}
                    />
                </div>
            </button>

            {flags?.protocol_enabled !== false && (
                <button
                    style={btnStyle(activeTab === 'protocol')}
                    type="button"
                onClick={() => onTabChange('protocol')}
                aria-current={activeTab === 'protocol' ? 'page' : undefined}
                    aria-label="Protocol"
                >
                    <div style={bubbleStyle(activeTab === 'protocol')}>
                        <ClipboardList
                            size={22}
                            strokeWidth={activeTab === 'protocol' ? 2.2 : 1.7}
                            color={activeTab === 'protocol' ? '#ffffff' : 'rgba(255,255,255,0.42)'}
                        />
                    </div>
                </button>
            )}

            <button
                style={btnStyle(activeTab === 'profile')}
                type="button"
                onClick={() => onTabChange('profile')}
                aria-current={activeTab === 'profile' ? 'page' : undefined}
                aria-label="Profile"
            >
                <div style={bubbleStyle(activeTab === 'profile')}>
                    <User
                        size={22}
                        strokeWidth={activeTab === 'profile' ? 2.2 : 1.7}
                        color={activeTab === 'profile' ? '#ffffff' : 'rgba(255,255,255,0.42)'}
                    />
                </div>
            </button>
        </nav>
    );
};

export default BottomNav;
