import React from 'react';
import Card from '../../ui/Card';
import { Calendar, User, Activity } from 'lucide-react';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const buildDate = (day, monthIdx, year) => {
    if (monthIdx < 0 || monthIdx > 11 || day < 1 || day > 31) return null;
    const y = year < 100 ? 2000 + year : year;
    return `${String(day).padStart(2, '0')} ${MONTHS[monthIdx]} ${y}`;
};

// Reads dates ourselves instead of trusting new Date(), which assumes US month/day
// order (05/03/26 → May 3) and fills in 2001 when the year is missing.
const formatDate = (dateValue) => {
    // Notion date properties can arrive as { start: '2026-05-25', end: null }
    const raw = dateValue && typeof dateValue === 'object' ? dateValue.start : dateValue;
    if (!raw || raw === '--/--/--') return '--/--/--';
    const value = String(raw).trim();

    // ISO from Notion date fields: 2026-05-25 or 2026-05-25T10:00:00.000+05:30
    const iso = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (iso) return buildDate(+iso[3], +iso[2] - 1, +iso[1]) || value;

    // Indian DD/MM/YY or DD/MM/YYYY (the Notion "Date" text column)
    const dmy = value.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2}|\d{4})$/);
    if (dmy) return buildDate(+dmy[1], +dmy[2] - 1, +dmy[3]) || value;

    // Text months: "30 Jan, 2026" or "Jan 30, 2026"
    const words = value.replace(/,/g, ' ').split(/\s+/);
    if (words.length === 3) {
        const [a, b, c] = words;
        const monthOf = (w) => MONTHS.findIndex((m) => m.toLowerCase() === w.toLowerCase().slice(0, 3));
        if (/^\d+$/.test(a) && monthOf(b) !== -1) return buildDate(+a, monthOf(b), +c) || value;
        if (/^\d+$/.test(b) && monthOf(a) !== -1) return buildDate(+b, monthOf(a), +c) || value;
    }

    // Anything else (e.g. a date with no year) is shown as-is rather than guessed
    return value;
};

const STATUS_MAP = {
    'Cons. Pending':      { label: 'Consult pending',   color: '#d97706', bg: 'rgba(217,119,6,0.10)',   border: 'rgba(217,119,6,0.22)' },
    'Follow Up':          { label: 'Follow-up due',      color: '#d97706', bg: 'rgba(217,119,6,0.10)',   border: 'rgba(217,119,6,0.22)' },
    'Rep. Pending':       { label: 'Report due',         color: '#d97706', bg: 'rgba(217,119,6,0.10)',   border: 'rgba(217,119,6,0.22)' },
    'Meds Prescribed':    { label: 'Meds prescribed',    color: '#16a34a', bg: 'rgba(22,163,74,0.09)',   border: 'rgba(22,163,74,0.22)' },
    'Bill Error':         { label: 'Meds prescribed',    color: '#16a34a', bg: 'rgba(22,163,74,0.09)',   border: 'rgba(22,163,74,0.22)' },
    'Payment Link Ready': { label: 'Payment due',        color: '#dc2626', bg: 'rgba(220,38,38,0.08)',   border: 'rgba(220,38,38,0.20)' },
    'Fare Pending':       { label: 'Payment due',        color: '#dc2626', bg: 'rgba(220,38,38,0.08)',   border: 'rgba(220,38,38,0.20)' },
    'Payment Failed':     { label: 'Payment failed',     color: '#dc2626', bg: 'rgba(220,38,38,0.08)',   border: 'rgba(220,38,38,0.20)' },
    'Meds pending':       { label: 'Packing meds',       color: '#2563eb', bg: 'rgba(37,99,235,0.08)',   border: 'rgba(37,99,235,0.20)' },
    'Meds Sent':          { label: 'Meds dispatched',    color: '#2563eb', bg: 'rgba(37,99,235,0.08)',   border: 'rgba(37,99,235,0.20)' },
    'On Treatment':       { label: 'In treatment',       color: '#16a34a', bg: 'rgba(22,163,74,0.09)',   border: 'rgba(22,163,74,0.22)' },
    'On Hold':            { label: 'Treatment paused',   color: '#6b7280', bg: 'rgba(107,114,128,0.08)', border: 'rgba(107,114,128,0.18)' },
    'Dropped':            { label: 'Case closed',        color: '#6b7280', bg: 'rgba(107,114,128,0.08)', border: 'rgba(107,114,128,0.18)' },
};

