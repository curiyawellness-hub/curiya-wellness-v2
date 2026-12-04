import React from 'react';
import { readRange, describeRange } from '../features/reports/referenceRange';

const getConfig = (status) => {
    const s = (status || '').toLowerCase();
    if (s === 'optimal' || s === 'normal')
        return { color: '#16a34a', bg: '#f0fdf4', border: 'rgba(22,163,74,0.18)', label: 'Optimal' };
    if (s === 'high' || s === 'very high')
        return { color: '#d97706', bg: '#fffbeb', border: 'rgba(217,119,6,0.18)', label: 'High' };
    if (s === 'low' || s === 'very low')
        return { color: '#2563eb', bg: '#eff6ff', border: 'rgba(37,99,235,0.18)', label: 'Low' };
    return { color: '#6b7280', bg: '#f9fafb', border: 'rgba(0,0,0,0.08)', label: status || '—' };
};

const isNum = (n) => typeof n === 'number' && Number.isFinite(n);

// range = { min, max, text } from readRange(). Either bound may be missing:
// "< 200" has only a max, "> 30" has only a min.
const MarkerCard = ({ label, value, unit, range, status, rawMarker }) => {
    const cfg = getConfig(status);
    const numValue = parseFloat(value);
    const hasValue = Number.isFinite(numValue);

    const { min: refMin, max: refMax, text: rangeText } = range || readRange(rawMarker || {});
    const hasMin = isNum(refMin);
    const hasMax = isNum(refMax);
    const hasBothBounds = hasMin && hasMax && refMax > refMin;
    const onlyMax = hasMax && !hasMin;
    const onlyMin = hasMin && !hasMax;
    const hasRange = hasBothBounds || onlyMax || onlyMin;

    // Status-based fallback dot position (always show bar)
    const s = (status || '').toLowerCase();
    const fallbackDot = s === 'low' || s === 'very low' ? 18
        : s === 'high' || s === 'very high' ? 82
        : 50;

    // Where the green "normal" zone sits on the bar, and where the value dot goes
    let greenStart = 33.3, greenWidth = 33.4, dotPos = fallbackDot;
    let trackMin = null, trackMax = null;

    if (hasBothBounds) {
        const span = refMax - refMin;
        trackMin = Math.max(0, refMin - span * 0.6);
        trackMax = refMax + span * 0.6;
    } else if (onlyMax && refMax > 0) {
        // "Below 200": normal from 0 up to the limit
        trackMin = 0;
        trackMax = Math.max(refMax * 1.5, hasValue ? numValue * 1.1 : 0);
    } else if (onlyMin && refMin > 0) {
        // "Above 30": normal from the limit upwards
        trackMin = 0;
        trackMax = Math.max(refMin * 2, hasValue ? numValue * 1.15 : 0);
    }

    const total = trackMax !== null ? trackMax - trackMin : 0;
    const showsNumbers = total > 0;
    if (showsNumbers) {
        const lower = onlyMax ? trackMin : refMin;
        const upper = onlyMin ? trackMax : refMax;
        greenStart = ((lower - trackMin) / total) * 100;
        greenWidth = ((upper - lower) / total) * 100;
        if (hasValue) dotPos = Math.max(3, Math.min(97, ((numValue - trackMin) / total) * 100));
    }

    const tagPos = Math.max(8, Math.min(92, dotPos));

    // Bar labels: a grey scale end too close to a green range bound would print on top of it
    // (e.g. "0" and "0" when the range starts at 0), so the grey one is left out
    const LABEL_GAP = 15; // % of the bar
    const EDGE = 5; // % of the bar; a bound this close to an end is aligned to the end, not centred
    const greenEnd = greenStart + greenWidth;
    const showTrackMin = greenStart >= LABEL_GAP;
    const showTrackMax = 100 - greenEnd >= LABEL_GAP;
    // One-sided ranges only print the bound that exists
    const showMinBound = hasBothBounds || onlyMin;
    const showMaxBound = hasBothBounds || onlyMax;
    const roundLabel = (n) => Math.round(n * 10) / 10;
    const minLabelPos = greenStart < EDGE ? { left: 0 } : { left: `${greenStart}%`, transform: 'translateX(-50%)' };
    const maxLabelPos = greenEnd > 100 - EDGE ? { right: 0 } : { left: `${greenEnd}%`, transform: 'translateX(-50%)' };

    return (
        <div style={{
            background: '#ffffff',
            border: '1px solid rgba(63,100,55,0.10)',
            boxShadow: '0 2px 8px rgba(63,100,55,0.06)',
            borderRadius: '16px',
            padding: '12px 16px',
            marginBottom: '8px',
        }}>
            {/* Name + status */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                <h3 style={{
                    fontFamily: 'var(--font-heading)', fontSize: '14px', fontWeight: 600,
                    color: 'var(--color-primary-dark)', margin: 0, lineHeight: 1.3, paddingRight: '10px',
                }}>
                    {label}
                </h3>
                <div style={{
                    display: 'inline-flex', alignItems: 'center', gap: '5px',
                    background: cfg.bg, border: `1px solid ${cfg.border}`,
                    borderRadius: '20px', padding: '4px 10px', flexShrink: 0,
                }}>
                    <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: cfg.color }} />
                    <span style={{ fontSize: '10px', fontWeight: 700, color: cfg.color, letterSpacing: '0.04em' }}>
                        {cfg.label.toUpperCase()}
                    </span>
                </div>
            </div>

            {/* Value */}
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '5px', marginBottom: '2px' }}>
                <span style={{ fontFamily: 'var(--font-heading)', fontSize: '24px', fontWeight: 400, color: 'var(--color-primary-dark)', lineHeight: 1 }}>
                    {value}
                </span>
                {unit && <span style={{ fontSize: '11px', fontWeight: 500, color: 'var(--color-text-muted)' }}>{unit}</span>}
            </div>

            {/* Ref range text */}
            <p style={{ fontSize: '10px', color: 'var(--color-secondary)', fontWeight: 500, margin: '0 0 10px' }}>
                Normal Range: {hasRange
                    ? describeRange({ min: onlyMax ? null : refMin, max: onlyMin ? null : refMax, text: rangeText }, unit)
                    : (rangeText || '—')}
            </p>

            {/* Range bar — always visible */}
            <div style={{ position: 'relative', paddingTop: '20px', paddingBottom: '14px' }}>
                {/* Floating value tag */}
                <div style={{
                    position: 'absolute', top: 0, left: `${tagPos}%`,
                    transform: 'translateX(-50%)',
                    background: cfg.color, color: '#fff',
                    padding: '2px 8px', borderRadius: '6px',
                    fontSize: '10px', fontWeight: 700,
                    fontFamily: 'monospace', whiteSpace: 'nowrap',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.14)', zIndex: 2,
                }}>
                    {value}{unit ? ` ${unit}` : ''}
                    <div style={{
                        position: 'absolute', bottom: '-4px', left: '50%',
                        transform: 'translateX(-50%)',
                        borderLeft: '4px solid transparent', borderRight: '4px solid transparent',
                        borderTop: `4px solid ${cfg.color}`,
                    }} />
                </div>

                {/* Track */}
                <div style={{ width: '100%', height: '7px', background: '#e5e7eb', borderRadius: '100px', position: 'relative' }}>
                    {/* Normal (green) zone */}
                    <div style={{
                        position: 'absolute', left: `${greenStart}%`, width: `${greenWidth}%`,
                        height: '100%', background: '#86efac', borderRadius: '100px',
                    }} />
                    {/* Dot */}
                    <div style={{
                        position: 'absolute', left: `${dotPos}%`, top: '50%',
                        transform: 'translate(-50%, -50%)',
                        width: '12px', height: '12px', borderRadius: '50%',
                        background: cfg.color, border: '3px solid #fff',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.16)', zIndex: 3,
                    }} />
                </div>

                {/* Labels */}
                <div style={{ position: 'relative', height: '16px', marginTop: '6px' }}>
                    {showsNumbers ? (
                        <>
                            {showTrackMin && (
                                <span style={{ position: 'absolute', left: 0, fontSize: '9px', color: '#9ca3af', fontFamily: 'monospace', fontWeight: 600 }}>
                                    {roundLabel(trackMin)}
                                </span>
                            )}
                            {showMinBound && (
                                <span style={{ position: 'absolute', ...minLabelPos, fontSize: '9px', color: '#16a34a', fontFamily: 'monospace', fontWeight: 700 }}>
                                    {refMin}
                                </span>
                            )}
                            {showMaxBound && (
                                <span style={{ position: 'absolute', ...maxLabelPos, fontSize: '9px', color: '#16a34a', fontFamily: 'monospace', fontWeight: 700 }}>
                                    {refMax}
                                </span>
                            )}
                            {showTrackMax && (
                                <span style={{ position: 'absolute', right: 0, fontSize: '9px', color: '#9ca3af', fontFamily: 'monospace', fontWeight: 600 }}>
                                    {roundLabel(trackMax)}
                                </span>
                            )}
                        </>
                    ) : (
                        <>
                            <span style={{ position: 'absolute', left: 0, fontSize: '9px', color: '#9ca3af', fontWeight: 700 }}>Low</span>
                            <span style={{ position: 'absolute', left: '50%', transform: 'translateX(-50%)', fontSize: '9px', color: '#16a34a', fontWeight: 700 }}>Normal</span>
                            <span style={{ position: 'absolute', right: 0, fontSize: '9px', color: '#9ca3af', fontWeight: 700 }}>High</span>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default MarkerCard;
