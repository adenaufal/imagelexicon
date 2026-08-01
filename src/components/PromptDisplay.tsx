import React, { useMemo, useRef, useState } from 'react';
import { Draft } from '../types';
import { serializePrompt } from '../utils/prompt';
import { toA1111 } from '../utils/a1111';

interface PromptDisplayProps {
    draft: Draft;
    onSort: () => void;
}

const PromptDisplay: React.FC<PromptDisplayProps> = ({ draft, onSort }) => {
    const [status, setStatus] = useState('');
    const positiveRef = useRef<HTMLDivElement>(null);
    const negativeRef = useRef<HTMLDivElement>(null);

    const positive = useMemo(() => serializePrompt(draft.positive), [draft.positive]);
    const negative = useMemo(() => serializePrompt(draft.negative), [draft.negative]);

    /**
     * server.js serves plain http, and navigator.clipboard is undefined on any
     * non-localhost address in a non-secure context. Without the fallback, Copy — the
     * last action of every session — fails silently on a LAN address.
     */
    const copy = async (text: string, node: HTMLElement | null) => {
        if (text === '') return;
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

    const empty = draft.positive.length === 0 && draft.negative.length === 0;

    return (
        <div className="mb-4">
            <div className="flex items-center justify-between mb-1">
                <span className="block text-sm font-medium text-gray-700">Generated Prompt</span>
                <span aria-live="polite" className="text-sm text-green-700 min-h-[1.25rem]">
                    {status}
                </span>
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
                            onClick={() => copy(positive, positiveRef.current)}
                            className="absolute top-2 right-2 bg-blue-600 text-white px-2 py-1 rounded-md text-sm hover:bg-blue-700"
                        >
                            Copy
                        </button>
                    </div>

                    {draft.negative.length > 0 && (
                        <div className="relative mb-3">
                            <div className="text-sm font-medium text-gray-700 mb-1">Negative prompt</div>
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
                            onClick={() => copy(toA1111(draft), positiveRef.current)}
                            className="bg-green-700 text-white px-3 py-2 rounded-md text-sm hover:bg-green-800"
                        >
                            Copy for A1111
                        </button>
                        <button
                            onClick={onSort}
                            className="border border-gray-300 px-3 py-2 rounded-md text-sm hover:bg-gray-50"
                        >
                            Sort by category
                        </button>
                    </div>
                </>
            )}
        </div>
    );
};

export default PromptDisplay;
