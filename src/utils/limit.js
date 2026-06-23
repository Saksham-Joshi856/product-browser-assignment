const DEFAULT_LIMIT = 20;
const MIN_LIMIT = 1;
const MAX_LIMIT = 100;

function parseLimit(limitParam) {
    if (limitParam === undefined || limitParam === "") {
        return DEFAULT_LIMIT;
    }

    const parsed = Number.parseInt(limitParam, 10);

    if (Number.isNaN(parsed)) {
        return DEFAULT_LIMIT;
    }

    if (parsed > MAX_LIMIT) {
        return MAX_LIMIT;
    }

    if (parsed < MIN_LIMIT) {
        return MIN_LIMIT;
    }

    return parsed;
}

module.exports = {
    parseLimit,
    DEFAULT_LIMIT,
    MIN_LIMIT,
    MAX_LIMIT,
};
