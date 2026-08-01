import { ModelId } from '../types';
import { Token, tagToken } from '../utils/prompt';

export type ModelProfile = {
    label: string;
    /** Quality tags this model family actually responds to. */
    qualityPreamble: string[];
};

/**
 * Four rows of pure data. The app used to append `masterpiece, best quality` to every
 * prompt regardless of model, which is wrong on Pony (it wants score tags) and
 * redundant on Illustrious.
 *
 * Flux is deliberately absent: it was the only family whose profile carried behaviour
 * rather than data (no weights, no negative, a different token budget), and it is not
 * in use. Re-adding it is one row plus one branch.
 */
export const MODEL_PROFILES: Record<ModelId, ModelProfile> = {
    sd15: { label: 'Stable Diffusion 1.5', qualityPreamble: ['masterpiece', 'best quality'] },
    sdxl: { label: 'SDXL', qualityPreamble: ['masterpiece', 'best quality'] },
    // score_5_up / score_4_up are left out of the default: community guidance
    // disagrees about whether they belong here or in the negative prompt, and this is
    // a button, so disagreeing costs one click rather than a code change.
    pony: { label: 'Pony Diffusion', qualityPreamble: ['score_9', 'score_8_up', 'score_7_up'] },
    illustrious: {
        label: 'Illustrious / NoobAI',
        qualityPreamble: ['masterpiece', 'best quality', 'newest', 'absurdres', 'highres'],
    },
};

export const MODEL_IDS = Object.keys(MODEL_PROFILES) as ModelId[];

/** True when the tokens open with exactly this preamble, so removing it is exact. */
export const hasPreamble = (tokens: Token[], preamble: string[]): boolean =>
    preamble.length > 0 &&
    tokens.length >= preamble.length &&
    preamble.every((text, i) => {
        const token = tokens[i];
        return token.kind === 'tag' && token.text === text && token.weight === 1;
    });

/**
 * Add the preamble at the front, or take it back off. Clicking twice returns the
 * original token array — the removal only strips a leading run that matches exactly,
 * so a `masterpiece` the user placed themselves is left alone.
 */
export const togglePreamble = (tokens: Token[], preamble: string[]): Token[] =>
    hasPreamble(tokens, preamble)
        ? tokens.slice(preamble.length)
        : [...preamble.map(text => tagToken(text)), ...tokens];

const SCORE_TAG = /^score_\d/;

export const scoreTags = (tokens: Token[]): string[] =>
    tokens.filter(t => t.kind === 'tag' && SCORE_TAG.test(t.text)).map(t => (t as { text: string }).text);

/** Tags sitting in the positive and negative prompt at once cancel out. */
export const contradictions = (positive: Token[], negative: Token[]): string[] => {
    const negativeText = new Set(
        negative.filter(t => t.kind === 'tag').map(t => (t as { text: string }).text)
    );
    return positive
        .filter(t => t.kind === 'tag' && negativeText.has((t as { text: string }).text))
        .map(t => (t as { text: string }).text);
};
