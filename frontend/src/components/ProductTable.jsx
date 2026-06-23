function formatPrice(price) {
    const numeric = Number(price);
    if (Number.isNaN(numeric)) {
        return price;
    }

    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
    }).format(numeric);
}

function formatDate(dateString) {
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) {
        return dateString;
    }

    return date.toLocaleString();
}

function ProductTable({ products }) {
    if (products.length === 0) {
        return (
            <div className="product-table__empty">
                No products found for the selected filters.
            </div>
        );
    }

    return (
        <div className="product-table__wrapper">
            <table className="product-table">
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>Name</th>
                        <th>Category</th>
                        <th>Price</th>
                        <th>Updated At</th>
                    </tr>
                </thead>
                <tbody>
                    {products.map((product) => (
                        <tr key={product.id}>
                            <td data-label="ID">{product.id}</td>
                            <td data-label="Name">{product.name}</td>
                            <td data-label="Category">{product.category}</td>
                            <td data-label="Price">{formatPrice(product.price)}</td>
                            <td data-label="Updated At">
                                {formatDate(product.updatedAt)}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export default ProductTable;
