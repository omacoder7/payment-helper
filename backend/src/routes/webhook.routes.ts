// HTTP-роут вебхука. Использует express.raw — чтобы сохранить байты тела
// запроса для корректной проверки HMAC-подписи.
import { Router, raw } from "express";
import { z } from "zod";
import { processWebhook } from "../services/webhookService";
import { getRedis } from "../config/redis";

const router = Router();

const payloadSchema = z.object({
  invoiceId: z.string().min(1),
  status: z.enum(["paid", "failed"]),
});

router.post(
  "/webhook",
  raw({ type: "*/*", limit: "1mb" }),
  async (req, res, next) => {
    try {
      const rawBody = (req.body as Buffer).toString("utf8");
      const json = rawBody ? JSON.parse(rawBody) : {};
      const payload = payloadSchema.parse(json);

      const result = await processWebhook(
        {
          signature: req.header("x-signature") ?? undefined,
          timestamp: req.header("x-timestamp") ?? undefined,
          nonce: req.header("x-nonce") ?? undefined,
        },
        payload,
        { redis: getRedis(), rawBody }
      );

      res.status(200).json({
        ok: true,
        alreadyProcessed: result.alreadyProcessed,
        invoiceId: result.invoice.invoiceId,
        status: result.invoice.status,
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
