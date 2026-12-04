import React, { useState } from 'react';
import Card from '../../ui/Card';
import Button from '../../ui/Button';
import { XCircle, Clock, MessageCircle, RefreshCw, HelpCircle, Loader2, ReceiptIndianRupee } from 'lucide-react';
import ContactModal from '../home/ContactModal';
import { openExternal } from '../../../services/links';

// Flat courier charge, used when n8n doesn't send one
const COURIER_CHARGE = 100;

// "1250" / 1250 → "₹1,250"; missing values → null so the caller can hide them
const formatRupees = (value) => {
    if (value === null || value === undefined || value === '') return null;
    const num = Number(String(value).replace(/[₹,\s]/g, ''));
    if (Number.isNaN(num)) return `₹${value}`;
    return `₹${num.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
};

// "2026-11-29T15:45:10+05:30" → "29 Nov 2026, 3:45 PM"; anything unreadable → null
const formatPaidOn = (value) => {
    if (!value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return date
        .toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })
        .replace(/\b(am|pm)\b/i, (s) => s.toUpperCase());
};

const DetailRow = ({ label, value }) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', padding: '10px 0', borderBottom: '1px solid var(--color-border)', fontSize: '0.9rem' }}>
        <span style={{ color: 'var(--color-secondary)' }}>{label}</span>
        <span style={{ color: 'var(--color-primary-dark)', fontWeight: 600, textAlign: 'right', wordBreak: 'break-all' }}>{value}</span>
    </div>
);

const BillSummary = ({
    billing,
    payment,
    onPay,
    pollOutcome,
    isWaiting,
    onPayInitiated,
    onRestartPolling,
    patientId
}) => {
    const [isContactOpen, setIsContactOpen] = useState(false);
    const isActionable = payment?.status === 'ACTIVE';
    const paidOnText = formatPaidOn(payment?.time);
    // Only what Cashfree reported; the bill total may differ from what was actually paid
    const amountPaidText = formatRupees(payment?.amount_paid);
    const hasPaymentDetails = !!(amountPaidText || paidOnText || payment?.method || payment?.payment_id);

    const subtotalText = formatRupees(billing?.subtotal);
    const courierText = formatRupees(billing?.courier ?? COURIER_CHARGE);
    // One total for both the "Total Payable" row and the Pay button
    const totalText = formatRupees(billing?.total ?? billing?.total_payable);

    const handlePaymentClick = () => {
        if (payment?.link) {
            // Only a real https payment page is opened; only then does the app start watching for the result
            if (openExternal(payment.link) && onPayInitiated) onPayInitiated();
            return;
        }
        if (onPayInitiated) onPayInitiated();
        if (onPay) onPay();
    };

    // Paid, but Cashfree's details aren't saved: the order status card already says it's paid
    if (pollOutcome === 'success' && !hasPaymentDetails) return null;

    return (
        <Card style={{
            background: '#ffffff',
            border: '1px solid var(--color-border)',
            boxShadow: 'var(--shadow-card)',
            borderRadius: '24px',
            padding: '24px',
            marginBottom: '20px',
        }}>
            {pollOutcome !== 'success' && (
                <>
                    <h2 style={{
                        fontFamily: 'var(--font-heading)', fontSize: '1.1rem',
                        fontWeight: 600, color: 'var(--color-primary-dark)',
                        marginBottom: '16px', marginTop: 0
                    }}>
                        Bill Summary
                    </h2>

                    <div style={{ overflowX: 'auto', marginBottom: '16px' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem', textAlign: 'left' }}>
                            <thead>
                                <tr style={{ borderBottom: '1px solid var(--color-border)', color: 'var(--color-secondary)' }}>
                                    <th style={{ padding: '8px 0', fontWeight: 500 }}>Supplement</th>
                                    <th style={{ padding: '8px 0', fontWeight: 500 }}>Pack</th>
                                    <th style={{ padding: '8px 0', fontWeight: 500, textAlign: 'right' }}>Amt</th>
                                </tr>
                            </thead>
                            <tbody>
                                {billing?.items?.map((item, idx) => (
                                    <tr key={idx} style={{ borderBottom: '1px solid var(--color-border)' }}>
                                        <td style={{ padding: '12px 0' }}>
                                            <span style={{ display: 'block', fontWeight: 600, color: 'var(--color-primary-dark)' }}>{item.name}</span>
                                            <span style={{ fontSize: '0.8rem', color: 'var(--color-secondary)', fontFamily: 'var(--font-heading)' }}>x{item.qty}</span>
                                        </td>
                                        <td style={{ padding: '12px 0', color: 'var(--color-primary-light)' }}>{item.pack}</td>
                                        <td style={{ padding: '12px 0', textAlign: 'right', color: 'var(--color-primary-dark)', fontWeight: 500, fontFamily: 'var(--font-heading)' }}>{formatRupees(item.amount) || '—'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {subtotalText && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', fontSize: '0.9rem', color: 'var(--color-secondary)' }}>
                            <span>Subtotal</span>
                            <span style={{ fontFamily: 'var(--font-heading)' }}>{subtotalText}</span>
                        </div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px', fontSize: '0.9rem', color: 'var(--color-secondary)' }}>
                        <span>Courier Charges</span>
                        <span style={{ fontFamily: 'var(--font-heading)' }}>{courierText}</span>
                    </div>

                    {totalText && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px', fontSize: '1.2rem', fontWeight: 600, color: 'var(--color-primary)' }}>
                            <span>Total Payable</span>
                            <span>{totalText}</span>
                        </div>
                    )}

                    {/* After a failure the box below has its own Try Again button */}
                    {pollOutcome !== 'failed' && (payment?.link || isActionable) && (
                        <Button
                            variant="primary"
                            onClick={handlePaymentClick}
                            style={{ width: '100%', padding: '16px', fontSize: '15px', fontWeight: 700 }}
                        >
                            Pay {totalText} Securely
                        </Button>
                    )}

                    {isWaiting && (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginTop: '14px', fontSize: '0.85rem', color: 'var(--color-secondary)' }}>
                            <Loader2 size={16} className="bill-spin" />
                            <span>Waiting for Payment Confirmation… This Page Updates on Its Own.</span>
                        </div>
                    )}
                </>
            )}

            {/* Replaces the bill once paid */}
            {pollOutcome === 'success' && (
                <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                        <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'rgba(63,100,55,0.10)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            <ReceiptIndianRupee size={18} color="#3f6437" />
                        </div>
                        <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.1rem', fontWeight: 600, color: 'var(--color-primary-dark)', margin: 0 }}>
                            Payment Details
                        </h2>
                    </div>
                    {amountPaidText && <DetailRow label="Amount Paid" value={amountPaidText} />}
                    {paidOnText && <DetailRow label="Paid On" value={paidOnText} />}
                    {payment?.method && <DetailRow label="Paid By" value={payment.method} />}
                    {payment?.payment_id && <DetailRow label="Payment ID" value={payment.payment_id} />}
                    {payment?.payment_id && (
                        <p style={{ margin: '12px 0 0', fontSize: '0.78rem', color: 'var(--color-text-muted)', lineHeight: 1.5 }}>
                            Please Share the Payment ID if You Contact Us About This Payment.
                        </p>
                    )}
                </>
            )}

            {pollOutcome === 'failed' && (
                <div style={{
                    marginTop: '20px', padding: '20px',
                    background: '#fff5f5',
                    border: '1px solid rgba(220,50,50,0.15)',
                    borderRadius: '20px',
                    animation: 'slideUp 0.3s ease-out',
                }}>
                    <div style={{ display: 'flex', gap: '12px', marginBottom: '16px' }}>
                        <div style={{ width: '40px', height: '40px', background: 'rgba(220,50,50,0.10)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            <XCircle size={22} color="#dc2626" />
                        </div>
                        <div>
                            <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#991B1B', fontWeight: 600, fontFamily: 'var(--font-heading)' }}>
                                Payment Unsuccessful
                            </h3>
                            {payment?.note && (
                                <p style={{ margin: '4px 0 0 0', fontSize: '0.88rem', color: '#991B1B', lineHeight: 1.5, fontWeight: 700 }}>
                                    {payment.note}
                                </p>
                            )}
                            <p style={{ margin: '4px 0 0 0', fontSize: '0.88rem', color: '#B91C1C', lineHeight: 1.5, fontWeight: 500 }}>
                                Your Payment Could Not Be Processed. Please Try Again or Use a Different Payment Method.
                            </p>
                            <p style={{ margin: '6px 0 0 0', fontSize: '0.78rem', color: '#7f1d1d', opacity: 0.8, lineHeight: 1.5 }}>
                                If Money Was Deducted, Your Bank Will Return It in 5–7 Working Days.
                            </p>
                        </div>
                    </div>
                    <div style={{ display: 'flex', gap: '10px' }}>
                        <button onClick={handlePaymentClick} className="btn-primary" style={{ flex: 1.2, padding: '12px', borderRadius: '14px', fontSize: '0.95rem' }}>
                            <RefreshCw size={15} /> Try Again
                        </button>
                        <button onClick={() => setIsContactOpen(true)} style={{ flex: 1, background: '#fffbf0', border: '1.5px solid rgba(217,119,6,0.25)', color: '#d97706', borderRadius: '14px', padding: '12px', fontSize: '0.9rem', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                            <HelpCircle size={15} /> Need Help?
                        </button>
                    </div>
                </div>
            )}

            {pollOutcome === 'timeout' && (
                <div style={{
                    marginTop: '20px', padding: '20px',
                    background: '#fffbf0',
                    border: '1px solid rgba(217,119,6,0.15)',
                    borderRadius: '20px',
                    animation: 'slideUp 0.3s ease-out',
                }}>
                    <div style={{ display: 'flex', gap: '12px', marginBottom: '16px' }}>
                        <div style={{ width: '40px', height: '40px', background: 'rgba(217,119,6,0.10)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            <Clock size={22} color="#d97706" />
                        </div>
                        <div>
                            <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#78350f', fontWeight: 600, fontFamily: 'var(--font-heading)' }}>Taking Longer than Expected</h3>
                            <p style={{ margin: '4px 0 0 0', fontSize: '0.88rem', color: '#92400e', lineHeight: 1.5, fontWeight: 500 }}>
                                Payment Is Taking Longer than Expected. If You Already Paid, It Will Reflect Shortly.
                            </p>
                        </div>
                    </div>
                    <div style={{ display: 'flex', gap: '10px' }}>
                        <button onClick={onRestartPolling} className="btn-primary" style={{ flex: 1.2, padding: '12px', borderRadius: '14px', fontSize: '0.95rem' }}>
                            <RefreshCw size={15} /> Check Again
                        </button>
                        <button onClick={() => setIsContactOpen(true)} style={{ flex: 1, background: '#fffbf0', border: '1.5px solid rgba(217,119,6,0.25)', color: '#d97706', borderRadius: '14px', padding: '12px', fontSize: '0.9rem', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                            <MessageCircle size={15} /> Contact Us
                        </button>
                    </div>
                </div>
            )}

            <style>{`
                @keyframes slideUp {
                    from { opacity: 0; transform: translateY(10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                .bill-spin { animation: billSpin 1s linear infinite; flex-shrink: 0; }
                @keyframes billSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
            `}</style>

            <ContactModal
                isOpen={isContactOpen}
                onClose={() => setIsContactOpen(false)}
                patientId={patientId}
                initialCategory="medicine"
            />
        </Card>
    );
};

export default BillSummary;
