import React from 'react';
import { getRecommendedKeywords } from '../utils/keywordRecommender';
import { Token } from '../utils/prompt';
import { getTag } from '../utils/tags';

interface KeywordRecommendationsProps {
    tokens: Token[];
    addText: (text: string) => void;
    showNsfw: boolean;
}

const KeywordRecommendations: React.FC<KeywordRecommendationsProps> = ({
    tokens,
    addText,
    showNsfw
}) => {
    const selected = tokens.filter(t => t.kind === 'tag').map(t => (t as { text: string }).text);
    if (selected.length === 0) return null;

    const recommendations = getRecommendedKeywords(selected).filter(
        keyword => showNsfw || getTag(keyword)?.nsfw !== true
    );
    if (recommendations.length === 0) return null;

    return (
        <div className="mt-4 p-4 bg-blue-50 rounded-lg">
            <h3 className="font-medium mb-2">Recommended Keywords:</h3>
            <div className="flex flex-wrap gap-2">
                {recommendations.map(keyword => (
                    <button
                        key={keyword}
                        onClick={() => addText(keyword)}
                        className="px-3 py-1 bg-blue-100 hover:bg-blue-200 rounded-full text-sm flex items-center"
                    >
                        <span className="mr-1">+</span> {keyword}
                    </button>
                ))}
            </div>
        </div>
    );
};

export default KeywordRecommendations;
