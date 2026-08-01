import React, { useState } from 'react';
import { analyzeDescription } from '../utils/descriptionAnalyzer';

interface DescriptionInputProps {
    onAnalyzed: (keywordIds: string[], categories: string[]) => void;
}

const DescriptionInput: React.FC<DescriptionInputProps> = ({ onAnalyzed }) => {
    // The description is transient input, not part of the saved prompt, so it stays
    // here rather than in the draft — otherwise every keystroke would be an undo step.
    const [description, setDescription] = useState('');

    const processDescription = () => {
        if (!description.trim()) return;
        const { keywords, categories } = analyzeDescription(description);
        onAnalyzed(keywords, categories);
    };

    return (
        <div className="mb-6 bg-white p-5 rounded-lg shadow">
            <h2 className="text-xl font-bold mb-4">
                <span className="text-purple-600 mr-2">1</span>Describe Your Vision
            </h2>
            <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-2">
                Tell us what you want to create:
            </label>
            <textarea
                id="description"
                className="w-full p-3 border rounded-lg shadow-inner min-h-[100px]"
                placeholder="Example: original character with white hair posing in a half-body illustration"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
            />
            <button
                className="mt-3 bg-purple-600 hover:bg-purple-700 text-white py-2 px-4 rounded-lg w-full md:w-auto"
                onClick={processDescription}
                disabled={!description.trim()}
            >
                Generate Keywords
            </button>
        </div>
    );
};

export default DescriptionInput;