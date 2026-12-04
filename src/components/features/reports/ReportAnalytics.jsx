import React, { useState, useEffect, useCallback, useRef } from 'react';
import HeroBanner from '../../ui/HeroBanner';
import MarkerCard from '../../ui/MarkerCard';
import { Activity, Trash2, FileText, AlertCircle, RefreshCw, Eye, Download } from 'lucide-react';
import { useAuth } from '../../../services/AuthContext';
import { fetchFromWebhook, fetchPatientFile, resolvePatientIdentity } from '../../../services/patientApi';
import { readRange } from './referenceRange';
import GlobalShimmer from '../../ui/GlobalShimmer';
import '../../ui/shimmer.css';

// Only these file kinds are shown inside the app's own tab. Anything else is saved as a
// download instead, so an unexpected file (e.g. a web page) can never run inside the app.
const VIEWABLE_TYPES = {
    pdf: 'application/pdf',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
};

const pickFileType = (blob, fileName = '') => {
    const fromServer = (blob?.type || '').split(';')[0].trim().toLowerCase();
    if (Object.values(VIEWABLE_TYPES).includes(fromServer)) return fromServer;
    const extension = String(fileName).split('.').pop().toLowerCase();
    return VIEWABLE_TYPES[extension] || null;
};

const ReportAnalytics = ({ report, onBack, onDelete }) => {
    const auth = useAuth();
    const { user, patientData } = auth;
    // Latest sign-in details, read when a request goes out (a background refresh shouldn't reload this screen)
    const authRef = useRef(auth);
    useEffect(() => {
        authRef.current = auth;
    });
    const idToken = user?.idToken;
    const hasPatient = !!patientData;

    const [results, setResults] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [confirmingDelete, setConfirmingDelete] = useState(false);
    const [deleteError, setDeleteError] = useState(null);
    const [fileAction, setFileAction] = useState(null);
    const [fileError, setFileError] = useState(null);

    const reportId = report?.report_id || report?.upload_id;
    const uploadId = report?.upload_id;

    const fetchResults = useCallback(async (isSilent = false) => {
        if (!reportId) return;
        if (!isSilent) setIsLoading(true);
        try {
            const { user: currentUser, patientData: currentPatient } = authRef.current;
            const identity = resolvePatientIdentity(currentPatient, currentUser, report);
            const data = await fetchFromWebhook('patient/report/results', {
                method: 'GET',
                extras: { report_id: reportId },
                identity: { ...identity, idToken: currentUser?.idToken }
            });
            let markers = null;
            if (Array.isArray(data)) markers = data;
            else if (data && typeof data === 'object') {
                markers = data.results || data.data || data.items || data.markers || null;
                if (!Array.isArray(markers)) markers = null;
            }
            if (markers?.length > 0) { setResults(markers); setError(null); }
            else if (data?.status === 'processing') setResults({ status: 'processing' });
            else if (!isSilent) setError('No Results Found for This Report Yet.');
        } catch (err) {
            console.error('Report results fetch failed:', err);
            if (!isSilent) setError("We Couldn't Load This Report's Results. Please Try Again.");
        } finally {
            if (!isSilent) setIsLoading(false);
        }
        // hasPatient: load again once the patient record arrives
    }, [reportId, report, idToken, hasPatient]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        fetchResults();
    }, [fetchResults]);

    const isProcessing = results?.status === 'processing';

    // While the report is still being read, check again every 15 seconds (quietly)
    useEffect(() => {
        if (!isProcessing) return undefined;
        const interval = setInterval(() => fetchResults(true), 15000);
        return () => clearInterval(interval);
    }, [isProcessing, fetchResults]);

    const confirmDelete = async () => {
        if (isDeleting) return;
        setIsDeleting(true);
        setDeleteError(null);
        try {
            await onDelete?.(reportId);
        } catch (err) {
            console.error('Report delete failed:', err);
            setDeleteError("We Couldn't Delete This Report. Please Try Again.");
            setIsDeleting(false);
        }
    };

    const openOriginalFile = async (type) => {
        if (!uploadId || fileAction) return;
        setFileError(null);

        // Open the tab now, while still inside the tap, so phones don't block it as a pop-up
        const viewer = type === 'view' ? window.open('', '_blank') : null;
        if (viewer) viewer.opener = null;
        setFileAction(type);

        try {
            const blob = await fetchPatientFile('files', authRef.current, { upload_id: uploadId, type });
            const fileType = pickFileType(blob, report?.file_name);
            const canShow = type === 'view' && fileType;
            const url = URL.createObjectURL(new Blob([blob], { type: canShow ? fileType : 'application/octet-stream' }));

            if (viewer && canShow) {
                viewer.location.href = url;
            } else {
                viewer?.close();
                const link = document.createElement('a');
                link.href = url;
                link.download = report?.file_name || 'Lab_Report';
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
            }
            setTimeout(() => URL.revokeObjectURL(url), 60 * 1000);
        } catch (err) {
            console.error('Failed to open the original report file:', err);
            viewer?.close();
            if (!/session expired/i.test(err?.message || '')) {
                setFileError("We Couldn't Open This File. Please Try Again.");
            }
        } finally {
            setFileAction(null);
        }
    };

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
        : markers.length > 0 ? { label: 'Analysis Ready', color: '#16a34a' }
        : { label: 'Not Available Yet', color: '#6b7280' };

    const handleRetry = () => {
        setError(null);
        fetchResults();
    };

    const smallButton = {
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
        minHeight: '36px', borderRadius: '50px', padding: '8px 16px',
        fontWeight: 700, fontSize: '12px', cursor: 'pointer',
    };

    return (
        <div>
            {/* Hero */}
            <HeroBanner
                title={report?.title || 'Lab Report'}
                label="YOUR RESULTS"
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
                {!confirmingDelete && (
                    <button
                        type="button"
                        onClick={() => { setConfirmingDelete(true); setDeleteError(null); }}
                        style={{
                            ...smallButton,
                            background: 'rgba(239,68,68,0.07)',
                            border: '1px solid rgba(239,68,68,0.15)',
                            color: '#dc2626', fontWeight: 600,
                        }}
                    >
                        <Trash2 size={13} />
                        Delete
                    </button>
                )}
            </div>

            {/* Delete confirmation, inside the page (no browser pop-up) */}
            {confirmingDelete && (
                <div role="alertdialog" aria-labelledby="delete-report-title" className="animate-slide-up" style={{
                    background: '#fff', border: '1px solid rgba(239,68,68,0.22)', borderRadius: '18px',
                    padding: '16px', marginBottom: '20px', boxShadow: 'var(--shadow-card)',
                }}>
                    <div id="delete-report-title" style={{ fontWeight: 700, color: '#991b1b', fontSize: '14px', marginBottom: '4px' }}>
                        Delete This Report?
                    </div>
                    <div style={{ fontSize: '12.5px', color: 'var(--color-secondary)', marginBottom: '14px' }}>
                        The File and Its Results Will Be Removed. This Cannot Be Undone.
                    </div>
                    {deleteError && (
                        <div style={{ fontSize: '12.5px', color: '#b91c1c', marginBottom: '12px', fontWeight: 600 }}>{deleteError}</div>
                    )}
                    <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                        <button
                            type="button"
                            onClick={() => { setConfirmingDelete(false); setDeleteError(null); }}
                            disabled={isDeleting}
                            style={{ ...smallButton, background: '#fff', border: '1.5px solid rgba(63,100,55,0.30)', color: 'var(--color-primary)', opacity: isDeleting ? 0.5 : 1 }}
                        >
                            Keep Report
                        </button>
                        <button
                            type="button"
                            onClick={confirmDelete}
                            disabled={isDeleting}
                            style={{ ...smallButton, background: '#dc2626', border: 'none', color: '#fff', opacity: isDeleting ? 0.6 : 1, cursor: isDeleting ? 'not-allowed' : 'pointer' }}
                        >
                            <Trash2 size={13} />
                            {isDeleting ? 'Deleting…' : 'Delete'}
                        </button>
                    </div>
                </div>
            )}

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
                    <div style={{ fontWeight: 600, color: 'var(--color-primary-dark)', marginBottom: '4px' }}>Analysing Your Report…</div>
                    <div style={{ fontSize: '13px', color: 'var(--color-secondary)' }}>This Usually Takes 1–2 Minutes</div>
                </div>
            ) : error ? (
                <div style={{ background: '#fff', border: '1px solid var(--color-border)', borderRadius: '20px', padding: '32px 24px', textAlign: 'center', boxShadow: 'var(--shadow-card)' }}>
                    <AlertCircle size={24} color="#d97706" style={{ marginBottom: '10px' }} />
                    <div style={{ fontSize: '13px', color: 'var(--color-secondary)' }}>{error}</div>
                    <button
                        type="button"
                        onClick={handleRetry}
                        className="btn-primary"
                        style={{ width: 'auto', margin: '16px auto 0', padding: '10px 22px', fontSize: '0.9rem' }}
                    >
                        <RefreshCw size={15} /> Try Again
                    </button>
                </div>
            ) : markers.length > 0 ? (
                markers.map((m, idx) => {
                    const label =
                        m.name || m.marker || m.label || m.test_name ||
                        m.parameter || m.biomarker || m.marker_name ||
                        m.test || m.analyte || m.parameter_name || '—';

                    const value = m.value ?? m.result ?? m.result_value ?? m.observed ?? '';
                    const unit = m.unit ?? m.units ?? m.unit_of_measure ?? '';
                    const status = m.status ?? m.flag ?? m.interpretation ?? '';

                    return (
                        <MarkerCard
                            key={idx}
                            label={label}
                            value={value}
                            unit={unit}
                            range={readRange(m)}
                            status={status}
                        />
                    );
                })
            ) : (
                <div style={{ background: '#fff', border: '1px solid var(--color-border)', borderRadius: '20px', padding: '32px', textAlign: 'center', color: 'var(--color-secondary)', fontSize: '14px', boxShadow: 'var(--shadow-card)' }}>
                    No Markers Available Yet.
                </div>
            )}

            {/* Original document (fetched privately; there is no public link to the file) */}
            {uploadId && (
                <div style={{ marginTop: '24px' }}>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--color-secondary)', letterSpacing: '0.12em', marginBottom: '10px', textTransform: 'uppercase' }}>
                        Original Document
                    </div>
                    <div style={{ background: '#fff', border: '1px solid var(--color-border)', borderRadius: '18px', padding: '14px 16px', boxShadow: 'var(--shadow-card)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
                            <div style={{ width: '40px', height: '40px', background: 'rgba(217,119,6,0.10)', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                <FileText size={20} color="#d97706" />
                            </div>
                            <div style={{ minWidth: 0 }}>
                                <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--color-primary-dark)' }}>Your Uploaded File</div>
                                <div style={{ fontSize: '11px', color: 'var(--color-secondary)' }}>View or Save the Report You Sent</div>
                            </div>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                            <button
                                type="button"
                                onClick={() => openOriginalFile('view')}
                                disabled={!!fileAction}
                                className="btn-primary"
                                style={{ padding: '10px 12px', fontSize: '13px', minHeight: '40px' }}
                            >
                                {fileAction === 'view' ? <RefreshCw size={14} className="animate-spin" /> : <Eye size={14} />}
                                {fileAction === 'view' ? 'Opening…' : 'View'}
                            </button>
                            <button
                                type="button"
                                onClick={() => openOriginalFile('download')}
                                disabled={!!fileAction}
                                style={{ ...smallButton, fontSize: '13px', minHeight: '40px', background: '#fff', border: '1.5px solid rgba(63,100,55,0.30)', color: 'var(--color-primary)', opacity: fileAction ? 0.5 : 1, cursor: fileAction ? 'not-allowed' : 'pointer' }}
                            >
                                {fileAction === 'download' ? <RefreshCw size={14} className="animate-spin" /> : <Download size={14} />}
                                {fileAction === 'download' ? 'Saving…' : 'Download'}
                            </button>
                        </div>
                        {fileError && (
                            <div role="alert" style={{ marginTop: '10px', fontSize: '12.5px', color: '#b91c1c', fontWeight: 600 }}>{fileError}</div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default ReportAnalytics;
