import React, { useMemo, useState } from 'react';
import Select from 'react-select';
import { Tag } from '../utils/tags';
import { searchTags } from '../utils/tagSearch';
import { Token, tagToken } from '../utils/prompt';

interface KeywordSelectorProps {
    tokens: Token[];
    setTokens: (tokens: Token[]) => void;
    /** Already filtered by category and by the adult-content gate. */
    pool: Tag[];
    usage: Record<string, number>;
}

type Option = { value: string; label: string };

const toOption = (tag: Tag): Option => ({ value: tag.label, label: tag.label });

const KeywordSelector: React.FC<KeywordSelectorProps> = ({ tokens, setTokens, pool, usage }) => {
    const [input, setInput] = useState('');

    const options = useMemo(
        () =>
            (input.trim() === ''
                ? // Nothing typed yet: offer a slice rather than render 2610 rows.
                  pool.slice(0, 50)
                : searchTags(input, { pool, usage })
            ).map(toOption),
        [input, pool, usage]
    );

    const value: Option[] = tokens
        .filter(token => token.kind === 'tag')
        .map(token => ({
            value: (token as { text: string }).text,
            label: (token as { text: string }).text
        }));

    const onChange = (selected: readonly Option[]) => {
        // Keep the existing token for anything still selected so its weight survives.
        const existing = new Map(
            tokens.filter(t => t.kind === 'tag').map(t => [(t as { text: string }).text, t])
        );
        const rebuilt = selected.map(option => existing.get(option.value) ?? tagToken(option.value));
        // LoRA and BREAK cannot be represented in this control, so they are preserved
        // rather than dropped by a change to it.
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
                inputValue={input}
                onInputChange={setInput}
                // Ranking already happened in searchTags; react-select's own substring
                // filter would undo it.
                filterOption={() => true}
                placeholder="Type to search tags…"
                className="basic-multi-select"
                classNamePrefix="select"
            />
        </div>
    );
};

export default KeywordSelector;
