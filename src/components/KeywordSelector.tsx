import React from 'react';
import Select from 'react-select';
import { TAGS } from '../utils/tags';
import { Token, tagToken } from '../utils/prompt';

interface KeywordSelectorProps {
    tokens: Token[];
    setTokens: (tokens: Token[]) => void;
    selectedCategories: string[];
}

type Option = { value: string; label: string };

const KeywordSelector: React.FC<KeywordSelectorProps> = ({
    tokens,
    setTokens,
    selectedCategories
}) => {
    // Options carry the readable label, so `nanashi \(nlo\)` shows as `nanashi (nlo)`
    // and matches the token text directly — no conversion at the boundary.
    const options: Option[] = (selectedCategories.length === 0
        ? TAGS
        : TAGS.filter(tag => tag.categories.some(c => selectedCategories.includes(c)))
    ).map(tag => ({ value: tag.label, label: tag.label }));

    const value: Option[] = tokens
        .filter(token => token.kind === 'tag')
        .map(token => ({ value: (token as { text: string }).text, label: (token as { text: string }).text }));

    const onChange = (selected: readonly Option[]) => {
        // Rebuild from the selection, but keep the existing token for anything still
        // selected so its weight survives a change here.
        const existing = new Map(
            tokens.filter(t => t.kind === 'tag').map(t => [(t as { text: string }).text, t])
        );
        const rebuilt = selected.map(option => existing.get(option.value) ?? tagToken(option.value));
        // Non-tag tokens (LoRA, BREAK) are not represented in this control, so they
        // are preserved rather than dropped by a change to it.
        setTokens([...rebuilt, ...tokens.filter(t => t.kind !== 'tag')]);
    };

    return (
        <div className="mb-4">
            <label htmlFor="keyword-select" className="block text-sm font-medium text-gray-700 mb-1">
                Select Keywords
            </label>
            <Select
                inputId="keyword-select"
                isMulti
                options={options}
                value={value}
                onChange={onChange}
                className="basic-multi-select"
                classNamePrefix="select"
            />
        </div>
    );
};

export default KeywordSelector;
