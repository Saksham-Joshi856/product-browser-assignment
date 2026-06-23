const { performance } = require("node:perf_hooks");

const prisma = require("../prisma");

const {
    encodeCursor,
    decodeCursor,
} = require("../utils/cursor");

const { parseLimit } = require("../utils/limit");

async function getProducts({
    cursor,
    snapshotTime,
    category,
    limit,
}) {
    const effectiveSnapshot =
        snapshotTime || new Date().toISOString();

    const pageSize = parseLimit(limit);

    const where = {
        updatedAt: {
            lte: new Date(effectiveSnapshot),
        },
    };

    if (category) {
        where.category = category;
    }

    if (cursor) {
        const decoded = decodeCursor(cursor);

        where.OR = [
            {
                updatedAt: {
                    lt: new Date(decoded.updatedAt),
                },
            },
            {
                updatedAt: new Date(decoded.updatedAt),
                id: {
                    lt: decoded.id,
                },
            },
        ];
    }

    const queryStart = performance.now();

    const products = await prisma.product.findMany({
        where,

        take: pageSize,

        orderBy: [
            {
                updatedAt: "desc",
            },
            {
                id: "desc",
            },
        ],
    });

    const queryTimeMs = Math.round(performance.now() - queryStart);

    let nextCursor = null;

    if (products.length > 0) {
        const last =
            products[products.length - 1];

        nextCursor = encodeCursor({
            id: last.id,
            updatedAt: last.updatedAt,
        });
    }

    return {
        products,
        nextCursor,
        snapshotTime: effectiveSnapshot,
        queryTimeMs,
    };
}

module.exports = {
    getProducts,
};
