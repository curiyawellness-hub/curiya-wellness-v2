import React, { useState, useMemo } from 'react';
import AddressForm from '../components/features/profile/AddressForm';
import SavedAddress from '../components/features/profile/SavedAddress';
import HeroBanner from '../components/ui/HeroBanner';
import { BriefCard, SectionLabel } from '../components/ui/PageSections';
import { UserRound, Mail } from 'lucide-react';
import { useAuth } from '../services/AuthContext';

// "Asha Rao" → "AR"
const initialsOf = (name = '') => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('') || '?';

// Name and email from the Google sign-in (no Patient ID on purpose)
const AccountCard = ({ name, email }) => (
    <div style={{
        position: 'relative', overflow: 'hidden', borderRadius: '24px', padding: '16px 18px', marginBottom: '16px',
        background: 'var(--glass-bg)', border: 'var(--glass-border)', boxShadow: 'var(--glass-shadow)',
        backdropFilter: 'blur(var(--glass-blur)) saturate(var(--glass-saturate))',
        WebkitBackdropFilter: 'blur(var(--glass-blur)) saturate(var(--glass-saturate))',
        display: 'flex', alignItems: 'center', gap: '14px'
    }}>
        <div style={{
            width: '48px', height: '48px', borderRadius: '50%', flexShrink: 0,
            background: 'linear-gradient(135deg, var(--color-btn-top), var(--color-btn-bottom))', color: '#ffffff',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '17px',
            // White gap, then a soft turmeric ring
            boxShadow: '0 0 0 3px #ffffff, 0 0 0 5px rgba(217,119,6,0.45), 0 3px 10px rgba(63,100,55,0.20)'
        }}>
            {initialsOf(name)}
        </div>
        <div style={{ minWidth: 0 }}>
            <div style={{ fontFamily: 'var(--font-heading)', fontSize: '16px', fontWeight: 600, color: 'var(--color-primary-dark)' }}>{name || 'Your Account'}</div>
            {email && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '3px', fontSize: '12.5px', color: 'var(--color-primary)', overflow: 'hidden' }}>
                    <Mail size={13} color="#d97706" style={{ flexShrink: 0 }} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{email}</span>
                </div>
            )}
        </div>
    </div>
);

// Reads the saved delivery details out of the patient record (field names vary)
const readDeliveryDetails = (patientData) => {
    if (!patientData) return null;

    // 1. Find the actual data object (handles nesting and arrays)
    let data = patientData;
    if (Array.isArray(patientData)) data = patientData[0];
    if (data && data.patient) data = data.patient;
    else if (data && data.data) data = data.data;

    if (!data || typeof data !== 'object') return null;

    // 2. Exhaustive Search Helper
    const findVal = (term, fallbacks = []) => {
        const keys = Object.keys(data);
        const lowerTerm = term.toLowerCase().replace(/[\s_]/g, '');

        // Priority 1: Exact or Normalized Match
        const match = keys.find(k => k.toLowerCase().replace(/[\s_]/g, '') === lowerTerm);
        if (match && data[match]) return data[match];

        // Priority 2: Contains Match
        const containsMatch = keys.find(k => k.toLowerCase().includes(lowerTerm));
        if (containsMatch && data[containsMatch]) return data[containsMatch];

        // Priority 3: Fallbacks
        for (const fb of fallbacks) {
            const fMatch = keys.find(k => k.toLowerCase().replace(/[\s_]/g, '') === fb.toLowerCase().replace(/[\s_]/g, ''));
            if (fMatch && data[fMatch]) return data[fMatch];
        }
        return '';
    };

    const details = {
        fullName: findVal('Delivery Name', ['name', 'full_name', 'Patient Name'])?.toString().trim() || '',
        phone: findVal('Delivery Phone', ['phone', 'contact', 'mobile'])?.toString().trim() || '',
        address: findVal('Delivery Address', ['address', 'location'])?.toString().trim() || '',
        state: findVal('Delivery State', ['state', 'province'])?.toString().trim() || '',
        pincode: findVal('Delivery Pincode', ['pincode', 'zip', 'zipcode', 'pin_code'])?.toString().trim() || ''
    };

    const isUpdated = findVal('Delivery Updated') === true || findVal('Delivery Updated') === 'True';
    return { details, hasAddress: !!(details.address || details.phone || isUpdated) };
};

const Profile = () => {
    const { patientData, user } = useAuth();
    const fromServer = useMemo(() => readDeliveryDetails(patientData), [patientData]);
    // What the patient just saved, shown until a newer patient record arrives from the server
    const [justSaved, setJustSaved] = useState(null);
    // null = decide from the data (no address yet → show the form)
    const [editChoice, setEditChoice] = useState(null);

    const localIsCurrent = justSaved && justSaved.basedOn === patientData;
    const savedData = localIsCurrent ? justSaved.details : (fromServer?.details || null);
    const hasAddress = !!(localIsCurrent || fromServer?.hasAddress);
    const isEditing = editChoice ?? !hasAddress;

    const handleSave = (data) => {
        // Immediately show what the patient just saved
        setJustSaved({ details: data, basedOn: patientData });
        setEditChoice(false);
    };

    return (
        <div>
            <HeroBanner
                title="My Profile"
                label="ACCOUNT SETTINGS"
                backText="Back to Home"
                badge={savedData?.address ? 'Address Saved' : 'Not Added'}
            />

            <BriefCard icon={UserRound} title="Your Profile" subtitle="Account and Delivery Details">
                Keep Your Delivery Address Up to Date. It Is Used Only to Deliver Your Prescribed Medicines.
            </BriefCard>

            <SectionLabel>YOUR ACCOUNT</SectionLabel>
            <AccountCard name={user?.name} email={user?.email} />

            <SectionLabel>YOUR ADDRESS</SectionLabel>

            <div style={{ flex: 1 }}>
                {patientData?.config?.featureFlags?.delivery_enabled === false ? (
                    <div style={{
                        padding: '24px',
                        background: '#ffffff',
                        borderRadius: '20px',
                        textAlign: 'center',
                        color: 'var(--color-primary-dark)',
                        border: '1px solid var(--color-border)',
                        boxShadow: 'var(--shadow-card)'
                    }}>
                        <p style={{ opacity: 0.8 }}>Delivery Address Management Is Currently Unavailable.</p>
                    </div>
                ) : (isEditing || !savedData) ? (
                    <AddressForm
                        onSave={handleSave}
                        onCancel={hasAddress ? () => setEditChoice(false) : null}
                        initialData={savedData || {}}
                    />
                ) : (
                    <SavedAddress data={savedData} onEdit={() => setEditChoice(true)} />
                )}
            </div>

        </div>
    );
};

export default Profile;
