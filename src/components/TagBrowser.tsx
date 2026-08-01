import React, { useMemo } from 'react';
import { Tag } from '../utils/tags';
import { categories as CATEGORY_ORDER } from '../data/categories';

interface TagBrowserProps {
    /** Already filtered by the adult-content gate. */
    pool: Tag[];
    onAdd: (label: string) => void;
}

/**
 * Search answers "I know what I want"; browsing answers "show me artists". There was
 * previously no way to scroll the 2139-name artist list at all.
 *
 * No windowing library and no row cap: content-visibility skips layout and paint for
 * offscreen rows, and a closed <details> renders nothing until it is opened.
 */
const TagBrowser: React.FC<TagBrowserProps> = ({ pool, onAdd }) => {
    const grouped = useMemo(() => {
        const map = new Map<string, Tag[]>();
        for (const tag of pool) {
            for (const category of tag.categories) {
                const bucket = map.get(category);
                if (bucket) bucket.push(tag);
                else map.set(category, [tag]);
            }
        }
        return CATEGORY_ORDER.filter(c => map.has(c)).map(
            category => [category, map.get(category)!] as const
        );
    }, [pool]);

    return (
        <div className="mb-4">
            <h3 className="text-sm font-medium text-gray-700 mb-1">Browse by category</h3>
            {grouped.map(([category, tags]) => (
                <details key={category} className="border-b border-gray-200 py-1">
                    <summary className="cursor-pointer text-sm py-1">
                        {category}{' '}
                        <span className="text-gray-600">({tags.length})</span>
                    </summary>
                    <div className="flex flex-wrap gap-1 py-2">
                        {tags.map(tag => (
                            <button
                                key={tag.id}
                                onClick={() => onAdd(tag.label)}
                                className="px-2 py-1 text-sm rounded bg-gray-100 hover:bg-gray-200 [content-visibility:auto] [contain-intrinsic-size:0_28px]"
                            >
                                {tag.label}
                            </button>
                        ))}
                    </div>
                </details>
            ))}
        </div>
    );
};

export default TagBrowser;
