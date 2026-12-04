import React, { useState, useMemo } from 'react';
import ReactDOM from 'react-dom';
import { X, CheckCircle, Sun, Sunset, Moon, Loader2 } from 'lucide-react';
import { useAuth } from '../../../services/AuthContext';
import { fetchFromPatientWebhook } from '../../../services/patientApi';
import { useSheet } from '../../../services/backButton';
import { localDayKey, addDays, daysBetween, niceDay } from './followUpDates';

const SLOTS = [
    { id: 'Morning', hint: '9 AM – 12 PM', icon: Sun },
    { id: 'Afternoon', hint: '12 PM – 4 PM', icon: Sunset },
    { id: 'Evening', hint: '4 PM – 8 PM', icon: Moon },
];

// Messages for the reasons n8n turns a change down
const ERROR_TEXT = {
    limit_reached: "You've Used Both Date Changes. Please Talk to Us to Pick Another Date.",
    date_out_of_range: 'Please Pick One of the Dates Shown.',
    same_date: 'This Is Already Your Follow-Up Time.',
    invalid_slot: 'Please Pick a Time of Day.',
};

// Tomorrow up to the last allowed date (15 days after the original follow-up); n8n checks the same range
const daysUpTo = (lastKey) => {
    const tomorrow = addDays(localDayKey(), 1);
    if (!lastKey || lastKey < tomorrow) return [];
    return Array.from({ length: daysBetween(tomorrow, lastKey) + 1 }, (_, i) => {
        const key = addDays(tomorrow, i);
        const [y, m, d] = key.split('-').map(Number);
        const date = new Date(y, m - 1, d);
        return {
            key,
            weekday: date.toLocaleDateString('en-IN', { weekday: 'short' }),
            day: d,
            month: date.toLocaleDateString('en-IN', { month: 'short' }),
        };
    });
};

