import React, { useState, useRef } from 'react';
import Card from '../../ui/Card';
import { Upload, CheckCircle, AlertCircle } from 'lucide-react';
import Button from '../../ui/Button';
import { useAuth } from '../../../services/AuthContext';
import { buildPatientScopedUrl, resolvePatientIdentity, notifySessionExpired } from '../../../services/patientApi';

// Matches the server's upload limit
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

const ReportUpload = ({ onBack, onSuccess }) => {
    const { user, patientData, getValidToken } = useAuth();
    const [file, setFile] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [progress, setProgress] = useState(0);
    const [complete, setComplete] = useState(false);
    const [error, setError] = useState(null);
    const fileInputRef = useRef(null);
    // Blocks a second tap in the moment before the button turns grey
    const uploadingRef = useRef(false);

    const openFilePicker = () => {
        if (!uploadingRef.current) fileInputRef.current?.click();
    };

    const handleFileChange = (event) => {
        const selected = event.target.files[0];
        // Clear the input so picking the same file again still triggers onChange
        event.target.value = '';
        if (!selected) return;

        if (!(selected.type === 'application/pdf' || selected.type.startsWith('image/'))) {
            setFile(null);
            setError('Please Choose a PDF or a Photo (JPG, PNG).');
            return;
        }
        if (selected.size > MAX_UPLOAD_BYTES) {
            setFile(null);
            setError('This File Is Too Large (Max 10 MB). Try a Smaller Photo or PDF.');
            return;
        }

        setFile(selected);
        setError(null);
    };

    const handleUpload = async () => {
        if (!file || !user?.idToken || uploadingRef.current) return;

        uploadingRef.current = true;
        setUploading(true);
        setError(null);
        setProgress(0);

        try {
            const validToken = await getValidToken();
            const identity = resolvePatientIdentity(patientData, user);
            const requestUrl = buildPatientScopedUrl('patient/report/upload', identity);

            const formData = new FormData();
            formData.append('file', file);
            formData.append('uploaded_by', 'patient');
            formData.append('source', 'webapp');
            if (identity.patientId) {
                formData.append('patient_id', identity.patientId);
            }
            if (identity.email) {
                formData.append('email', identity.email);
            }

            const xhr = new XMLHttpRequest();

            xhr.upload.onprogress = (event) => {
                if (event.lengthComputable) {
                    const percentComplete = (event.loaded / event.total) * 100;
                    setProgress(Math.round(percentComplete));
                }
            };

            xhr.onload = () => {
                if (xhr.status === 200 || xhr.status === 201) {
                    setComplete(true);
                    setUploading(false);
                    uploadingRef.current = false;

                    const newReport = {
                        id: Date.now().toString(),
                        title: file.name.replace(/\.[^/.]+$/, ''),
                        date: new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
                        report_date: new Date().toISOString().split('T')[0],
                        status: 'Processing',
                        type: file.type === 'application/pdf' ? 'document' : 'scan',
                        documentType: 'Uploaded'
                    };

                    setTimeout(() => onSuccess(newReport), 1500);
                    return;
                }

                setUploading(false);
                uploadingRef.current = false;
                if (xhr.status === 401 || xhr.status === 403) {
                    // Signs the patient out with the usual "session expired" message
                    notifySessionExpired();
                } else if (xhr.status === 413) {
                    setError('This File Is Too Large (Max 10 MB). Try a Smaller Photo or PDF.');
                } else {
                    console.error('Upload failed with status', xhr.status, xhr.responseText);
                    setError("We Couldn't Upload Your Report. Please Try Again.");
                }
            };

            xhr.onerror = () => {
                setUploading(false);
                uploadingRef.current = false;
                setError('Connection Error. Please Check Your Internet.');
                console.error('Upload network error');
            };

            xhr.open('POST', requestUrl);
            xhr.setRequestHeader('Authorization', `Bearer ${validToken}`);
            xhr.send(formData);
        } catch (uploadError) {
            setUploading(false);
            uploadingRef.current = false;
            setError("We Couldn't Upload Your Report. Please Try Again.");
            console.error('Upload preparation error:', uploadError);
        }
    };

    return (
        <Card title="Upload Lab Report">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                {!complete ? (
                    <>
                        <div
                            role="button"
                            tabIndex={0}
                            aria-label={file ? `Chosen File: ${file.name}. Tap to Choose a Different File` : 'Choose a File to Upload'}
                            style={{
                                border: error ? '2px dashed #EF4444' : '2px dashed rgba(63, 100, 55, 0.28)',
                                borderRadius: '16px',
                                padding: '40px 20px',
                                textAlign: 'center',
                                background: error ? '#FEF2F2' : 'rgba(63, 100, 55, 0.05)',
                                cursor: uploading ? 'not-allowed' : 'pointer',
                                position: 'relative',
                                transition: 'all 0.2s'
                            }}
                            onClick={openFilePicker}
                            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openFilePicker(); } }}
                        >
                            <input
                                ref={fileInputRef}
                                id="file-upload"
                                type="file"
                                hidden
                                accept=".pdf,image/*"
                                onChange={handleFileChange}
                                disabled={uploading}
                            />
                            <div className="glass-bubble" style={{ width: '56px', height: '56px', margin: '0 auto 16px', background: 'white' }}>
                                <Upload size={24} color="#3f6437" />
                            </div>
                            {file ? (
                                <div>
                                    <p style={{ fontWeight: 600, color: 'var(--color-primary-dark)', overflowWrap: 'anywhere' }}>{file.name}</p>
                                    <p style={{ fontSize: '0.85rem', color: 'var(--color-secondary)' }}>
                                        {(file.size / 1024 / 1024).toFixed(2)} MB
                                    </p>
                                </div>
                            ) : (
                                <div>
                                    <p style={{ fontWeight: 600, color: 'var(--color-primary-dark)', marginBottom: '4px' }}>
                                        Tap to Choose a File
                                    </p>
                                    <p style={{ fontSize: '0.85rem', color: 'var(--color-secondary)' }}>
                                        PDF or Image · Max 10 MB
                                    </p>
                                </div>
                            )}
                        </div>

                        {error && (
                            <div role="alert" style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#dc2626', fontSize: '0.9rem', padding: '0 4px' }}>
                                <AlertCircle size={16} />
                                {error}
                            </div>
                        )}

                        {uploading && (
                            <div style={{ marginTop: '8px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', fontSize: '0.85rem', color: 'var(--color-secondary)' }}>
                                    <span>Uploading Your File Securely…</span>
                                    <span>{Math.round(progress)}%</span>
                                </div>
                                <div style={{ height: '6px', background: '#E5E7EB', borderRadius: '3px', overflow: 'hidden' }}>
                                    <div style={{ width: `${progress}%`, height: '100%', background: '#3f6437', transition: 'width 0.1s linear' }} />
                                </div>
                            </div>
                        )}

                        <div style={{ display: 'flex', gap: '12px' }}>
                            <Button
                                variant="secondary"
                                style={{ flex: 1 }}
                                onClick={onBack}
                                disabled={uploading}
                            >
                                Cancel
                            </Button>
                            <Button
                                variant="primary"
                                style={{ flex: 2 }}
                                onClick={handleUpload}
                                disabled={!file || uploading}
                            >
                                {uploading ? 'Uploading…' : 'Upload'}
                            </Button>
                        </div>
                    </>
                ) : (
                    <div style={{ textAlign: 'center', padding: '20px 0' }}>
                        <div style={{ color: '#16a34a', marginBottom: '16px' }}>
                            <CheckCircle size={48} style={{ margin: '0 auto' }} />
                        </div>
                        <h2 style={{ fontSize: '1.25rem', color: 'var(--color-primary-dark)', marginBottom: '8px' }}>
                            Upload Successful
                        </h2>
                        <p style={{ color: 'var(--color-secondary)', fontSize: '0.9rem' }}>
                            Your Report Has Been Securely Sent for Processing.
                        </p>
                    </div>
                )}
            </div>
        </Card>
    );
};

export default ReportUpload;
