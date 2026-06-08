process.env.NODE_ENV = "test";
process.env.MONGO_URI = process.env.MONGO_URI ?? "mongodb://127.0.0.1:27017/payments_test";
process.env.REDIS_URL = process.env.REDIS_URL ?? "redis://127.0.0.1:6379";
process.env.WEBHOOK_TIMESTAMP_WINDOW_SEC = "300";
