import React from 'react';
import { BriefCard, SectionLabel, ContentLoader } from '../../ui/PageSections';
import { FileText, ChevronRight, Plus, AlertCircle, ClipboardList, Upload, RefreshCw, Calendar } from 'lucide-react';

const colors = {
    g1: '#1a3d18',
    g2: '#3f6437',
    g3: '#4a7a40',
    g4: '#5a8a50',
};

// Earthy icon colour per report type, so lab reports and scans are easy to tell apart
const TYPE_TONES = {
    'Lab Report':   { color: '#d97706', bg: 'rgba(217,119,6,0.10)', border: 'rgba(217,119,6,0.22)' },  // turmeric
    'Scan':         { color: '#b85c38', bg: 'rgba(184,92,56,0.10)', border: 'rgba(184,92,56,0.22)' },  // terracotta
    'Prescription': { color: '#3f6437', bg: 'rgba(63,100,55,0.10)', border: 'rgba(63,100,55,0.20)' },  // olive
    'Report':       { color: '#a16207', bg: 'rgba(161,98,7,0.10)', border: 'rgba(161,98,7,0.22)' },    // ochre
};

const StatusBadge = ({ status }) => {
    const isReady = status === 'Ready';
    return (
        <span style={{
            padding: '4px 10px',
            borderRadius: '20px',
            fontSize: '0.75rem',
            fontWeight: 600,
            // Ready = status green; Processing = turmeric (same family as the rest of the app)
            background: isReady ? 'rgba(22,163,74,0.10)' : 'rgba(217,119,6,0.10)',
            color: isReady ? '#15803d' : '#b45309',
            border: isReady ? '1px solid rgba(22,163,74,0.22)' : '1px solid rgba(217,119,6,0.25)',
            display: 'inline-block'
        }}>
            {status}
        </span>
    );
};

// Lets a card act like a button for keyboard users (Enter or Space)
const onActivateKey = (action) => (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        action();
    }
};

