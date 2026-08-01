import React, { useMemo, useRef, useState } from 'react';
import { Draft, ModelId } from '../types';
import { serializePrompt, Token } from '../utils/prompt';
import { toA1111 } from '../utils/a1111';
import { encodeDraft } from '../utils/share';
import { MODEL_IDS, MODEL_PROFILES, contradictions, hasPreamble, scoreTags, togglePreamble } from '../data/models';
import { SOFT_LIMIT, approxTokens } from '../utils/tokenCount';

interface PromptDisplayProps {
    draft: Draft;
    update: (patch: Partial<Draft>) => void;
    onSort: () => void;
    /** Copy is the terminal action of a session, so it is the one deterministic point
     *  worth recording. No debounce, no half-finished intermediate states. */
    onCopied: () => void;
}

const PromptDisplay: React.FC<PromptDisplayProps> = ({ draft, update, onSort, onCopied }) => {
    const [status, setStatus] = useState('');
    const positiveRef = useRef<HTMLDivElement>(null);
    const negativeRef = useRef<HTMLDivElement>(null);

    const positive = useMemo(() => serializePrompt(draft.positive), [draft.positive]);
    const negative = useMemo(() => serializePrompt(draft.negative), [draft.negative]);
    const tokenCount = useMemo(() => approxTokens(positive), [positive]);

    const profile = MODEL_PROFILES[draft.model];
    const preambleOn = hasPreamble(draft.positive, profile.qualityPreamble);
    const strayScores = draft.model === 'pony' ? [] : scoreTags(draft.positive);
    const bothWays = contradictions(draft.positive, draft.negative);

    /**
     * server.js serves plain http, and navigator.clipboard is undefined on any
     * non-localhost address in a non-secure context. Without the fallback, Copy — the
     * last action of every session — fails silently on a LAN address.
     */
    const copy = async (text: string, node: HTMLElement | null, record = false) => {
        if (text === '') return;
        if (record) onCopied();
        if (navigator.clipboard?.writeText) {
            try {
                await navigator.clipboard.writeText(text);
                setStatus('Copied');
                window.setTimeout(() => setStatus(''), 1500);
                return;
            } catch {
                // Fall through to selection.
            }
        }
        if (node) {
            const range = document.createRange();
            range.selectNodeContents(node);
            const selection = window.getSelection();
            selection?.removeAllRanges();
            selection?.addRange(range);
        }
        setStatus('Press Ctrl+C to copy');
        window.setTimeout(() => setStatus(''), 3000);
    };

    const shareLink = () =>
        `${window.location.origin}${window.location.pathname}?${encodeDraft(draft)}`;

    const removeScores = () => {
        const keep = (tokens: Token[]) =>
            tokens.filter(t => !(t.kind === 'tag' && /^score_\d/.test(t.text)));
        update({ positive: keep(draft.positive) });
    };

    const empty = draft.positive.length === 0 && draft.negative.length === 0;

    return (
        <div className="mb-4">
            <div className="flex flex-wrap items-end gap-3 mb-4">
                <div>
                    <label htmlFor="model" className="block text-sm font-medium text-gray-700 mb-1">
                        Model family
                    </label>
                    <select
                        id="model"
                        value={draft.model}
                        onChange={e => update({ model: e.target.value as ModelId })}
                        className="border border-gray-300 rounded-md px-3 py-2 text-sm bg-white"
                    >
                        {MODEL_IDS.map(id => (
                            <option key={id} value={id}>
                                {MODEL_PROFILES[id].label}
                            </option>
                        ))}
                    </select>
                </div>
                <button
                    onClick={() =>
                        update({ positive: togglePreamble(draft.positive, profile.qualityPreamble) })
                    }
                    className="border border-gray-300 px-3 py-2 rounded-md text-sm hover:bg-gray-50"
                >
                    {preambleOn ? 'Remove' : 'Add'} quality tags ({profile.qualityPreamble.join(', ')})
                </button>
            </div>

            {strayScores.length > 0 && (
                <div className="mb-3 p-3 rounded-md bg-amber-100 text-amber-900 text-sm flex flex-wrap items-center gap-2">
                    <span>
                        {strayScores.join(', ')} {strayScores.length === 1 ? 'is a' : 'are'} Pony
                        score tag{strayScores.length === 1 ? '' : 's'}, but this prompt targets{' '}
                        {profile.label}.
                    </span>
                    <button onClick={removeScores} className="underline font-medium">
                        Remove score tags
                    </button>
                </div>
            )}

            {bothWays.length > 0 && (
                <div className="mb-3 p-3 rounded-md bg-amber-100 text-amber-900 text-sm">
                    {bothWays.join(', ')} {bothWays.length === 1 ? 'is' : 'are'} in both the positive
                    and negative prompt, which cancels out.
                </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <span className="block text-sm font-medium text-gray-700">Generated Prompt</span>
                <div className="flex items-center gap-3">
                    <span
                        className={`text-sm ${
                            tokenCount > SOFT_LIMIT ? 'text-amber-700 font-medium' : 'text-gray-600'
                        }`}
                    >
                        ~{tokenCount}/{SOFT_LIMIT} tokens
                        {tokenCount > SOFT_LIMIT && ' — spills into a second CLIP chunk'}
                    </span>
                    <span aria-live="polite" className="text-sm text-green-700 min-h-[1.25rem]">
                        {status}
                    </span>
                </div>
            </div>

            {empty ? (
                <div className="p-4 bg-gray-100 rounded-md min-h-[100px] flex items-center justify-center text-gray-600">
                    Your prompt appears here as you build it
                </div>
            ) : (
                <>
                    <div className="relative mb-3">
                        <div
                            ref={positiveRef}
                            className="p-4 pr-24 bg-gray-100 rounded-md min-h-[100px] break-words"
                        >
                            {positive}
                        </div>
                        <button
                            onClick={() => copy(positive, positiveRef.current, true)}
                            className="absolute top-2 right-2 bg-blue-600 text-white px-2 py-1 rounded-md text-sm hover:bg-blue-700"
                        >
                            Copy
                        </button>
                    </div>

                    {draft.negative.length > 0 && (
                        <div className="relative mb-3">
                            <div className="text-sm font-medium text-gray-700 mb-1">
                                Negative prompt
                            </div>
                            <div
                                ref={negativeRef}
                                className="p-4 pr-24 bg-gray-100 rounded-md break-words"
                            >
                                {negative}
                            </div>
                            <button
                                onClick={() => copy(negative, negativeRef.current)}
                                className="absolute top-7 right-2 bg-blue-600 text-white px-2 py-1 rounded-md text-sm hover:bg-blue-700"
                            >
                                Copy
                            </button>
                        </div>
                    )}

                    <div className="flex flex-wrap gap-2">
                        <button
                            onClick={() => copy(toA1111(draft), positiveRef.current, true)}
                            className="bg-green-700 text-white px-3 py-2 rounded-md text-sm hover:bg-green-800"
                        >
                            Copy for A1111
                        </button>
                        <button
                            onClick={() => copy(shareLink(), null)}
                            className="border border-gray-300 px-3 py-2 rounded-md text-sm hover:bg-gray-50"
                        >
                            Copy share link
                        </button>
                        <button
                            onClick={onSort}
                            className="border border-gray-300 px-3 py-2 rounded-md text-sm hover:bg-gray-50"
                        >
                            Sort by category
                        </button>
                        {/* One button, not one per chip: BREAK is used at most twice in a
                            60-tag prompt, and the chips' arrows move it into place. */}
                        <button
                            onClick={() =>
                                update({ positive: [...draft.positive, { kind: 'break' }] })
                            }
                            className="border border-gray-300 px-3 py-2 rounded-md text-sm hover:bg-gray-50"
                        >
                            Add BREAK
                        </button>
                    </div>
                </>
            )}
        </div>
    );
};

export default PromptDisplay;
