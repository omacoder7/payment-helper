// Утилиты для работы с HMAC-SHA256 и безопасного сравнения подписей.
import { createHmac, timingSafeEqual } from "crypto";

// Вычисление HMAC-SHA256 в виде hex-строки.
// Подписывается строка вида `${timestamp}.${rawBody}` — это защищает от
// подмены timestamp независимо от тела запроса.
export function signPayload(secret: string, timestamp: string, rawBody: string): string {
  return createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
}

// Безопасное (константное по времени) сравнение двух hex-строк одинаковой длины.
export function safeEqualHex(a: string, b: string): boolean {
  if (typeof a !== "string" || typeof b !== "string") return false;
  if (a.length !== b.length) return false;
  try {
    return timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
  } catch {
    return false;
  }
}
