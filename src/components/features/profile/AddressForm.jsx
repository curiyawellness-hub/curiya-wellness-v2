import React, { useState, useRef } from 'react';
import Card from '../../ui/Card';
import Button from '../../ui/Button';
import { MapPin, Phone, User, Save, Loader2, Map as MapIcon, Hash } from 'lucide-react';
import { useAuth } from '../../../services/AuthContext';
import {
    buildPatientScopedBody,
    buildPatientScopedUrl,
    getInternalAuthHeaders,
    isTokenExpired,
    isTokenRejected,
    notifySessionExpired,
    resolvePatientIdentity
} from '../../../services/patientApi';

// "+91 98765 43210", "098765 43210" and "9876543210" all become "9876543210"
const normalisePhone = (value) => {
    let digits = String(value || '').replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
    else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
    return digits;
};

// Checks the form before it is sent; returns a message for the first problem, or null
const findProblem = (data) => {
    if (!data.fullName || !data.phone || !data.address || !data.state || !data.pincode) {
        return 'Please Fill In All Fields Before Saving.';
    }
    if (data.fullName.replace(/[^\p{L}]/gu, '').length < 2) return 'Please Enter the Full Name of the Person Receiving the Parcel.';
    if (!/^[6-9]\d{9}$/.test(normalisePhone(data.phone))) return 'Please Enter a Valid 10-Digit Mobile Number.';
    if (data.address.length < 10) return 'Please Enter Your Full Address (House, Street, Area, City).';
    if (!/^[1-9]\d{5}$/.test(data.pincode.replace(/\s/g, ''))) return 'Please Enter a Valid 6-Digit Pincode.';
    return null;
};

// Soft green fill and a visible border so fields stand out on the white card
const fieldStyle = {
    width: '100%',
    height: '54px',
    borderRadius: '16px',
    border: '1px solid rgba(26,61,24, 0.14)',
    background: 'rgba(63, 100, 55, 0.05)',
    fontSize: '1rem',
    outline: 'none',
    transition: 'all 0.2s ease',
    color: 'var(--color-primary-dark)'
};

const fieldIconStyle = {
    position: 'absolute',
    left: '14px',
    top: '50%',
    transform: 'translateY(-50%)',
    color: 'var(--color-primary)',
    display: 'flex',
    alignItems: 'center',
    opacity: 0.75,
    zIndex: 1,
    pointerEvents: 'none'
};

const InputField = ({ label, icon: Icon, ...props }) => (
    <div style={{ marginBottom: '20px' }}>
        <label style={{
            display: 'block',
            fontSize: '0.8rem',
            color: 'var(--color-primary-dark)',
            marginBottom: '6px',
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: '0.03em',
            opacity: 0.8
        }}>
            {label}
        </label>
        <div style={{ position: 'relative' }}>
            {Icon && (
                <div style={fieldIconStyle}>
                    <Icon size={18} />
                </div>
            )}
            <input
                style={{ ...fieldStyle, padding: Icon ? '14px 14px 14px 44px' : '14px' }}
                className="profile-field"
                {...props}
            />
        </div>
    </div>
);

