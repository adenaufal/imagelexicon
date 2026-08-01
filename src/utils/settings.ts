import { SETTINGS_KEY } from '../hooks/useDraft';

export type Settings = {
    /** Adult tags are hidden until asked for, so the app is safe to open in public
     *  and an imported prompt or share link cannot surprise someone with them. */
    showNsfw: boolean;
    /** How often this browser has added each tag. Frequency ranking with no dataset,
     *  no backend and no invented popularity — it counts what you actually use. */
    usage: Record<string, number>;
};

export const DEFAULT_SETTINGS: Settings = { showNsfw: false, usage: {} };

export const loadSettings = (): Settings => {
    try {
        const raw = localStorage.getItem(SETTINGS_KEY);
        if (!raw) return DEFAULT_SETTINGS;
        const parsed: unknown = JSON.parse(raw);
        if (parsed === null || typeof parsed !== 'object') return DEFAULT_SETTINGS;
        const candidate = parsed as Partial<Settings>;
        return {
            showNsfw: candidate.showNsfw === true,
            usage:
                candidate.usage !== null && typeof candidate.usage === 'object'
                    ? (candidate.usage as Record<string, number>)
                    : {},
        };
    } catch {
        return DEFAULT_SETTINGS;
    }
};

export const saveSettings = (settings: Settings): void => {
    try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
        // Ranking and a display preference are not worth surfacing an error over.
    }
};

export const countUse = (settings: Settings, labels: string[]): Settings => {
    if (labels.length === 0) return settings;
    const usage = { ...settings.usage };
    for (const label of labels) usage[label] = (usage[label] ?? 0) + 1;
    return { ...settings, usage };
};
