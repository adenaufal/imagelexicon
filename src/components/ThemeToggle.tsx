import React, { useState } from 'react';
import { THEME_KEY } from '../hooks/useDraft';

/**
 * The class is already on <html> by the time React mounts — an inline script in
 * index.html put it there before the bundle parsed. This only flips it.
 */
const isDark = (): boolean => document.documentElement.classList.contains('dark');

const ThemeToggle: React.FC = () => {
    const [dark, setDark] = useState(isDark);

    const toggle = () => {
        const next = !dark;
        document.documentElement.classList.toggle('dark', next);
        try {
            localStorage.setItem(THEME_KEY, next ? 'dark' : 'light');
        } catch {
            // The theme still applies for this session.
        }
        setDark(next);
    };

    return (
        <button
            onClick={toggle}
            aria-pressed={dark}
            className="border border-gray-300 px-3 py-1 rounded-md text-sm hover:bg-white"
        >
            {dark ? 'Light' : 'Dark'} mode
        </button>
    );
};

export default ThemeToggle;
