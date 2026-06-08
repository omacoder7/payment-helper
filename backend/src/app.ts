// Сборка Express-приложения. Вынесено отдельно, чтобы переиспользовать в тестах.
import express from "express";
import invoiceRoutes from "./routes/invoice.routes";
import webhookRoutes from "./routes/webhook.routes";
import { errorHandler } from "./middleware/errorHandler";

export function createApp() {
  const app = express();

  // ВАЖНО: webhook-роуты регистрируем ДО express.json(), потому что они
  // используют собственный raw-парсер для сохранения сырого тела запроса.
  app.use(webhookRoutes);

  app.use(express.json({ limit: "1mb" }));

  app.get("/health", (_req, res) => res.json({ ok: true }));
  app.use(invoiceRoutes);

  app.use(errorHandler);
  return app;
}
