// Reads a lab marker's normal range. Handles both-sided ranges ("70 - 100"),
// and one-sided ones that are common in lab reports ("< 200", "Up to 40", "> 30").
// Returns { min, max, text }: either bound may be null; text is what the report printed.

const num = (value) => {
    if (value === null || value === undefined || value === '') return null;
    const n = parseFloat(String(value).replace(/,/g, ''));
    return Number.isFinite(n) ? n : null;
};

const RANGE_TEXT_FIELDS = [
    'range', 'reference_range', 'normal_range', 'ref_range', 'reference', 'normal',
    'normalRange', 'referenceRange', 'standard_range', 'standardRange', 'expected_range',
    'expected', 'normal_values', 'normalValues',
];
const MIN_FIELDS = ['reference_min', 'ref_min', 'min', 'lower', 'referenceMin', 'refMin', 'lower_limit', 'lowerLimit', 'normal_min', 'normalMin', 'min_value', 'minValue'];
const MAX_FIELDS = ['reference_max', 'ref_max', 'max', 'upper', 'referenceMax', 'refMax', 'upper_limit', 'upperLimit', 'normal_max', 'normalMax', 'max_value', 'maxValue'];

const firstOf = (marker, fields) => {
    for (const f of fields) {
        if (marker[f] !== undefined && marker[f] !== null && marker[f] !== '') return marker[f];
    }
    return null;
};

export const parseRangeText = (text) => {
    if (!text) return { min: null, max: null };
    const s = String(text).toLowerCase();
    const numbers = (s.match(/\d+(?:\.\d+)?/g) || []).map(Number);
    if (!numbers.length) return { min: null, max: null };

    // One-sided: "< 200", "<= 5.7", "≤ 40", "below 100", "up to 40", "less than 150"
    if (/^\s*(<|≤|=<|below|under|up\s*to|upto|less\s+than|max)/.test(s)) return { min: null, max: numbers[0] };
    // One-sided: "> 40", "≥ 30", "above 30", "more than 40", "min 30"
    if (/^\s*(>|≥|=>|above|over|more\s+than|greater\s+than|min)/.test(s)) return { min: numbers[0], max: null };

    if (numbers.length >= 2 && numbers[1] > numbers[0]) return { min: numbers[0], max: numbers[1] };
    return { min: null, max: null };
};

export const readRange = (marker = {}) => {
    const text = firstOf(marker, RANGE_TEXT_FIELDS);
    const minField = num(firstOf(marker, MIN_FIELDS));
    const maxField = num(firstOf(marker, MAX_FIELDS));

    if (minField !== null || maxField !== null) {
        const valid = minField === null || maxField === null || maxField > minField;
        if (valid) return { min: minField, max: maxField, text: text ? String(text) : null };
    }
    const parsed = parseRangeText(text);
    return { ...parsed, text: text ? String(text) : null };
};

// "70 – 100 mg/dL", "Below 200 mg/dL", "Above 30 ng/mL"; falls back to the printed text
export const describeRange = ({ min, max, text }, unit = '') => {
    const u = unit ? ` ${unit}` : '';
    if (min !== null && max !== null) return `${min} – ${max}${u}`;
    if (max !== null) return `Below ${max}${u}`;
    if (min !== null) return `Above ${min}${u}`;
    return text || '—';
};
