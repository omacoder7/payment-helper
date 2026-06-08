// Распределённая блокировка на Redis.
// Используется для сериализации обработки одного и того же invoiceId
// при одновременном поступлении нескольких вебхуков.
import { randomUUID } from "crypto";
import type { Redis } from "ioredis";

// Lua-скрипт безопасно снимает блокировку только если значение совпадает
// с токеном владельца — иначе можно случайно снять чужой lock после таймаута.
const RELEASE_SCRIPT = `
if redis.call("GET", KEYS[1]) == ARGV[1] then
  return redis.call("DEL", KEYS[1])
else
  return 0
end
`;

export interface ReleaseFn {
  (): Promise<void>;
}

// Попытка захватить блокировку. Возвращает функцию release или null, если
// блокировка уже занята другим обработчиком.
export async function acquireLock(
  redis: Redis,
  key: string,
  ttlMs: number = 5000
): Promise<ReleaseFn | null> {
  const token = randomUUID();
  const res = await redis.set(key, token, "PX", ttlMs, "NX");
  if (res !== "OK") return null;
  return async () => {
    try {
      await redis.eval(RELEASE_SCRIPT, 1, key, token);
    } catch {
      // Игнорируем — блокировка всё равно истечёт по TTL.
    }
  };
}
