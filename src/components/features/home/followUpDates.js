// Follow-up date rules shared by Home, the reminder card and the reschedule sheet.
// n8n checks the same limits (Reschedule Follow-Up workflow).
export const MAX_CHANGES = 2;
export const WINDOW_DAYS = 15;
export const REMINDER_DAYS = 2;

const partsOf = (key) => key.split('-').map(Number);

// Local calendar date as YYYY-MM-DD (toISOString would shift it to UTC)
export const localDayKey = (d = new Date()) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Notion sends follow-up dates as 2026-11-12 (or { start: '2026-11-12' }); anything else has no key
export const toDayKey = (value) => {
    const raw = value && typeof value === 'object' ? value.start : value;
    const match = String(raw || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    return match ? `${match[1]}-${match[2]}-${match[3]}` : null;
};

export const addDays = (key, days) => {
    const [y, m, d] = partsOf(key);
    return localDayKey(new Date(y, m - 1, d + days));
};

export const daysBetween = (fromKey, toKey) => {
    const [y1, m1, d1] = partsOf(fromKey);
    const [y2, m2, d2] = partsOf(toKey);
    return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
};

// "Wed, 12 Nov"
export const niceDay = (key) => {
    const [y, m, d] = partsOf(key);
    return new Date(y, m - 1, d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
};
