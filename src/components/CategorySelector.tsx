import React from 'react';
import Select from 'react-select';

interface CategorySelectorProps {
    selectedCategories: string[];
    setSelectedCategories: (categories: string[]) => void;
    /** Passed in rather than imported, so the adult category disappears with the gate. */
    categories: string[];
}

const CategorySelector: React.FC<CategorySelectorProps> = ({
    selectedCategories,
    setSelectedCategories,
    categories
}) => {
    const options = categories.map(category => ({
        value: category,
        label: category
    }));

    return (
        <div className="mb-4">
            <label htmlFor="category-select" className="block text-sm font-medium text-gray-700 mb-1">
                Select Categories
            </label>
            <Select
                inputId="category-select"
                isMulti
                options={options}
                value={selectedCategories.map(c => ({ value: c, label: c }))}
                onChange={(selected) =>
                    setSelectedCategories(selected.map(option => option.value))
                }
                className="basic-multi-select"
                classNamePrefix="select"
            />
        </div>
    );
};

export default CategorySelector;