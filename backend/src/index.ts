// Точка входа: подключаемся к БД/Redis и поднимаем HTTP-сервер.
import { createApp } from "./app";
import { connectMongo } from "./config/db";
import { getRedis } from "./config/redis";
import { env } from "./config/env";

async function main() {
  await connectMongo();
  // Инициализируем Redis-клиент сразу, чтобы поймать ошибки подключения на старте.
  getRedis();
  const app = createApp();
  app.listen(env.PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`Сервис платежей запущен на порту ${env.PORT}`);
  });
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error("Не удалось запустить приложение:", err);
  process.exit(1);
});
