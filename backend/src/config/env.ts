// Загрузка и валидация переменных окружения.
// Все настройки приложения собираются в одном месте, чтобы избежать прямых
// обращений к process.env по всему коду.
import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  MONGO_URI: z.string().min(1, "MONGO_URI обязателен"),
  REDIS_URL: z.string().min(1, "REDIS_URL обязателен"),
  WEBHOOK_TIMESTAMP_WINDOW_SEC: z.coerce.number().int().positive().default(300),
  NODE_ENV: z.string().default("development"),
});

// В тестовом окружении переменные подменяются через tests/setup.ts.
const parsed = schema.safeParse(process.env);

if (!parsed.success && process.env.NODE_ENV !== "test") {
  // Если конфигурация некорректна — приложение не должно стартовать.
  // eslint-disable-next-line no-console
  console.error("Ошибка конфигурации окружения:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.success
  ? parsed.data
  : {
      PORT: 3000,
      MONGO_URI: "mongodb://127.0.0.1:27017/payments_test",
      REDIS_URL: "redis://127.0.0.1:6379",
      WEBHOOK_TIMESTAMP_WINDOW_SEC: 300,
      NODE_ENV: "test",
    };
