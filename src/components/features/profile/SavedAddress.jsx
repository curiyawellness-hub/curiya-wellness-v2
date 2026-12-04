import React from 'react';
import Card from '../../ui/Card';
import { MapPin, CheckCircle, Edit2, Phone } from 'lucide-react';

// Small round tinted circle behind a contact icon (turmeric for phone, terracotta for location)
const iconChip = (bg) => ({
    width: '28px', height: '28px', borderRadius: '50%', background: bg, flexShrink: 0,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
});

const SavedAddress = ({ data, onEdit }) => {
    return (
        <Card style={{ padding: '20px', background: '#ffffff', border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-card)' }}>
            {/* Saved confirmation */}
            <div style={{
                display: 'flex', alignItems: 'center', gap: '10px',
                marginBottom: '20px', padding: '10px 14px',
                background: 'rgba(63,100,55,0.06)',
                borderRadius: '12px', border: '1px solid rgba(63,100,55,0.12)',
            }}>
                <div style={{ background: 'rgba(63,100,55,0.12)', borderRadius: '50%', padding: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <CheckCircle size={16} color="#3f6437" />
                </div>
                <span style={{ fontSize: '0.92rem', fontWeight: 600, color: 'var(--color-primary-dark)' }}>Delivery Address Saved</span>
            </div>

            {/* Address details */}
            <div style={{ marginBottom: '20px', padding: '0 2px' }}>
                <h4 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '10px', color: 'var(--color-primary-dark)' }}>
                    {data.fullName}
                </h4>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                    <span style={iconChip('rgba(217,119,6,0.12)')}><Phone size={15} color="#d97706" /></span>
                    <span style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--color-primary-body)' }}>{data.phone}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={iconChip('rgba(184,92,56,0.12)')}><MapPin size={16} color="#b85c38" /></span>
                    <p style={{ fontSize: '0.92rem', fontWeight: 500, color: 'var(--color-primary-body)', lineHeight: 1.5 }}>
                        {data.address}, {data.state} - {data.pincode}
                    </p>
                </div>
            </div>

            {/* Edit button — solid green with shadow */}
            <button
                onClick={onEdit}
                style={{
                    width: '100%', padding: '14px',
                    background: 'linear-gradient(180deg, #4a7a40 0%, #3f6437 100%)',
                    color: '#ffffff', border: 'none', borderRadius: '50px',
                    fontWeight: 700, fontSize: '0.95rem',
                    cursor: 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                    boxShadow: '0 4px 16px rgba(63,100,55,0.30)',
                    transition: 'all 0.2s ease',
                }}
                onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 8px 20px rgba(63,100,55,0.36)'; }}
                onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 4px 16px rgba(63,100,55,0.30)'; }}
            >
                <Edit2 size={16} />
                Edit Address
            </button>
        </Card>
    );
};

export default SavedAddress;
