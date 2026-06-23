function errorHandler(err, req, res, next) {
    if (res.headersSent) {
        return next(err);
    }

    if (err.statusCode) {
        return res.status(err.statusCode).json({
            message: err.message,
        });
    }

    console.error(err);

    res.status(500).json({
        message: "Internal Server Error",
    });
}

module.exports = errorHandler;
