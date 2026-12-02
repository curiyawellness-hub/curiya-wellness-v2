import React, { useState, useEffect } from 'react';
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
            background: 'linear-gradient(135deg, #40916C, #2D6A4F)', color: '#ffffff',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '17px',
            boxShadow: '0 3px 10px rgba(45,106,79,0.2)'
        }}>
            {initialsOf(name)}
        </div>
        <div style={{ minWidth: 0 }}>
            <div style={{ fontFamily: 'var(--font-heading)', fontSize: '16px', fontWeight: 600, color: '#1B4332' }}>{name || 'Your Account'}</div>
            {email && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '3px', fontSize: '12.5px', color: '#2D6A4F', overflow: 'hidden' }}>
                    <Mail size={13} style={{ flexShrink: 0, opacity: 0.8 }} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{email}</span>
                </div>
            )}
        </div>
    </div>
);

const Profile = () => {
    const { patientData, user } = useAuth();
    const [savedData, setSavedData] = useState(null);
    const [isEditing, setIsEditing] = useState(false);
    const [hasInitialized, setHasInitialized] = useState(false);

    // Initialize savedData from patientData if it exists
    useEffect(() => {
        if (!patientData) return;

        // 1. Find the actual data object (handles nesting and arrays)
        let data = patientData;
        if (Array.isArray(patientData)) data = patientData[0];
        if (data && data.patient) data = data.patient;
        else if (data && data.data) data = data.data;

        if (!data || typeof data !== 'object') return;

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
            for (const f of fallbacks) {
                const fMatch = keys.find(k => k.toLowerCase().replace(/[\s_]/g, '') === f.toLowerCase().replace(/[\s_]/g, ''));
                if (fMatch && data[fMatch]) return data[fMatch];
            }
            return '';
        };

        const mappedData = {
            fullName: findVal('Delivery Name', ['name', 'full_name', 'Patient Name'])?.toString().trim() || '',
            phone: findVal('Delivery Phone', ['phone', 'contact', 'mobile'])?.toString().trim() || '',
            address: findVal('Delivery Address', ['address', 'location'])?.toString().trim() || '',
            state: findVal('Delivery State', ['state', 'province'])?.toString().trim() || '',
            pincode: findVal('Delivery Pincode', ['pincode', 'zip', 'zipcode', 'pin_code'])?.toString().trim() || ''
        };

        const isUpdated = findVal('Delivery Updated') === true || findVal('Delivery Updated') === 'True';
        const hasAddressData = !!(mappedData.address || mappedData.phone || isUpdated);

        setSavedData(mappedData);

        if (!hasInitialized) {
            if (hasAddressData) {
                setIsEditing(false);
            } else {
                setIsEditing(true);
            }
            setHasInitialized(true);
        }
    }, [patientData, hasInitialized]);

    const handleSave = (data) => {
        // Immediately update local state to reflect what the user just saved
        setSavedData(data);
        setIsEditing(false);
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
                    <AddressForm onSave={handleSave} initialData={savedData || {}} />
                ) : (
                    <SavedAddress data={savedData} onEdit={() => setIsEditing(true)} />
                )}
            </div>

        </div>
    );
};

export default Profile;
