import React from 'react';
import logo from '../../assets/curiya_logo_new.png';
import { LogOut } from 'lucide-react';
import { useAuth } from '../../services/AuthContext';

const Header = () => {
    const { logout } = useAuth();

    return (
        <header style={{
            position: 'fixed',
            top: 0,
            left: '50%',
            transform: 'translateX(-50%)',
            width: '100%',
            height: '76px',
            background: '#2a5225',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 20px',
            zIndex: 200,
            boxShadow: '0 2px 16px rgba(0,0,0,0.18)',
        }}>
            <img
                src={logo}
                alt="Curiya Wellness"
                style={{ height: '72px', objectFit: 'contain', filter: 'brightness(0) invert(1)' }}
            />

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{
                    display: 'inline-flex', alignItems: 'center', gap: '6px',
                    background: 'rgba(255, 255, 255, 0.95)',
                    border: 'none',
                    borderRadius: '20px', padding: '5px 14px',
                    fontSize: '11px', fontWeight: 700,
                    color: '#2a5225', letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                }}>
                    <span style={{
                        width: 6, height: 6, borderRadius: '50%',
                        background: '#3f6437',
                        boxShadow: '0 0 5px rgba(63,100,55,0.5)',
                        display: 'inline-block'
                    }} />
                    Active
                </span>

                <button
                    type="button"
                    onClick={() => logout()}
                    aria-label="Log Out"
                    style={{
                        width: '36px', height: '36px',
                        borderRadius: '50%',
                        background: 'rgba(255,255,255,0.12)',
                        border: '1px solid rgba(255,255,255,0.20)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                        padding: 0,
                    }}
                    title="Log Out"
                >
                    <LogOut size={16} color="rgba(255,255,255,0.80)" />
                </button>
            </div>
        </header>
    );
};

export default Header;
