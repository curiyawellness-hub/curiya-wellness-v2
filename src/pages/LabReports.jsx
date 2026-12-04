import React, { useState, useEffect, useMemo, useRef } from 'react';
import ReportList from '../components/features/reports/ReportList';
import ReportAnalytics from '../components/features/reports/ReportAnalytics';
import ReportUpload from '../components/features/reports/ReportUpload';
import HeroBanner from '../components/ui/HeroBanner';
import { useAuth } from '../services/AuthContext';
import {
    fetchFromPatientWebhook,
    resolvePatientIdentity
} from '../services/patientApi';
import { useBackButton } from '../services/backButton';

const REPORT_DATE_FORMATTER = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
});

// Short words (CT, MRI, Rx…) only count as whole words, so "doctor" isn't read as a CT scan
const classifyFileType = (report = {}) => {
    const rawName = String(report.file_name || report.title || '').toLowerCase();
    const words = rawName.split(/[^a-z0-9]+/).filter(Boolean);
    const hasWord = (list) => words.some((word) => list.includes(word));

    if (/prescription|medicine/.test(rawName) || hasWord(['rx'])) return 'Prescription';
    if (/ultrasound|x[-\s_]?ray|scan/.test(rawName) || hasWord(['ct', 'mri', 'usg', 'echo', 'ecg'])) return 'Scan';
    if (/blood|lipid|thyroid|report|test|lab/.test(rawName) || hasWord(['cbc', 'lft', 'kft', 'pdf'])) return 'Lab Report';
    return 'Report';
};

const formatUploadedDate = (uploadedAt) => {
    if (!uploadedAt) return '--';

    const date = new Date(uploadedAt);
    if (Number.isNaN(date.getTime())) return '--';

    return REPORT_DATE_FORMATTER.format(date);
};

// The date is already shown under the title, so the title is just the kind of file
const buildDisplayTitle = (report, duplicateIndex) => {
    const fileType = classifyFileType(report);
    const suffix = duplicateIndex > 1 ? ` (${duplicateIndex})` : '';
    return `${fileType}${suffix}`;
};