const ReportList = ({ reports = [], isLoading, fetchError, onRetry, onSelect, onUpload }) => {
    const heroCardStyle = {
        position: 'relative',
        overflow: 'hidden',
        background: 'var(--glass-bg)',
        border: 'var(--glass-border)',
        boxShadow: 'var(--glass-shadow)',
        borderRadius: '24px',
    };

    // ── Upload Info Card (like "Follow for 2 Weeks") ──────────────────────
    const uploadCard = (
        <BriefCard icon={Upload} title="Upload Your Reports" subtitle="Share Results with Your Doctor">
            Upload Blood Work, Scans, or Lab Reports so Your Doctor Can Review Them and Refine Your Care Plan.
        </BriefCard>
    );

    // ── Loading ───────────────────────────────────────────────────────────
    if (isLoading) return (
        <div>
            {uploadCard}
            <SectionLabel>YOUR REPORTS</SectionLabel>
            <ContentLoader count={3} />
        </div>
    );

    // ── Error ─────────────────────────────────────────────────────────────
    if (fetchError) return (
        <div>
            {uploadCard}
            <SectionLabel>YOUR REPORTS</SectionLabel>
            <div style={{ ...heroCardStyle, padding: '32px 20px', textAlign: 'center' }}>
                <AlertCircle size={32} style={{ marginBottom: '12px', opacity: 0.7, color: colors.g1 }} />
                <p style={{ fontWeight: 600, marginBottom: '4px', color: colors.g1 }}>Could Not Load Reports</p>
                <p style={{ fontSize: '0.85rem', opacity: 0.7, color: colors.g2 }}>{fetchError}</p>
                {onRetry && (
                    <button
                        type="button"
                        onClick={onRetry}
                        className="btn-primary"
                        style={{ width: 'auto', margin: '16px auto 0', padding: '10px 22px', fontSize: '0.9rem' }}
                    >
                        <RefreshCw size={15} /> Try Again
                    </button>
                )}
            </div>
        </div>
    );

    // ── Empty State ───────────────────────────────────────────────────────
    if (reports.length === 0) return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {uploadCard}
            <div className="animate-slide-up" style={{ animationDelay: '0.1s', opacity: 0 }}>
                <div style={{ ...heroCardStyle, padding: '36px 24px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
                    <ClipboardList size={40} strokeWidth={1.5} style={{ color: colors.g3, opacity: 0.75 }} />
                    <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: colors.g1, margin: 0 }}>Start Tracking Your Progress</h2>
                    <p style={{ fontSize: '0.9rem', color: colors.g2, lineHeight: 1.6, maxWidth: '240px', margin: 0, opacity: 0.85 }}>
                        Upload Lab Reports so Your Doctor Can Monitor Your Health and Refine Your Care.
                    </p>
                    <button
                        type="button"
                        onClick={onUpload}
                        style={{
                            marginTop: '4px', padding: '11px 22px', minHeight: '44px',
                            background: `linear-gradient(135deg, ${colors.g3}, ${colors.g2})`,
                            color: 'white', border: 'none', borderRadius: '12px',
                            fontWeight: 600, fontSize: '0.9rem',
                            display: 'inline-flex', alignItems: 'center', gap: '8px',
                            cursor: 'pointer', boxShadow: '0 4px 12px rgba(63,100,55,0.25)',
                        }}
                    >
                        <Plus size={16} /> Upload Your First Report
                    </button>
                </div>
            </div>
        </div>
    );

    // ── List ──────────────────────────────────────────────────────────────
    return (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
            {uploadCard}

            {/* Section Label */}
            <SectionLabel>YOUR REPORTS</SectionLabel>

            {/* Report Cards */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {reports.map((report, idx) => {
                    const tone = TYPE_TONES[report.display_type] || TYPE_TONES.Report;
                    return (
                    <div
                        key={report.upload_id || report.report_id}
                        className="animate-slide-up"
                        style={{ 
                            animationDelay: `${0.05 + idx * 0.07}s`,
                            opacity: 0
                        }}
                    >
                        <div
                            onClick={() => onSelect(report)}
                            onKeyDown={onActivateKey(() => onSelect(report))}
                            role="button"
                            tabIndex={0}
                            aria-label={`Open ${report.title}, ${report.date}, ${report.status}`}
                            className="action-card hero-card"
                            style={{
                                ...heroCardStyle,
                                // Turmeric stripe only while a report is still processing
                                ...(report.status !== 'Ready' && { borderLeft: '4px solid #d97706' }),
                                cursor: 'pointer', display: 'flex',
                                alignItems: 'center', gap: '14px', padding: '15px 16px',
                            }}
                        >
                            {/* Content layer */}
                            <div style={{ position: 'relative', zIndex: 2, display: 'flex', alignItems: 'center', gap: '14px', flex: 1, minWidth: 0 }}>
                                {/* File Icon */}
                                <div style={{
                                    width: '48px', height: '48px', borderRadius: '16px',
                                    background: tone.bg,
                                    border: `1px solid ${tone.border}`,
                                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                                }}>
                                    <FileText size={22} color={tone.color} />
                                </div>

                                {/* Text */}
                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{
                                        fontFamily: 'var(--font-heading)', fontSize: '14px', fontWeight: 600,
                                        color: colors.g1, marginBottom: '4px',
                                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
                                    }}>
                                        {report.title}
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px 8px', flexWrap: 'wrap' }}>
                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: 'var(--color-secondary)', fontWeight: 500, whiteSpace: 'nowrap' }}>
                                            <Calendar size={12} color="#d97706" /> {report.date}
                                        </span>
                                        <StatusBadge status={report.status} />
                                    </div>
                                </div>

                                {/* Arrow (the whole card is the button) */}
                                <span aria-hidden="true" style={{
                                    height: '36px', width: '36px', borderRadius: '11px',
                                    background: `linear-gradient(135deg, ${colors.g3}, ${colors.g2})`,
                                    color: 'white', border: 'none',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    cursor: 'pointer', boxShadow: '0 3px 10px rgba(63,100,55,0.2)', flexShrink: 0,
                                }}>
                                    <ChevronRight size={16} strokeWidth={2.5} />
                                </span>
                            </div>
                        </div>
                    </div>
                    );
                })}
            </div>

            {/* Upload More Row */}
            <div
                className="animate-slide-up"
                style={{
                    marginTop: '10px',
                    animationDelay: `${0.05 + reports.length * 0.07}s`,
                    opacity: 0
                }}
            >
                <div
                    onClick={onUpload}
                    onKeyDown={onActivateKey(onUpload)}
                    role="button"
                    tabIndex={0}
                    aria-label="Upload Another Report"
                    className="action-card hero-card"
                    // Warm sand card with a dashed turmeric edge: "add something here"
                    style={{
                        ...heroCardStyle, background: '#fbf7ef', border: '1.5px dashed rgba(217,119,6,0.45)', boxShadow: 'none',
                        cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '14px', padding: '15px 16px',
                    }}
                >
                    <div style={{ position: 'relative', zIndex: 2, display: 'flex', alignItems: 'center', gap: '14px', flex: 1 }}>
                        <div style={{
                            width: '48px', height: '48px', borderRadius: '16px',
                            background: 'rgba(217,119,6,0.12)',
                            border: '1px solid rgba(217,119,6,0.25)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                        }}>
                            <Plus size={22} color="#d97706" />
                        </div>
                        <div style={{ flex: 1 }}>
                            <div style={{ fontFamily: 'var(--font-heading)', fontSize: '15px', fontWeight: 600, color: colors.g1 }}>Upload Another Report</div>
                            <div style={{ fontSize: '11px', color: '#b45309', marginTop: '2px', fontWeight: 500 }}>Add to Your Health Records</div>
                        </div>
                        <span aria-hidden="true" style={{
                            height: '36px', borderRadius: '11px',
                            background: `linear-gradient(135deg, ${colors.g3}, ${colors.g2})`,
                            color: 'white', border: 'none', padding: '0 12px',
                            fontSize: '11px', fontWeight: 600,
                            display: 'flex', alignItems: 'center', gap: '4px',
                            cursor: 'pointer', boxShadow: '0 3px 10px rgba(63,100,55,0.2)',
                        }}>
                            Upload <Upload size={12} strokeWidth={2.5} />
                        </span>
                    </div>
                </div>
            </div>

        </div>
    );
};

export default ReportList;
