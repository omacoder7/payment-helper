// Инициализация Redis-клиента. В тестах подменяется на ioredis-mock.
import IORedis, { Redis } from "ioredis";
import { env } from "./env";

let client: Redis | null = null;

export function getRedis(): Redis {
  if (!client) {
    client = new IORedis(env.REDIS_URL, {
      lazyConnect: false,
      maxRetriesPerRequest: 3,
    });
  }
  return client;
}

// Подмена клиента (используется в тестах для ioredis-mock).
export function setRedis(instance: Redis): void {
  client = instance;
}

export async function closeRedis(): Promise<void> {
  if (client) {
    await client.quit().catch(() => undefined);
    client = null;
  }
}