const LabReports = ({ onBack }) => {
    const auth = useAuth();
    const { user, patientData, patientLoading, loading: authLoading, refreshData } = auth;
    // The latest sign-in details, read when a request goes out. Kept out of the effect's
    // dependencies so a background refresh of the patient record doesn't reload the list.
    const authRef = useRef(auth);
    useEffect(() => {
        authRef.current = auth;
    });
    const hasPatient = !!patientData;
    const idToken = user?.idToken;

    const identity = useMemo(() => resolvePatientIdentity(patientData, user), [patientData, user]);
    // After the first load, coming back to the list refreshes quietly instead of blanking it
    const hasLoadedRef = useRef(false);

    const [view, setView] = useState('list');
    const [selectedReport, setSelectedReport] = useState(null);
    const [reports, setReports] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [fetchError, setFetchError] = useState(null);
    // Bumped by "Try again" so the effect below re-runs even if nothing else changed
    const [retryKey, setRetryKey] = useState(0);

    // The phone's Back button closes a report or the upload screen first
    useBackButton(view !== 'list', () => {
        setSelectedReport(null);
        setView('list');
    });

    useEffect(() => {
        if (view !== 'list') return undefined;
        if (!hasPatient) {
            // Still signing in / loading the patient → keep the shimmer
            if (authLoading || patientLoading) return undefined;
            // Loading finished without a patient record → don't spin forever
            setIsLoading(false);
            setFetchError("We Couldn't Load Your Reports. Please Try Again.");
            return undefined;
        }

        if (!identity.patientId && !identity.email) {
            setIsLoading(false);
            console.error('Reports: patient record has no patient_id or email');
            setFetchError("We Couldn't Load Your Reports. Please Try Again.");
            return undefined;
        }

        let cancelled = false;

        const fetchReports = async (isSilent = false) => {
            if (!isSilent) setIsLoading(true);
            setFetchError(null);

            try {
                const data = await fetchFromPatientWebhook('patient-reports', authRef.current);
                if (cancelled) return;

                let raw = [];
                if (Array.isArray(data)) raw = data;
                else if (Array.isArray(data?.data)) raw = data.data;
                else if (Array.isArray(data?.reports)) raw = data.reports;
                else if (Array.isArray(data?.items)) raw = data.items;
                else if (Array.isArray(data?.results)) raw = data.results;
                else if (data && typeof data === 'object' && (data.report_id || data.upload_id || data.file_name)) raw = [data];

                const sortedRaw = raw
                    .filter((report) => report && (report.report_id || report.upload_id || report.file_name))
                    .sort((a, b) => {
                        const dateA = a?.uploaded_at ? new Date(a.uploaded_at) : 0;
                        const dateB = b?.uploaded_at ? new Date(b.uploaded_at) : 0;
                        return dateB - dateA;
                    });

                const duplicateCounter = new Map();

                const normalised = sortedRaw.map((report) => {
                    const fileType = classifyFileType(report);
                    const uploadedDate = formatUploadedDate(report.uploaded_at);
                    const duplicateKey = `${fileType}|${uploadedDate}`;
                    const duplicateIndex = (duplicateCounter.get(duplicateKey) || 0) + 1;
                    duplicateCounter.set(duplicateKey, duplicateIndex);

                    return {
                        upload_id: report.upload_id || report.report_id,
                        report_id: report.report_id || report.id || report.upload_id,
                        title: buildDisplayTitle(report, duplicateIndex),
                        date: uploadedDate,
                        uploaded_at: report.uploaded_at,
                        status: report.processed ? 'Ready' : 'Processing',
                        processed: report.processed,
                        file_name: report.file_name,
                        display_type: fileType
                    };
                });

                if (!cancelled) {
                    setReports(normalised);
                    hasLoadedRef.current = true;
                }
            } catch (error) {
                if (!cancelled) {
                    // Technical details stay in the console; patients get a friendly message
                    console.error('Report fetch failed:', error);
                    setFetchError("We Couldn't Load Your Reports. Please Try Again.");
                }
            } finally {
                if (!cancelled) {
                    setIsLoading(false);
                }
            }
        };

        fetchReports(hasLoadedRef.current);

        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                fetchReports(true);
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);
        return () => {
            cancelled = true;
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, [authLoading, hasPatient, identity.email, identity.patientId, idToken, patientLoading, retryKey, view]);

    const handleRetry = async () => {
        setFetchError(null);
        setIsLoading(true);
        hasLoadedRef.current = false;
        try {
            // No patient record yet → reload it first; the effect then fetches the reports
            if (!patientData) await refreshData(false);
        } finally {
            setRetryKey((key) => key + 1);
        }
    };

    const handleSelectReport = (report) => {
        setSelectedReport(report);
        setView('detail');
    };

    const handleDeleteReport = async (reportId) => {
        if (!reportId) {
            throw new Error('Report ID Is Missing.');
        }

        await fetchFromPatientWebhook('patient/report/delete', authRef.current, {
            method: 'DELETE',
            extras: { report_id: reportId },
            bodyExtras: { report_id: reportId }
        });

        setReports((previousReports) => previousReports.filter((report) => report.report_id !== reportId));
        setSelectedReport(null);
        setView('list');
    };

    const renderHeroBanner = (reportCount = null, isLoadingCount = false) => (
        <HeroBanner
            title="Lab Reports"
            label="HEALTH TRACKING"
            onBack={onBack}
            backText="Back to Protocol"
            badge={isLoadingCount ? '--' : `${reportCount || 0} Report${reportCount === 1 ? '' : 's'}`}
        />
    );

    if (view === 'detail') {
        return (
            <div className="reports-container">
                <ReportAnalytics
                    report={selectedReport}
                    onBack={() => {
                        setSelectedReport(null);
                        setView('list');
                    }}
                    onDelete={handleDeleteReport}
                />
            </div>
        );
    }

    if (view === 'upload') {
        // No hero banner on this view, so leave a gap below the header
        return (
            <div className="reports-container" style={{ paddingTop: '16px' }}>
                <ReportUpload
                    onBack={() => setView('list')}
                    onSuccess={() => setView('list')}
                />
            </div>
        );
    }

    return (
        <div className="reports-container">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {renderHeroBanner(reports.length, isLoading)}
                <ReportList
                    reports={reports}
                    isLoading={isLoading}
                    fetchError={fetchError}
                    onRetry={handleRetry}
                    onSelect={handleSelectReport}
                    onUpload={() => setView('upload')}
                />
            </div>
        </div>
    );
};

export default LabReports;
