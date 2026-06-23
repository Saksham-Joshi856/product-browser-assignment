const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const categories = [
    "Electronics",
    "Books",
    "Fashion",
    "Sports",
    "Home",
    "Beauty",
    "Toys",
    "Automotive",
];

const adjectives = [
    "Premium",
    "Smart",
    "Wireless",
    "Portable",
    "Modern",
    "Advanced",
    "Classic",
    "Ultra",
];

const items = [
    "Keyboard",
    "Mouse",
    "Monitor",
    "Shoes",
    "Book",
    "Watch",
    "Bag",
    "Speaker",
    "Headphones",
    "Bottle",
];

const TOTAL_PRODUCTS = 200000;
const BATCH_SIZE = 10000;

function randomProductName() {
    const adjective =
        adjectives[Math.floor(Math.random() * adjectives.length)];

    const item =
        items[Math.floor(Math.random() * items.length)];

    return `${adjective} ${item}`;
}

function randomCategory() {
    return categories[
        Math.floor(Math.random() * categories.length)
    ];
}

function randomPrice() {
    return Number(
        (Math.random() * 5000 + 10).toFixed(2)
    );
}

function randomDateWithinLastYear() {
    const now = new Date();

    const daysAgo = Math.floor(Math.random() * 365);

    return new Date(
        now.getTime() -
        daysAgo * 24 * 60 * 60 * 1000
    );
}

async function seed() {
    console.log("Seeding started...");

    for (
        let batchStart = 0;
        batchStart < TOTAL_PRODUCTS;
        batchStart += BATCH_SIZE
    ) {
        const products = [];

        for (let i = 0; i < BATCH_SIZE; i++) {
            const createdAt = randomDateWithinLastYear();

            products.push({
                name: randomProductName(),
                category: randomCategory(),
                price: randomPrice(),
                createdAt,
                updatedAt: createdAt,
            });
        }

        await prisma.product.createMany({
            data: products,
        });

        console.log(
            `Inserted ${Math.min(
                batchStart + BATCH_SIZE,
                TOTAL_PRODUCTS
            )
            } products`
        );
    }

    console.log("Seeding completed.");
}

seed()
    .catch(console.error)
    .finally(async () => {
        await prisma.$disconnect();
    });