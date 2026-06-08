// Обработка вебхука платёжной системы.
// Покрывает: проверку подписи, окно timestamp, защиту от повторов через
// nonce в Redis и идемпотентное обновление статуса инвойса под блокировкой.
import type { Redis } from "ioredis";
import { Merchant } from "../models/Merchant";
import { Invoice, InvoiceDoc, InvoiceStatus } from "../models/Invoice";
import { signPayload, safeEqualHex } from "../utils/hmac";
import { acquireLock } from "./locks";
import { env } from "../config/env";

export class WebhookError extends Error {
  constructor(public status: number, message: string, public code: string) {
    super(message);
    this.name = "WebhookError";
  }
}

export interface WebhookHeaders {
  signature?: string;
  timestamp?: string;
  nonce?: string;
}

export interface WebhookPayload {
  invoiceId: string;
  status: InvoiceStatus;
}

export interface WebhookContext {
  redis: Redis;
  rawBody: string;
}

const NONCE_PREFIX = "nonce";
const LOCK_PREFIX = "lock:invoice";

// Основная функция: возвращает обновлённый инвойс. При повторной доставке
// уже финализированного инвойса возвращает текущее состояние без изменений.
export async function processWebhook(
  headers: WebhookHeaders,
  payload: WebhookPayload,
  ctx: WebhookContext
): Promise<{ invoice: InvoiceDoc; alreadyProcessed: boolean }> {
  // 1. Базовая проверка заголовков.
  if (!headers.signature || !headers.timestamp || !headers.nonce) {
    throw new WebhookError(400, "Отсутствуют обязательные заголовки вебхука", "missing_headers");
  }
  if (!payload?.invoiceId || (payload.status !== "paid" && payload.status !== "failed")) {
    throw new WebhookError(400, "Некорректное тело вебхука", "invalid_body");
  }

  // 2. Проверка окна timestamp — защита от replay атак.
  const ts = Number(headers.timestamp);
  if (!Number.isFinite(ts)) {
    throw new WebhookError(400, "Некорректный X-Timestamp", "invalid_timestamp");
  }
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - ts) > env.WEBHOOK_TIMESTAMP_WINDOW_SEC) {
    throw new WebhookError(410, "Срок действия запроса истёк", "timestamp_expired");
  }

  // 3. Находим инвойс — он нужен, чтобы знать merchantId и его секрет.
  const invoice = await Invoice.findOne({ invoiceId: payload.invoiceId });
  if (!invoice) {
    throw new WebhookError(404, "Инвойс не найден", "invoice_not_found");
  }
  const merchant = await Merchant.findOne({ merchantId: invoice.merchantId }).lean();
  if (!merchant) {
    throw new WebhookError(404, "Мерчант не найден", "merchant_not_found");
  }

  // 4. Проверка HMAC-подписи. Используем сырое тело запроса.
  const expected = signPayload(merchant.secret, headers.timestamp, ctx.rawBody);
  if (!safeEqualHex(expected, headers.signature)) {
    throw new WebhookError(401, "Подпись недействительна", "invalid_signature");
  }

  // 5. Проверка уникальности nonce. SET NX EX гарантирует атомарность.
  // TTL = окно валидности + запас, чтобы повтор внутри окна был отклонён.
  const nonceKey = `${NONCE_PREFIX}:${merchant.merchantId}:${headers.nonce}`;
  const nonceTtl = env.WEBHOOK_TIMESTAMP_WINDOW_SEC * 2;
  const nonceSet = await ctx.redis.set(nonceKey, "1", "EX", nonceTtl, "NX");
  if (nonceSet !== "OK") {
    throw new WebhookError(409, "Nonce уже использован (повтор запроса)", "nonce_replay");
  }

  // 6. Захватываем распределённую блокировку по invoiceId — это сериализует
  // конкурентные доставки и предотвращает гонки.
  const lockKey = `${LOCK_PREFIX}:${invoice.invoiceId}`;
  const release = await acquireLock(ctx.redis, lockKey, 5000);
  if (!release) {
    // Кто-то уже обрабатывает этот инвойс. Возвращаем 409, отправитель
    // повторит попытку — и тогда сработает идемпотентная ветка ниже.
    throw new WebhookError(409, "Инвойс уже обрабатывается", "locked");
  }

  try {
    // 7. Перечитываем инвойс под блокировкой (актуальное состояние).
    const fresh = await Invoice.findOne({ invoiceId: invoice.invoiceId });
    if (!fresh) {
      throw new WebhookError(404, "Инвойс не найден", "invoice_not_found");
    }

    // Идемпотентность: тот же терминальный статус — просто возвращаем как есть.
    if (fresh.status === payload.status) {
      return { invoice: fresh, alreadyProcessed: true };
    }

    // Запрещены переходы из терминального состояния. Единственный валидный
    // переход — из pending в paid/failed.
    if (fresh.status !== "pending") {
      throw new WebhookError(
        409,
        `Невозможно сменить статус с "${fresh.status}" на "${payload.status}"`,
        "invalid_status_transition"
      );
    }

    // Атомарное условное обновление: применяется только если статус всё ещё pending.
    const update =
      payload.status === "paid"
        ? { $set: { status: "paid" as const, paidAt: new Date() } }
        : { $set: { status: "failed" as const, failedAt: new Date() } };

    const updated = await Invoice.findOneAndUpdate(
      { invoiceId: fresh.invoiceId, status: "pending" },
      update,
      { new: true }
    );

    if (!updated) {
      // Кто-то опередил нас между чтением и записью. Возвращаем актуальное.
      const current = await Invoice.findOne({ invoiceId: fresh.invoiceId });
      return { invoice: current!, alreadyProcessed: true };
    }

    return { invoice: updated, alreadyProcessed: false };
  } finally {
    await release();
  }
}
