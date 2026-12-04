// Opens a link from the server (payment page, yoga class, WhatsApp) in a new tab.
// Only real https:// links are opened, and the new tab gets no handle back to the app.
export const isSafeLink = (url) => {
    try {
        return new URL(String(url)).protocol === 'https:';
    } catch {
        return false;
    }
};

export const openExternal = (url) => {
    if (!isSafeLink(url)) {
        console.error('Blocked a link that is not https:', url);
        return false;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
    return true;
};
