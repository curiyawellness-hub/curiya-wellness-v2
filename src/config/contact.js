// Single clinic WhatsApp number used by every help / contact button in the app.
// Country code + number, no '+' or spaces. Change it here only.
export const CLINIC_WHATSAPP_NUMBER = '917483070429';

/**
 * Builds a wa.me link to the clinic, optionally with a pre-filled message.
 */
export const buildClinicWhatsAppUrl = (message = '') => (
    message
        ? `https://wa.me/${CLINIC_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`
        : `https://wa.me/${CLINIC_WHATSAPP_NUMBER}`
);
