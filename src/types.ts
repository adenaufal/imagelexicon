import { Token } from './utils/prompt';

export type ModelId = 'sd15' | 'sdxl' | 'pony' | 'illustrious';

/**
 * Everything that makes up a prompt the user could save, share or re-open.
 *
 * The free-text description is deliberately not here: it lives as local state in
 * DescriptionInput. Putting it in the draft would push a history entry per keystroke,
 * so typing thirty characters would evict every chip edit from a 30-deep undo stack.
 */
export type Draft = {
    positive: Token[];
    negative: Token[];
    categories: string[];
    model: ModelId;
    params: string;
};

export type PromptTarget = 'positive' | 'negative';

/**
 * A saved or recorded prompt. History entries are the same shape without a name, so
 * "Save to library" is just setting one.
 */
export type Entry = {
    id: string;
    name?: string;
    positive: Token[];
    negative: Token[];
    model: ModelId;
    params: string;
    createdAt: number;
};

export type Library = { saved: Entry[]; history: Entry[] };

export const EMPTY_LIBRARY: Library = { saved: [], history: [] };

export const EMPTY_DRAFT: Draft = {
    positive: [],
    negative: [],
    categories: [],
    model: 'sdxl',
    params: '',
};