const RescheduleModal = ({ isOpen, onClose, onRescheduled, onContact, currentDate, currentSlot, lastDate, changesLeft }) => {
    const auth = useAuth();
    const days = useMemo(() => daysUpTo(lastDate), [lastDate]);
    const [date, setDate] = useState(null);
    const [slot, setSlot] = useState(null);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState('');
    const [sent, setSent] = useState(false);

    const close = () => {
        if (sending) return;
        setDate(null);
        setSlot(null);
        setError('');
        setSent(false);
        onClose();
    };
    // Phone Back button and Escape close the sheet; the page behind doesn't scroll
    useSheet(isOpen, close);

    if (!isOpen) return null;

    const unchanged = date === currentDate && slot === currentSlot;

    const submit = async () => {
        if (!date || !slot || unchanged || sending) return;
        setSending(true);
        setError('');
        try {
            const result = await fetchFromPatientWebhook('reschedule-followup', auth, {
                method: 'POST',
                bodyExtras: { preferred_date: date, slot }
            });
            setSent(true);
            onRescheduled?.({ date, slot, used: Number(result?.used) || null });
        } catch (err) {
            console.error('Reschedule failed:', err);
            const message = err?.message || '';
            if (!/session expired/i.test(message)) {
                const code = (message.match(/"error"\s*:\s*"(\w+)"/) || [])[1];
                setError(ERROR_TEXT[code] || "We Couldn't Change Your Follow-Up. Please Try Again.");
            }
        } finally {
            setSending(false);
        }
    };

    const chosenDay = days.find((d) => d.key === date);

    return ReactDOM.createPortal(
        <div
            onClick={close}
            style={{
                position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)', zIndex: 1000,
                display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
            }}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="reschedule-title"
                style={{
                    background: '#ffffff', borderRadius: '28px 28px 0 0', width: '100%', maxWidth: '480px',
                    maxHeight: '88vh', overflowY: 'auto', animation: 'rescheduleSheetUp 0.3s cubic-bezier(0.23,1,0.32,1)',
                }}
            >
                {/* Handle bar */}
                <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '12px', paddingBottom: '4px' }}>
                    <div style={{ width: '32px', height: '3px', borderRadius: '2px', background: 'rgba(63,100,55,0.14)' }} />
                </div>

                {/* Header */}
                <div style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '16px 24px 12px', borderBottom: '1px solid rgba(63,100,55,0.08)',
                }}>
                    <h2 id="reschedule-title" style={{ fontFamily: 'var(--font-heading)', fontSize: '1.25rem', fontWeight: 700, color: 'var(--color-primary-dark)', margin: 0 }}>
                        {sent ? 'Follow-Up Rescheduled' : 'Reschedule Follow-Up'}
                    </h2>
                    <button
                        onClick={close}
                        aria-label="Close"
                        style={{
                            width: '36px', height: '36px', borderRadius: '50%', background: 'rgba(63,100,55,0.08)',
                            border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0,
                        }}
                    >
                        <X size={16} color="#3f6437" />
                    </button>
                </div>

                <div style={{ padding: '20px 24px 32px' }}>
                    {sent ? (
                        <div style={{ textAlign: 'center', padding: '24px 0' }}>
                            <div style={{
                                width: '72px', height: '72px', borderRadius: '50%', background: 'rgba(63,100,55,0.10)',
                                display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px',
                            }}>
                                <CheckCircle size={36} color="#3f6437" />
                            </div>
                            <p style={{ fontFamily: 'var(--font-heading)', fontSize: '1.05rem', fontWeight: 600, color: 'var(--color-primary-dark)', margin: '0 0 8px' }}>
                                {chosenDay ? `${chosenDay.weekday}, ${chosenDay.day} ${chosenDay.month}` : ''} · {slot}
                            </p>
                            <p style={{ fontSize: '0.9rem', color: 'var(--color-secondary)', lineHeight: 1.6, margin: '0 0 24px' }}>
                                Your Follow-Up Is Now Set for This Day. Our Team Will Call You Then.
                            </p>
                            <button onClick={close} className="btn-primary" style={{ width: '100%', padding: '14px', borderRadius: '16px' }}>
                                Done
                            </button>
                        </div>
                    ) : (
                        <>
                            <p style={{ fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#5a8a50', margin: '0 0 10px' }}>
                                Preferred Date
                            </p>
                            <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '6px', marginBottom: '20px' }}>
                                {days.map((d) => {
                                    const active = d.key === date;
                                    const isCurrent = d.key === currentDate;
                                    return (
                                        <button
                                            key={d.key}
                                            onClick={() => setDate(d.key)}
                                            style={{
                                                flex: '0 0 auto', width: '58px', padding: '10px 0', borderRadius: '16px', cursor: 'pointer',
                                                border: active ? '1.5px solid var(--color-btn-bottom)' : '1px solid rgba(26,61,24,0.14)',
                                                background: active ? 'linear-gradient(180deg, var(--color-btn-top) 0%, var(--color-btn-bottom) 100%)' : 'rgba(63,100,55,0.04)',
                                                color: active ? '#ffffff' : 'var(--color-primary-dark)',
                                                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px',
                                            }}
                                        >
                                            <span style={{ fontSize: '0.7rem', opacity: 0.8 }}>{d.weekday}</span>
                                            <span style={{ fontFamily: 'var(--font-heading)', fontSize: '1.15rem', fontWeight: 700 }}>{d.day}</span>
                                            <span style={{ fontSize: '0.7rem', opacity: 0.8 }}>{isCurrent ? 'Current' : d.month}</span>
                                        </button>
                                    );
                                })}
                            </div>
                            {lastDate && onContact && (
                                <p style={{ fontSize: '0.8rem', color: 'var(--color-secondary)', margin: '-10px 0 20px' }}>
                                    Need a Date After {niceDay(lastDate)}?{' '}
                                    <button
                                        type="button"
                                        onClick={onContact}
                                        style={{
                                            padding: '10px 4px', minHeight: '36px', display: 'inline-block', border: 'none', background: 'none', cursor: 'pointer', fontSize: 'inherit',
                                            color: 'var(--color-primary)', fontWeight: 600, textDecoration: 'underline',
                                        }}
                                    >
                                        Talk to Us
                                    </button>
                                </p>
                            )}

                            <p style={{ fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#5a8a50', margin: '0 0 10px' }}>
                                Preferred Time
                            </p>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginBottom: '20px' }}>
                                {SLOTS.map(({ id, hint, icon }) => {
                                    const active = id === slot;
                                    return (
                                        <button
                                            key={id}
                                            onClick={() => setSlot(id)}
                                            style={{
                                                padding: '12px 6px', borderRadius: '16px', cursor: 'pointer',
                                                border: active ? '1.5px solid var(--color-primary)' : '1px solid rgba(26,61,24,0.14)',
                                                background: active ? 'rgba(63,100,55,0.10)' : 'rgba(63,100,55,0.04)',
                                                color: 'var(--color-primary-dark)',
                                                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px',
                                            }}
                                        >
                                            {React.createElement(icon, { size: 18, color: '#3f6437' })}
                                            <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{id}</span>
                                            <span style={{ fontSize: '0.68rem', color: 'var(--color-secondary)' }}>{hint}</span>
                                        </button>
                                    );
                                })}
                            </div>

                            {error && (
                                <div style={{
                                    color: '#991B1B', fontSize: '0.85rem', marginBottom: '14px', background: 'rgba(239,68,68,0.1)',
                                    padding: '12px', borderRadius: '12px', border: '1px solid rgba(239,68,68,0.2)', textAlign: 'center',
                                }}>
                                    {error}
                                </div>
                            )}

                            <button
                                onClick={submit}
                                disabled={!date || !slot || unchanged || sending}
                                className="btn-primary"
                                style={{
                                    width: '100%', padding: '15px', borderRadius: '16px', fontSize: '0.95rem',
                                    opacity: !date || !slot || unchanged ? 0.5 : 1, cursor: !date || !slot || unchanged ? 'not-allowed' : 'pointer',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                                }}
                            >
                                {sending && <Loader2 size={18} className="animate-spin" />}
                                {sending ? 'Saving…' : 'Confirm New Date'}
                            </button>
                            <p style={{ textAlign: 'center', fontSize: '0.75rem', color: 'var(--color-text-muted)', margin: '10px 0 0' }}>
                                {changesLeft === 1
                                    ? 'This Is Your Last Date Change for This Follow-Up.'
                                    : `You Can Change Your Follow-Up Date ${changesLeft} Times.`}
                            </p>
                        </>
                    )}
                </div>
            </div>
            <style>{`@keyframes rescheduleSheetUp { from { transform: translateY(100%); } to { transform: translateY(0); } }`}</style>
        </div>,
        document.body
    );
};

export default RescheduleModal;
