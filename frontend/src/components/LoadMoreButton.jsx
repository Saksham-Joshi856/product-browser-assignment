function LoadMoreButton({ onClick, disabled, hasMore }) {
    if (!hasMore) {
        return (
            <p className="load-more__end">All products loaded.</p>
        );
    }

    return (
        <button
            type="button"
            className="load-more__button"
            onClick={onClick}
            disabled={disabled}
        >
            Load More
        </button>
    );
}

export default LoadMoreButton;
