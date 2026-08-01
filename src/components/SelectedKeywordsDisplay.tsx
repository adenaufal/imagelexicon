import React from 'react';
import { getTag } from '../utils/tags';
import { Token, stepWeight, tokenText } from '../utils/prompt';

const getCategoryColor = (category: string): string => {
    const colorMap: Record<string, string> = {
        'Character Attributes': 'bg-purple-100 text-purple-800',
        'Artists/Style References': 'bg-blue-100 text-blue-800',
        'Visual Theme': 'bg-green-100 text-green-800',
        'Setting/Environment': 'bg-yellow-100 text-yellow-800',
        'Clothing/Appearance': 'bg-pink-100 text-pink-800',
        'Physical Features': 'bg-red-100 text-red-800',
        'Expressions/Emotions': 'bg-indigo-100 text-indigo-800',
        'Visual Effects': 'bg-cyan-100 text-cyan-800',
        'Poses/Actions (SFW and NSFW)': 'bg-teal-100 text-teal-800',
        'Sexual Content/Actions': 'bg-rose-100 text-rose-800',
        'Image Quality/Technical': 'bg-amber-100 text-amber-800'
    };
    return colorMap[category] || 'bg-gray-100 text-gray-800';
};

const colorOf = (token: Token): string => {
    if (token.kind === 'break') return 'bg-slate-200 text-slate-700';
    if (token.kind === 'lora') return 'bg-emerald-100 text-emerald-800';
    return getCategoryColor(getTag(token.text)?.categories[0] ?? 'Other');
};

const labelOf = (token: Token): string => {
    if (token.kind === 'break') return 'BREAK';
    if (token.kind === 'lora') return token.name;
    return token.text;
};

const BTN = 'min-w-[24px] min-h-[24px] px-1 leading-none disabled:opacity-30';

interface SelectedKeywordsDisplayProps {
    tokens: Token[];
    setTokens: (tokens: Token[]) => void;
    emptyHint?: string;
}

/**
 * The chips are the prompt, in prompt order. They are not grouped by category any
 * more: order is now user-controlled and part of the output, so grouping would hide
 * the thing the arrows change. Category still shows as colour.
 */
const SelectedKeywordsDisplay: React.FC<SelectedKeywordsDisplayProps> = ({
    tokens,
    setTokens,
    emptyHint = 'No keywords selected. Start by describing your vision or selecting keywords above.'
}) => {
    if (tokens.length === 0) {
        return <div className="text-gray-600 italic text-center py-3">{emptyHint}</div>;
    }

    const replaceAt = (index: number, token: Token) =>
        setTokens(tokens.map((t, i) => (i === index ? token : t)));

    const move = (index: number, delta: number) => {
        const target = index + delta;
        if (target < 0 || target >= tokens.length) return;
        const next = tokens.slice();
        [next[index], next[target]] = [next[target], next[index]];
        setTokens(next);
    };

    const adjust = (index: number, delta: number) => {
        const token = tokens[index];
        if (token.kind === 'break') return;
        replaceAt(index, { ...token, weight: stepWeight(token.weight, delta) });
    };

    return (
        <div>
            <h3 className="font-medium mb-2">Prompt ({tokens.length}):</h3>
            <div className="flex flex-wrap gap-2">
                {tokens.map((token, index) => {
                    const label = labelOf(token);
                    const weighted = token.kind !== 'break' && token.weight !== 1;
                    return (
                        <div
                            key={`${tokenText(token)}-${index}`}
                            className={`pl-3 pr-1 py-1 rounded-full text-sm flex items-center gap-0.5 ${colorOf(token)}`}
                        >
                            <span className="mr-1">
                                {label}
                                {weighted && (
                                    <span className="ml-1 font-mono text-xs opacity-70">
                                        {(token as { weight: number }).weight}
                                    </span>
                                )}
                            </span>

                            {token.kind !== 'break' && (
                                <>
                                    <button
                                        onClick={() => adjust(index, -0.1)}
                                        aria-label={`Decrease weight of ${label}`}
                                        className={BTN}
                                    >
                                        −
                                    </button>
                                    <button
                                        onClick={() => adjust(index, 0.1)}
                                        aria-label={`Increase weight of ${label}`}
                                        className={BTN}
                                    >
                                        +
                                    </button>
                                </>
                            )}

                            <button
                                onClick={() => move(index, -1)}
                                disabled={index === 0}
                                aria-label={`Move ${label} earlier`}
                                className={BTN}
                            >
                                ←
                            </button>
                            <button
                                onClick={() => move(index, 1)}
                                disabled={index === tokens.length - 1}
                                aria-label={`Move ${label} later`}
                                className={BTN}
                            >
                                →
                            </button>
                            <button
                                onClick={() => setTokens(tokens.filter((_, i) => i !== index))}
                                aria-label={`Remove ${label}`}
                                className={`${BTN} hover:text-red-600`}
                            >
                                ×
                            </button>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default SelectedKeywordsDisplay;
