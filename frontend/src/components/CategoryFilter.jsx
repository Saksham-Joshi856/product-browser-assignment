const CATEGORIES = [
    "All",
    "Electronics",
    "Books",
    "Fashion",
    "Sports",
    "Home",
    "Beauty",
    "Toys",
    "Automotive",
];

function CategoryFilter({
    selectedCategory,
    onCategoryChange,
    disabled,
}) {
    return (
        <div className="category-filter">
            <label htmlFor="category-select" className="category-filter__label">
                Category
            </label>
            <select
                id="category-select"
                className="category-filter__select"
                value={selectedCategory}
                onChange={(event) => onCategoryChange(event.target.value)}
                disabled={disabled}
            >
                {CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                        {category}
                    </option>
                ))}
            </select>
        </div>
    );
}

export default CategoryFilter;
