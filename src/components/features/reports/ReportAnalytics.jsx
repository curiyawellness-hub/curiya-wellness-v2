import React, { useState, useEffect, useCallback, useMemo } from 'react';
import HeroBanner from '../../ui/HeroBanner';
import MarkerCard from '../../ui/MarkerCard';
import { Activity, Clock, Trash2, ChevronRight, FileText, AlertCircle, RefreshCw } from 'lucide-react';
import { useAuth } from '../../../services/AuthContext';
import { fetchFromWebhook, resolvePatientIdentity } from '../../../services/patientApi';
import GlobalShimmer from '../../ui/GlobalShimmer';
import '../../ui/shimmer.css';

const ReportAnalytics = ({ report, onBack, onDelete }) => {
    const { user, patientData } = useAuth();
    const [results, setResults] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const reportId = report?.report_id || report?.upload_id;
    const identity = useMemo(() => resolvePatientIdentity(patientData, user, report), [patientData, user, report]);

    const fetchResults = useCallback(async (isSilent = false) => {
        if (!reportId) return;
        if (!isSilent) setIsLoading(true);
        try {
            const data = await fetchFromWebhook('patient/report/results', {
                method: 'GET',
                extras: { report_id: reportId },
                identity: { ...identity, idToken: user?.idToken }
            });
            let markers = null;
            if (Array.isArray(data)) markers = data;
            else if (data && typeof data === 'object') {
                markers = data.results || data.data || data.items || data.markers || null;
                if (!Array.isArray(markers)) markers = null;
            }
            if (markers?.length > 0) { setResults(markers); setError(null); }
            else if (data?.status === 'processing') setResults({ status: 'processing' });
            else if (!isSilent) setError('No results found for this report yet.');
        } catch (err) {
            console.error('Report results fetch failed:', err);
            if (!isSilent) setError("We couldn't load this report's results. Please try again.");
        } finally {
            if (!isSilent) setIsLoading(false);
        }
    }, [reportId, identity, user?.idToken]);

    useEffect(() => {
        fetchResults();
        const interval = setInterval(() => {
            if (results?.status === 'processing') fetchResults(true);
        }, 15000);
        return () => clearInterval(interval);
    }, [fetchResults, results?.status]);

    const handleDelete = async () => {
        if (isDeleting) return;
        if (window.confirm('Delete this report? This cannot be undone.')) {
            setIsDeleting(true);
            try { await onDelete?.(reportId); }
            catch (err) { alert(err?.message || 'Failed to delete.'); setIsDeleting(false); }
        }
    };

    const isProcessing = results?.status === 'processing';
    const markers = Array.isArray(results) ? results : [];
    const stats = {
        total: markers.length,
        optimal: markers.filter(m => ['optimal','normal'].includes(m.status?.toLowerCase())).length,
        high: markers.filter(m => ['high','very high'].includes(m.status?.toLowerCase())).length,
        low: markers.filter(m => ['low','very low'].includes(m.status?.toLowerCase())).length,
    };

    // Status label follows what's actually on screen
    const analysisStatus =
        isLoading && !results ? { label: 'Loading…', color: '#6b7280' }
        : isProcessing ? { label: 'Analysing…', color: '#d97706' }
        : markers.length > 0 ? { label: 'Analysis ready', color: '#16a34a' }
        : { label: 'Not available yet', color: '#6b7280' };

    const handleRetry = () => {
        setError(null);
        fetchResults();
    };

    return (
        <div>
            {/* Hero */}
            <HeroBanner
                title={report?.title || 'Lab Report'}
                label="LAB REPORT"
                onBack={onBack}
                backText="Back"
                badge={report?.date || 'View'}
                height="150px"
            />

            {/* Delete + status row */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '16px 0 20px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{ width: '7px', height: '7px', borderRadius: '50%', background: analysisStatus.color, boxShadow: `0 0 6px ${analysisStatus.color}` }} />
                    <span style={{ fontSize: '12px', fontWeight: 600, color: analysisStatus.color }}>{analysisStatus.label}</span>
                </div>
                <button
                    onClick={handleDelete}
                    disabled={isDeleting}
                    style={{
                        display: 'flex', alignItems: 'center', gap: '6px',
                        background: 'rgba(239,68,68,0.07)',
                        border: '1px solid rgba(239,68,68,0.15)',
                        borderRadius: '50px', padding: '7px 14px',
                        color: '#dc2626', fontWeight: 600, fontSize: '12px',
                        cursor: isDeleting ? 'not-allowed' : 'pointer',
                        opacity: isDeleting ? 0.6 : 1,
                    }}
                >
                    <Trash2 size={13} />
                    {isDeleting ? 'Deleting…' : 'Delete'}
                </button>
            </div>

            {/* Stats grid */}
            {!isProcessing && markers.length > 0 && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '10px', marginBottom: '24px' }}>
                    {[
                        { label: 'Total',   val: stats.total,   bg: 'rgba(63,100,55,0.06)',  col: 'var(--color-primary-dark)' },
                        { label: 'Optimal', val: stats.optimal, bg: 'rgba(22,163,74,0.07)',   col: '#16a34a' },
                        { label: 'High',    val: stats.high,    bg: 'rgba(217,119,6,0.07)',   col: '#d97706' },
                        { label: 'Low',     val: stats.low,     bg: 'rgba(37,99,235,0.07)',   col: '#2563eb' },
                    ].map((s, i) => (
                        <div key={i} style={{
                            background: s.bg, borderRadius: '16px',
                            padding: '14px 6px', textAlign: 'center',
                            border: '1px solid rgba(63,100,55,0.08)',
                        }}>
                            <div style={{ fontSize: '24px', fontWeight: 400, color: s.col, fontFamily: 'var(--font-heading)', lineHeight: 1 }}>
                                {s.val}
                            </div>
                            <div style={{ fontSize: '9px', fontWeight: 700, color: s.col, opacity: 0.65, letterSpacing: '0.06em', marginTop: '4px', textTransform: 'uppercase' }}>
                                {s.label}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Markers */}
            <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--color-secondary)', letterSpacing: '0.12em', marginBottom: '12px', textTransform: 'uppercase' }}>
                Your Biomarkers
            </div>

            {isLoading && !results ? (
                <GlobalShimmer type="card" count={3} />
            ) : isProcessing ? (
                <div style={{ background: '#fff', border: '1px solid var(--color-border)', borderRadius: '20px', padding: '40px 24px', textAlign: 'center', boxShadow: 'var(--shadow-card)' }}>
                    <Activity size={28} color="#3f6437" style={{ marginBottom: '12px' }} />
                    <div style={{ fontWeight: 600, color: 'var(--color-primary-dark)', marginBottom: '4px' }}>Analysing your report…</div>
                    <div style={{ fontSize: '13px', color: 'var(--color-secondary)' }}>This usually takes 1–2 minutes</div>
                </div>
            ) : error ? (
                <div style={{ background: '#fff', border: '1px solid var(--color-border)', borderRadius: '20px', padding: '32px 24px', textAlign: 'center', boxShadow: 'var(--shadow-card)' }}>
                    <AlertCircle size={24} color="#d97706" style={{ marginBottom: '10px' }} />
                    <div style={{ fontSize: '13px', color: 'var(--color-secondary)' }}>{error}</div>
                    <button
                        onClick={handleRetry}
                        className="btn-primary"
                        style={{ width: 'auto', margin: '16px auto 0', padding: '10px 22px', fontSize: '0.9rem' }}
                    >
                        <RefreshCw size={15} /> Try again
                    </button>
                </div>
            ) : markers.length > 0 ? (
                markers.map((m, idx) => {
                    const label =
                        m.name || m.marker || m.label || m.test_name ||
                        m.parameter || m.biomarker || m.marker_name ||
                        m.test || m.analyte || m.parameter_name || '—';

                    const rangeStr = String(
                        m.range || m.reference_range || m.normal_range ||
                        m.ref_range || m.reference || m.normal || ''
                    );
                    const nums = rangeStr.match(/\d+(\.\d+)?/g);

                    const refMin = parseFloat(
                        nums?.[0] ?? m.reference_min ?? m.ref_min ??
                        m.min ?? m.lower ?? m.low ?? ''
                    ) || null;
                    const refMax = parseFloat(
                        nums?.[1] ?? m.reference_max ?? m.ref_max ??
                        m.max ?? m.upper ?? m.high ?? ''
                    ) || null;

                    const value = m.value ?? m.result ?? m.result_value ?? m.observed ?? '';
                    const unit = m.unit ?? m.units ?? m.unit_of_measure ?? '';
                    const status = m.status ?? m.flag ?? m.interpretation ?? '';

                    return (
                        <MarkerCard
                            key={idx}
                            label={label}
                            value={value}
                            unit={unit}
                            referenceMin={refMin !== null && !isNaN(refMin) ? refMin : null}
                            referenceMax={refMax !== null && !isNaN(refMax) ? refMax : null}
                            status={status}
                            rawMarker={m}
                        />
                    );
                })
            ) : (
                <div style={{ background: '#fff', border: '1px solid var(--color-border)', borderRadius: '20px', padding: '32px', textAlign: 'center', color: 'var(--color-secondary)', fontSize: '14px', boxShadow: 'var(--shadow-card)' }}>
                    No markers available yet.
                </div>
            )}

            {/* Original document */}
            {report?.url && (
                <div style={{ marginTop: '24px' }}>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--color-secondary)', letterSpacing: '0.12em', marginBottom: '10px', textTransform: 'uppercase' }}>
                        Original Document
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#fff', border: '1px solid var(--color-border)', borderRadius: '18px', padding: '14px 18px', boxShadow: 'var(--shadow-card)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <div style={{ width: '40px', height: '40px', background: 'rgba(63,100,55,0.08)', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <FileText size={20} color="#3f6437" />
                            </div>
                            <div>
                                <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--color-primary-dark)' }}>View Original File</div>
                                <div style={{ fontSize: '11px', color: 'var(--color-secondary)' }}>Open your full report</div>
                            </div>
                        </div>
                        <button
                            onClick={() => window.open(report.url, '_blank')}
                            style={{ background: 'linear-gradient(180deg,#4a7a40,#3f6437)', color: '#fff', border: 'none', padding: '9px 16px', borderRadius: '50px', fontWeight: 700, fontSize: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px', boxShadow: '0 3px 10px rgba(63,100,55,0.25)' }}
                        >
                            Open <ChevronRight size={14} />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ReportAnalytics;