const mapStatus = (statusValue) => {
    if (!statusValue) return null;
    return STATUS_MAP[statusValue.trim()] || { label: statusValue.trim(), color: '#6b7280', bg: 'rgba(107,114,128,0.08)', border: 'rgba(107,114,128,0.18)' };
};

// eslint-disable-next-line no-unused-vars -- Icon is used as <Icon />; the linter doesn't see JSX use
const InfoRow = ({ icon: Icon, label, value, highlight = false, isSmall = false }) => (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
        <div style={{
            width: isSmall ? '32px' : '40px',
            height: isSmall ? '32px' : '40px',
            borderRadius: '50%',
            background: 'rgba(63, 100, 55, 0.10)',
            border: '1px solid rgba(63, 100, 55, 0.15)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0, marginTop: '2px'
        }}>
            <Icon size={isSmall ? 16 : 20} strokeWidth={1.5} color="#3f6437" />
        </div>

        <div style={{ flex: 1 }}>
            <p style={{
                fontSize: '0.7rem',
                color: 'var(--color-text-muted)',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                marginBottom: '2px',
                minHeight: isSmall ? '28px' : 'auto',
                display: 'flex', alignItems: 'center'
            }}>
                {label}
            </p>
            <p style={{
                fontFamily: 'var(--font-heading)',
                fontSize: isSmall ? '0.88rem' : '1rem',
                fontWeight: highlight ? 600 : 500,
                color: 'var(--color-primary-dark)',
                lineHeight: 1.2
            }}>
                {value}
            </p>
        </div>
    </div>
);

const ConsultationInfo = ({ doctor, complaint, consultDate, followUp, status }) => {
    return (
        <Card
            className="action-card"
            style={{
                marginBottom: '16px',
                borderRadius: '20px',
                padding: '20px',
                background: '#ffffff',
                border: '1px solid rgba(63,100,55,0.10)',
                boxShadow: '0 2px 12px rgba(63,100,55,0.08)',
            }}
        >
            <h3 style={{
                fontSize: '1.1rem', color: 'var(--color-primary-dark)',
                marginBottom: '16px', fontWeight: 600
            }}>
                Your care summary
            </h3>

            <div style={{ marginBottom: '16px' }}>
                <InfoRow icon={User} label="Your doctor" value={doctor} highlight />
            </div>

            <div style={{ marginBottom: '16px' }}>
                <InfoRow icon={Activity} label="Primary concern" value={complaint} />
            </div>

            {/* Dates — light tinted inner panel */}
            <div style={{
                display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px',
                marginBottom: '16px',
                background: 'rgba(63,100,55,0.04)',
                borderRadius: '14px', padding: '12px',
                border: '1px solid rgba(63,100,55,0.08)',
            }}>
                <InfoRow icon={Calendar} label="Consultation date" value={formatDate(consultDate)} isSmall />
                <InfoRow icon={Calendar} label="Next follow-up" value={formatDate(followUp)} isSmall />
            </div>

            {/* Status */}
            {(() => {
                const s = mapStatus(status);
                if (!s) return null;
                return (
                    <div style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        paddingTop: '14px',
                        borderTop: '1px solid rgba(63,100,55,0.10)',
                    }}>
                        <span style={{ fontSize: '0.83rem', color: 'var(--color-secondary)', fontWeight: 500 }}>
                            Treatment status
                        </span>
                        <div style={{
                            display: 'inline-flex', alignItems: 'center', gap: '6px',
                            background: s.bg, border: `1px solid ${s.border}`,
                            borderRadius: '20px', padding: '5px 13px',
                        }}>
                            <div style={{ width: '7px', height: '7px', borderRadius: '50%', background: s.color, boxShadow: `0 0 5px ${s.color}55` }} />
                            <span style={{ fontSize: '0.72rem', fontWeight: 700, color: s.color, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                                {s.label}
                            </span>
                        </div>
                    </div>
                );
            })()}
        </Card>
    );
};

export default ConsultationInfo;
