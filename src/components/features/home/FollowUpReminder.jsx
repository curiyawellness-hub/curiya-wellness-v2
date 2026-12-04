import React from 'react';
import { BellRing, CalendarClock } from 'lucide-react';
import { niceDay } from './followUpDates';

const whenText = (daysUntil) => {
    if (daysUntil === 0) return 'Today';
    if (daysUntil === 1) return 'Tomorrow';
    return `In ${daysUntil} Days`;
};

// Shown on Home in the days before a follow-up, or after the team has moved it
const FollowUpReminder = ({ dateKey, daysUntil, slot, movedByTeam, canReschedule, changesLeft, onReschedule, onContact }) => {
    // Moved by team: all-orange notice. Normal reminder: white card, turmeric stripe and bell.
    const tone = movedByTeam
        ? {
            color: '#b45309', link: '#b45309', bg: 'rgba(217,119,6,0.08)', border: '1px solid rgba(217,119,6,0.22)',
            stripe: null, shadow: 'none', iconBg: '#ffffff', iconBorder: 'rgba(217,119,6,0.22)', icon: CalendarClock,
        }
        : {
            color: '#d97706', link: 'var(--color-primary)', bg: '#ffffff', border: '1px solid rgba(63,100,55,0.14)',
            stripe: '4px solid #d97706', shadow: '0 2px 12px rgba(63,100,55,0.08)',
            iconBg: 'rgba(217,119,6,0.10)', iconBorder: 'rgba(217,119,6,0.30)', icon: BellRing,
        };
    const day = `${daysUntil <= 1 ? `${whenText(daysUntil)}, ` : ''}${niceDay(dateKey)}`;

    return (
        <div style={{
            marginBottom: '16px', borderRadius: '20px', padding: '16px 18px',
            background: tone.bg, border: tone.border, boxShadow: tone.shadow,
            ...(tone.stripe && { borderLeft: tone.stripe }),
        }}>
            <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                <div style={{
                    width: '38px', height: '38px', borderRadius: '50%', flexShrink: 0, background: tone.iconBg,
                    border: `1px solid ${tone.iconBorder}`, display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                    {React.createElement(tone.icon, { size: 18, color: tone.color })}
                </div>
                <div style={{ flex: 1 }}>
                    <p style={{ fontFamily: 'var(--font-heading)', fontSize: '1rem', fontWeight: 700, color: 'var(--color-primary-dark)', margin: '0 0 4px' }}>
                        {movedByTeam ? 'Your Follow-Up Has Moved' : `Your Follow-Up Is ${whenText(daysUntil)}`}
                    </p>
                    <p style={{ fontSize: '0.85rem', color: 'var(--color-secondary)', lineHeight: 1.5, margin: 0 }}>
                        {movedByTeam
                            ? <>Sorry We Couldn't Connect Earlier. Our Team Will Call You on <strong>{day}</strong>{slot ? ` · ${slot}` : ''}.</>
                            : <><strong>{niceDay(dateKey)}</strong>{slot ? ` · ${slot}` : ''}. Our Team Will Call You.</>}
                    </p>
                </div>
            </div>

            {canReschedule ? (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', marginTop: '14px' }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                        Can't Make It? {changesLeft} Change{changesLeft === 1 ? '' : 's'} Left
                    </span>
                    <button
                        type="button"
                        onClick={onReschedule}
                        style={{
                            padding: '9px 16px', minHeight: '40px', borderRadius: '12px', cursor: 'pointer', border: 'none',
                            background: 'linear-gradient(180deg, var(--color-btn-top) 0%, var(--color-btn-bottom) 100%)', color: '#ffffff',
                            fontSize: '0.82rem', fontWeight: 600, flexShrink: 0,
                        }}
                    >
                        Reschedule
                    </button>
                </div>
            ) : changesLeft === 0 && (
                <button
                    type="button"
                    onClick={onContact}
                    style={{
                        marginTop: '6px', padding: '10px 0', minHeight: '40px', border: 'none', background: 'none', cursor: 'pointer',
                        fontSize: '0.8rem', fontWeight: 600, color: tone.link, textDecoration: 'underline',
                    }}
                >
                    Can't Make It? Talk to Us
                </button>
            )}
        </div>
    );
};

export default FollowUpReminder;
