import { useCallback, useEffect, useState } from "react";

import CategoryFilter from "../components/CategoryFilter";
import LoadMoreButton from "../components/LoadMoreButton";
import ProductTable from "../components/ProductTable";
import { getProducts } from "../services/api";

const PAGE_LIMIT = 20;

function getErrorMessage(error) {
    if (error.response?.data?.message) {
        return error.response.data.message;
    }

    if (error.message) {
        return error.message;
    }

    return "Something went wrong while loading products. Please try again.";
}

function ProductBrowser() {
    const [products, setProducts] = useState([]);
    const [nextCursor, setNextCursor] = useState(null);
    const [snapshotTime, setSnapshotTime] = useState(null);
    const [queryTimeMs, setQueryTimeMs] = useState(null);
    const [selectedCategory, setSelectedCategory] = useState("All");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const fetchProducts = useCallback(
        async ({ cursor, snapshot, category, append = false }) => {
            setLoading(true);
            setError(null);

            try {
                const apiCategory =
                    category && category !== "All" ? category : undefined;

                const data = await getProducts({
                    cursor,
                    snapshotTime: snapshot,
                    category: apiCategory,
                    limit: PAGE_LIMIT,
                });

                setProducts((current) =>
                    append ? [...current, ...data.products] : data.products
                );
                setNextCursor(data.nextCursor);
                setSnapshotTime(data.snapshotTime);
                setQueryTimeMs(data.queryTimeMs);
            } catch (requestError) {
                setError(getErrorMessage(requestError));

                if (!append) {
                    setProducts([]);
                    setNextCursor(null);
                    setSnapshotTime(null);
                    setQueryTimeMs(null);
                }
            } finally {
                setLoading(false);
            }
        },
        []
    );

    useEffect(() => {
        fetchProducts({ category: "All" });
    }, [fetchProducts]);

    const handleCategoryChange = (category) => {
        setSelectedCategory(category);
        setProducts([]);
        setNextCursor(null);
        setSnapshotTime(null);
        setQueryTimeMs(null);
        fetchProducts({ category });
    };

    const handleLoadMore = () => {
        if (!nextCursor || !snapshotTime) {
            return;
        }

        fetchProducts({
            cursor: nextCursor,
            snapshot: snapshotTime,
            category: selectedCategory,
            append: true,
        });
    };

    return (
        <div className="product-browser">
            <header className="product-browser__header">
                <div>
                    <h1>Product Browser</h1>
                    <p className="product-browser__subtitle">
                        Cursor-paginated catalog backed by the product API.
                    </p>
                </div>

                <div className="product-browser__meta">
                    {queryTimeMs !== null && (
                        <span className="product-browser__query-time">
                            Query Time: {queryTimeMs} ms
                        </span>
                    )}
                    {snapshotTime && (
                        <span className="product-browser__snapshot">
                            Snapshot: {new Date(snapshotTime).toLocaleString()}
                        </span>
                    )}
                </div>
            </header>

            <section className="product-browser__controls">
                <CategoryFilter
                    selectedCategory={selectedCategory}
                    onCategoryChange={handleCategoryChange}
                    disabled={loading}
                />

                <div className="product-browser__stats">
                    <span>{products.length} products loaded</span>
                </div>
            </section>

            {error && (
                <div className="product-browser__error" role="alert">
                    {error}
                </div>
            )}

            {loading && (
                <div className="product-browser__loading">
                    Loading products...
                </div>
            )}

            <ProductTable products={products} />

            <div className="product-browser__actions">
                <LoadMoreButton
                    onClick={handleLoadMore}
                    disabled={loading || !nextCursor}
                    hasMore={Boolean(nextCursor)}
                />
            </div>
        </div>
    );
}

export default ProductBrowser;
