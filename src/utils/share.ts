import { Draft, EMPTY_DRAFT, ModelId } from '../types';
import { MODEL_IDS } from '../data/models';
import { parsePrompt, serializePrompt } from './prompt';

/**
 * Draft <-> query string. No base64 and no compression layer: not one of the 2610
 * corpus keywords contains a comma, pipe or non-ASCII byte, so URLSearchParams
 * round-trips losslessly and the link stays readable. btoa throws on non-Latin1 and
 * lz-string would be a dependency to shorten a URL that already fits.
 */
export const encodeDraft = (draft: Draft): string => {
    const params = new URLSearchParams();
    params.set('p', serializePrompt(draft.positive));
    if (draft.negative.length > 0) params.set('n', serializePrompt(draft.negative));
    params.set('m', draft.model);
    return params.toString();
};

export const decodeDraft = (search: string): Draft | null => {
    const params = new URLSearchParams(search);
    const positive = params.get('p');
    if (positive === null) return null;
    const model = params.get('m');
    return {
        ...EMPTY_DRAFT,
        positive: parsePrompt(positive),
        negative: parsePrompt(params.get('n') ?? ''),
        model: MODEL_IDS.includes(model as ModelId) ? (model as ModelId) : EMPTY_DRAFT.model,
    };
};
