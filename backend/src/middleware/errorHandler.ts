// Централизованная обработка ошибок. Преобразует доменные ошибки в HTTP-ответы.
import { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { NotFoundError } from "../services/invoiceService";
import { WebhookError } from "../services/webhookService";

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(400).json({ error: "validation_error", details: err.flatten() });
    return;
  }
  if (err instanceof WebhookError) {
    res.status(err.status).json({ error: err.code, message: err.message });
    return;
  }
  if (err instanceof NotFoundError) {
    res.status(404).json({ error: "not_found", message: err.message });
    return;
  }
  // eslint-disable-next-line no-console
  console.error("Необработанная ошибка:", err);
  res.status(500).json({ error: "internal_error", message: "Внутренняя ошибка сервера" });
};
