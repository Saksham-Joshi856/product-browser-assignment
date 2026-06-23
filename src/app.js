const express = require("express");
const cors = require("cors");

const productRoutes =
    require("./routes/productRoutes");

const { getHealth } =
    require("./controllers/healthController");

const errorHandler =
    require("./middleware/errorHandler");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/health", getHealth);

app.use("/products", productRoutes);

app.use(errorHandler);

module.exports = app;
