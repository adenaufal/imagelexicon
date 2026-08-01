import React, { useState } from 'react';

interface InputSuggestionProps {
    addText: (text: string) => void;
}

/**
 * Free-text entry, routed through the prompt parser by the caller. That is what makes
 * `<lora:add_detail:0.6>`, `(tag:1.2)` and any term outside the 2610-word corpus
 * usable. Its own substring-suggestion list is gone — the picker does search.
 */
const InputSuggestion: React.FC<InputSuggestionProps> = ({ addText }) => {
    const [input, setInput] = useState('');

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const value = input.trim();
        if (value === '') return;
        addText(value);
        setInput('');
    };

    return (
        <div className="mb-4">
            <label htmlFor="custom-keyword" className="block text-sm font-medium text-gray-700 mb-1">
                Add Custom Keywords, Weights or LoRA
            </label>
            <form onSubmit={handleSubmit} className="flex">
                <input
                    id="custom-keyword"
                    type="text"
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    className="flex-grow px-3 py-2 border border-gray-300 rounded-l-md"
                    placeholder="e.g. blurry, (detailed:1.3), <lora:add_detail:0.6>"
                />
                <button
                    type="submit"
                    className="bg-blue-600 text-white px-4 py-2 rounded-r-md hover:bg-blue-700"
                >
                    Add
                </button>
            </form>
        </div>
    );
};

export default InputSuggestion;