const AddressForm = ({ onSave, onCancel = null, initialData = {} }) => {
    const { user, patientData, patientId, refreshData } = useAuth();
    const [isSubmitting, setIsSubmitting] = useState(false);
    // Blocks a second tap in the moment before the button turns grey
    const submittingRef = useRef(false);
    const [submitError, setSubmitError] = useState(null);
    const [showSuccess, setShowSuccess] = useState(false);

    const [formData, setFormData] = useState({
        fullName: initialData.fullName || '',
        phone: initialData.phone || '',
        address: initialData.address || '',
        state: initialData.state || '',
        pincode: initialData.pincode || ''
    });

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (submittingRef.current) return;

        const cleaned = {
            fullName: formData.fullName.trim().replace(/\s+/g, ' '),
            phone: formData.phone.trim(),
            address: formData.address.trim().replace(/\s+/g, ' '),
            state: formData.state,
            pincode: formData.pincode.replace(/\s/g, ''),
        };
        const problem = findProblem(cleaned);
        if (problem) {
            setSubmitError(problem);
            return;
        }
        cleaned.phone = normalisePhone(cleaned.phone);

        submittingRef.current = true;
        setIsSubmitting(true);
        setSubmitError(null);

        try {
            if (isTokenExpired(user?.idToken)) {
                notifySessionExpired();
                return;
            }

            const identity = resolvePatientIdentity(patientData, user, { patient_id: patientId });
            const body = buildPatientScopedBody(identity, {
                idToken: user?.idToken, // For verification
                delivery_name: cleaned.fullName,
                delivery_phone: cleaned.phone,
                delivery_address: cleaned.address,
                delivery_state: cleaned.state,
                delivery_pincode: cleaned.pincode,
                delivery_updated: true
            });
            const response = await fetch(buildPatientScopedUrl('update-delivery', identity), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...getInternalAuthHeaders()
                },
                body: JSON.stringify(body)
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                if (isTokenRejected(response.status, errorData)) {
                    notifySessionExpired();
                    return;
                }
                console.error('Delivery update failed:', response.status, errorData);
                throw new Error('save_failed');
            }

            await response.json().catch(() => ({}));

            // Give the backend more time to persist the changes in Notion before re-fetching
            await new Promise(resolve => setTimeout(resolve, 2000));

            // Trigger global refresh to pull updated data from backend
            if (refreshData && user?.idToken) {
                await refreshData(true);
            }

            setFormData(cleaned);
            setShowSuccess(true);
            setTimeout(() => {
                setShowSuccess(false);
                onSave(cleaned);
            }, 1000);
        } catch (error) {
            console.error('Submission error:', error);
            // Technical details stay in the console; the patient sees a plain message
            setSubmitError(error instanceof TypeError
                ? "We Couldn't Connect. Please Check Your Internet and Try Again."
                : "We Couldn't Save Your Details. Please Try Again.");
        } finally {
            submittingRef.current = false;
            setIsSubmitting(false);
        }
    };

    return (
        <Card title="Delivery Details" className="glass-card" style={{ padding: '24px' }}>
            <style>{`.profile-field:focus { border-color: #4a7a40 !important; background-color: #ffffff !important; box-shadow: 0 0 0 3px rgba(74,122,64, 0.15); }`}</style>
            <form onSubmit={handleSubmit}>
                <InputField
                    label="Full Name"
                    name="fullName"
                    icon={User}
                    value={formData.fullName}
                    onChange={handleChange}
                    placeholder="e.g. Riya Sharma"
                    autoComplete="name"
                    required
                />
                <InputField
                    label="Phone Number"
                    name="phone"
                    type="tel"
                    icon={Phone}
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="+91 98765 43210"
                    inputMode="tel"
                    autoComplete="tel"
                    maxLength={16}
                    required
                />
                <InputField
                    label="Full Address"
                    name="address"
                    icon={MapPin}
                    value={formData.address}
                    onChange={handleChange}
                    placeholder="Flat No, Building, Street, Area, City"
                    autoComplete="street-address"
                    required
                />

                {/* Side by side when there's room; stacked on narrow phones so long state names fit */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0 16px' }}>
                    <div style={{ marginBottom: '20px' }}>
                        <label style={{
                            display: 'block',
                            fontSize: '0.8rem',
                            color: 'var(--color-primary-dark)',
                            marginBottom: '6px',
                            fontWeight: 600,
                            textTransform: 'uppercase',
                            letterSpacing: '0.03em',
                            opacity: 0.8
                        }}>
                            State
                        </label>
                        <div style={{ position: 'relative' }}>
                        <div style={fieldIconStyle}>
                            <MapIcon size={18} />
                        </div>
                        <select
                            name="state"
                            className="profile-field"
                            value={formData.state}
                            onChange={handleChange}
                            style={{
                                ...fieldStyle,
                                padding: '14px 36px 14px 44px',
                                appearance: 'none',
                                backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='%233f6437' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'%3E%3C/path%3E%3C/svg%3E")`,
                                backgroundRepeat: 'no-repeat',
                                backgroundPosition: 'right 12px center',
                                backgroundSize: '18px'
                            }}
                            required
                        >
                            <option value="">Select</option>
                            <option value="Andaman and Nicobar Islands">Andaman and Nicobar Islands</option>
                            <option value="Andhra Pradesh">Andhra Pradesh</option>
                            <option value="Arunachal Pradesh">Arunachal Pradesh</option>
                            <option value="Assam">Assam</option>
                            <option value="Bihar">Bihar</option>
                            <option value="Chandigarh">Chandigarh</option>
                            <option value="Chhattisgarh">Chhattisgarh</option>
                            <option value="Dadra and Nagar Haveli and Daman and Diu">Dadra and Nagar Haveli and Daman and Diu</option>
                            <option value="Delhi">Delhi</option>
                            <option value="Goa">Goa</option>
                            <option value="Gujarat">Gujarat</option>
                            <option value="Haryana">Haryana</option>
                            <option value="Himachal Pradesh">Himachal Pradesh</option>
                            <option value="Jammu and Kashmir">Jammu and Kashmir</option>
                            <option value="Jharkhand">Jharkhand</option>
                            <option value="Karnataka">Karnataka</option>
                            <option value="Kerala">Kerala</option>
                            <option value="Ladakh">Ladakh</option>
                            <option value="Lakshadweep">Lakshadweep</option>
                            <option value="Madhya Pradesh">Madhya Pradesh</option>
                            <option value="Maharashtra">Maharashtra</option>
                            <option value="Manipur">Manipur</option>
                            <option value="Meghalaya">Meghalaya</option>
                            <option value="Mizoram">Mizoram</option>
                            <option value="Nagaland">Nagaland</option>
                            <option value="Odisha">Odisha</option>
                            <option value="Puducherry">Puducherry</option>
                            <option value="Punjab">Punjab</option>
                            <option value="Rajasthan">Rajasthan</option>
                            <option value="Sikkim">Sikkim</option>
                            <option value="Tamil Nadu">Tamil Nadu</option>
                            <option value="Telangana">Telangana</option>
                            <option value="Tripura">Tripura</option>
                            <option value="Uttar Pradesh">Uttar Pradesh</option>
                            <option value="Uttarakhand">Uttarakhand</option>
                            <option value="West Bengal">West Bengal</option>
                        </select>
                        </div>
                    </div>

                    <InputField
                        label="Pincode"
                        name="pincode"
                        icon={Hash}
                        inputMode="numeric"
                        autoComplete="postal-code"
                        maxLength={6}
                        value={formData.pincode}
                        onChange={handleChange}
                        placeholder="6 Digits"
                        required
                    />
                </div>

                {submitError && (
                    <div role="alert" style={{
                        color: '#991B1B',
                        fontSize: '0.875rem',
                        marginBottom: '20px',
                        background: 'rgba(239, 68, 68, 0.1)',
                        padding: '14px',
                        borderRadius: '12px',
                        border: '1px solid rgba(239, 68, 68, 0.2)',
                        textAlign: 'center'
                    }}>
                        {submitError}
                    </div>
                )}

                {showSuccess && (
                    <div role="status" style={{
                        color: '#3f6437',
                        fontSize: '0.875rem',
                        marginBottom: '20px',
                        background: 'rgba(16, 185, 129, 0.1)',
                        padding: '14px',
                        borderRadius: '12px',
                        border: '1px solid rgba(16, 185, 129, 0.2)',
                        textAlign: 'center',
                        animation: 'fadeIn 0.3s ease'
                    }}>
                        Details Updated Successfully!
                    </div>
                )}

                <Button
                    type="submit"
                    variant="primary"
                    disabled={isSubmitting}
                    style={{
                        width: '100%',
                        marginTop: '12px',
                        padding: '16px',
                        fontSize: '15px',
                        fontWeight: 700,
                        borderRadius: '24px',
                        boxShadow: '0 8px 25px rgba(26,61,24, 0.25)'
                    }}
                >
                    {isSubmitting ? (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px' }}>
                            <Loader2 size={24} className="animate-spin" />
                            <span>Saving…</span>
                        </div>
                    ) : (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px' }}>
                            <Save size={22} />
                            <span>Save Delivery Details</span>
                        </div>
                    )}
                </Button>
                {onCancel && (
                    <Button
                        variant="secondary"
                        onClick={onCancel}
                        disabled={isSubmitting}
                        style={{ width: '100%', marginTop: '12px', padding: '14px', borderRadius: '24px' }}
                    >
                        Cancel
                    </Button>
                )}
            </form>

        </Card>
    );
};

export default AddressForm;
