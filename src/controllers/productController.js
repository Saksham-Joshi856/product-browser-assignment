const productService =
    require("../services/productService");

async function getProducts(req, res) {
    const result =
        await productService.getProducts({
            cursor: req.query.cursor,
            snapshotTime:
                req.query.snapshotTime,
            category:
                req.query.category,
            limit: req.query.limit,
        });

    res.json(result);
}

module.exports = {
    getProducts,
};
