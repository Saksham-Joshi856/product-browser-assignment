const { InvalidCursorError } = require("../errors/HttpError");

function encodeCursor(data) {
    return Buffer.from(
        JSON.stringify(data)
    ).toString("base64");
}

function decodeCursor(cursor) {
    if (!cursor || typeof cursor !== "string") {
        throw new InvalidCursorError();
    }

    try {
        const json = Buffer.from(cursor, "base64").toString("utf8");
        const data = JSON.parse(json);

        if (
            typeof data !== "object" ||
            data === null ||
            typeof data.id !== "number" ||
            !data.updatedAt
        ) {
            throw new InvalidCursorError();
        }

        return data;
    } catch (error) {
        if (error instanceof InvalidCursorError) {
            throw error;
        }

        throw new InvalidCursorError();
    }
}

module.exports = {
    encodeCursor,
    decodeCursor,
};
