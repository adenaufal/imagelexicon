import { Draft } from '../types';
import { serializePrompt } from './prompt';

/**
 * The parameters-block format A1111, Forge and Civitai exchange prompts in: the
 * positive line, an optional `Negative prompt:` line, then the generation settings
 * verbatim. Keeping `params` untouched is what lets an imported image round-trip
 * without losing its Steps/Sampler/Seed.
 */
export const toA1111 = (draft: Draft): string => {
    const lines = [serializePrompt(draft.positive)];
    if (draft.negative.length > 0) {
        lines.push(`Negative prompt: ${serializePrompt(draft.negative)}`);
    }
    if (draft.params.trim() !== '') lines.push(draft.params.trim());
    return lines.join('\n');
};
