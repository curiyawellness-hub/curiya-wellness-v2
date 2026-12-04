import { useEffect, useRef } from 'react';

// The phone's Back button for an app with no page addresses.
// Every inner screen or open sheet adds one browser-history step while it is showing,
// so Back closes that screen instead of leaving the app. When the screen is closed by
// the app itself (its own Back button), its step is taken off again.

const stack = [];
let ignorePops = 0;
let pendingRemovals = 0;
let listening = false;

const onPopState = () => {
    if (ignorePops > 0) {
        ignorePops -= 1;
        return;
    }
    const entry = stack.pop();
    if (entry) {
        entry.done = true;
        entry.onBack();
    }
};

const addStep = (onBack) => {
    if (!listening) {
        window.addEventListener('popstate', onPopState);
        listening = true;
    }
    const entry = { onBack, done: false };
    stack.push(entry);
    window.history.pushState({ curiyaStep: stack.length }, '');

    return () => {
        if (entry.done) return; // already closed by the phone's Back button
        entry.done = true;
        const index = stack.indexOf(entry);
        if (index !== -1) stack.splice(index, 1);
        // Several screens can close at once (e.g. switching tabs): remove all their steps in one go
        pendingRemovals += 1;
        if (pendingRemovals === 1) {
            queueMicrotask(() => {
                const count = pendingRemovals;
                pendingRemovals = 0;
                ignorePops += 1;
                window.history.go(-count);
            });
        }
    };
};

// While `active` is true, the phone's Back button calls onBack instead of leaving the app
export const useBackButton = (active, onBack) => {
    const onBackRef = useRef(onBack);
    useEffect(() => {
        onBackRef.current = onBack;
    });
    useEffect(() => {
        if (!active) return undefined;
        return addStep(() => onBackRef.current?.());
    }, [active]);
};

// Shared behaviour for bottom sheets: Back button and Escape close it, the page behind stays still
export const useSheet = (isOpen, onClose) => {
    useBackButton(isOpen, onClose);
    const onCloseRef = useRef(onClose);
    useEffect(() => {
        onCloseRef.current = onClose;
    });
    useEffect(() => {
        if (!isOpen) return undefined;
        const onKey = (e) => { if (e.key === 'Escape') onCloseRef.current?.(); };
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', onKey);
        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener('keydown', onKey);
        };
    }, [isOpen]);
};
