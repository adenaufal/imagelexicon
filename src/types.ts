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

export const EMPTY_DRAFT: Draft = {
    positive: [],
    negative: [],
    categories: [],
    model: 'sdxl',
    params: '',
};
