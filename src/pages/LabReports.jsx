import React, { useState, useEffect, useMemo } from 'react';
import ReportList from '../components/features/reports/ReportList';
import ReportAnalytics from '../components/features/reports/ReportAnalytics';
import ReportUpload from '../components/features/reports/ReportUpload';
import HeroBanner from '../components/ui/HeroBanner';
import { useAuth } from '../services/AuthContext';
import {
    fetchFromPatientWebhook,
    resolvePatientIdentity
} from '../services/patientApi';

const REPORT_DATE_FORMATTER = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
});

const classifyFileType = (report = {}) => {
    const rawName = String(report.file_name || report.title || '').toLowerCase();

    if (/(prescription|rx|medicine)/.test(rawName)) return 'Prescription';
    if (/(scan|xray|x-ray|mri|ct|ultrasound|usg|image)/.test(rawName)) return 'Scan';
    if (/(lab|blood|cbc|lipid|thyroid|report|test|pdf)/.test(rawName)) return 'Lab report';
    return 'Report';
};

const formatUploadedDate = (uploadedAt) => {
    if (!uploadedAt) return '--';

    const date = new Date(uploadedAt);
    if (Number.isNaN(date.getTime())) return '--';

    return REPORT_DATE_FORMATTER.format(date);
};

const buildDisplayTitle = (report, duplicateIndex) => {
    const fileType = classifyFileType(report);
    const uploadedDate = formatUploadedDate(report.uploaded_at);

    if (uploadedDate === '--') {
        return fileType;
    }

    const suffix = duplicateIndex > 1 ? ` (${duplicateIndex})` : '';
    return `${fileType} \u2014 ${uploadedDate}${suffix}`;
};

const LabReports = ({ onBack }) => {
    const auth = useAuth();
    const { user, patientData } = auth;

    const identity = useMemo(() => resolvePatientIdentity(patientData, user), [patientData, user]);

    const [view, setView] = useState('list');
    const [selectedReport, setSelectedReport] = useState(null);
    const [reports, setReports] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [fetchError, setFetchError] = useState(null);

    useEffect(() => {
        if (view !== 'list') return undefined;
        if (!patientData) return undefined;

        if (!identity.patientId && !identity.email) {
            setIsLoading(false);
            setFetchError('Could not identify the authenticated patient for reports.');
            return undefined;
        }

        let cancelled = false;

        const fetchReports = async (isSilent = false) => {
            if (!isSilent) setIsLoading(true);
            setFetchError(null);

            try {
                const data = await fetchFromPatientWebhook('patient-reports', auth);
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
                }
            } catch (error) {
                if (!cancelled) {
                    console.error('Report fetch failed:', error);
                    setFetchError(error.message || 'Failed to load reports.');
                }
            } finally {
                if (!cancelled) {
                    setIsLoading(false);
                }
            }
        };

        fetchReports();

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
    }, [auth, identity.email, identity.patientId, patientData, view]);

    const handleSelectReport = (report) => {
        setSelectedReport(report);
        setView('detail');
    };

    const handleDeleteReport = async (reportId) => {
        try {
            await fetchFromPatientWebhook('patient/report/delete', auth, {
                method: 'DELETE',
                bodyExtras: { report_id: reportId }
            });

            setReports((previousReports) => previousReports.filter((report) => report.report_id !== reportId));
            setView('list');
            setSelectedReport(null);
        } catch (error) {
            console.error('Delete error:', error);
            alert(error.message || 'An error occurred while deleting the report.');
        }
    };

    const renderHeroBanner = (reportCount = null, isLoadingCount = false) => (
        <HeroBanner
            title="Lab reports"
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
                    onBack={() => setView('list')}
                    onDelete={handleDeleteReport}
                />
            </div>
        );
    }

    if (view === 'upload') {
        return (
            <div className="reports-container">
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
                    onSelect={handleSelectReport}
                    onUpload={() => setView('upload')}
                    onBack={null}
                    showHeader={false}
                />
            </div>
        </div>
    );
};

export default LabReports;
