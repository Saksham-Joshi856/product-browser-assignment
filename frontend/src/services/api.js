import axios from "axios";

const api = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL,
});

export async function getProducts({
    cursor,
    snapshotTime,
    category,
    limit,
}) {
    const params = {};

    if (cursor) {
        params.cursor = cursor;
    }

    if (snapshotTime) {
        params.snapshotTime = snapshotTime;
    }

    if (category) {
        params.category = category;
    }

    if (limit !== undefined) {
        params.limit = limit;
    }

    const response = await api.get("/products", { params });
    return response.data;
}

export async function getHealth() {
    const response = await api.get("/health");
    return response.data;
}
