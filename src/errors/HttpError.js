class HttpError extends Error {
    constructor(statusCode, message) {
        super(message);
        this.statusCode = statusCode;
    }
}

class InvalidCursorError extends HttpError {
    constructor() {
        super(400, "Invalid cursor");
    }
}

module.exports = {
    HttpError,
    InvalidCursorError,
};
