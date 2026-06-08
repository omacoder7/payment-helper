// HTTP-роуты для работы с инвойсами.
import { Router } from "express";
import { z } from "zod";
import { createInvoice, getInvoice } from "../services/invoiceService";
import { fromMinor } from "../services/money";
import { InvoiceDoc } from "../models/Invoice";

const router = Router();

// Сумма принимается строкой ("100.50") или числом. Это позволяет клиенту
// передавать значения без потери точности в JSON.
const createSchema = z.object({
  amount: z.union([z.string().regex(/^\d+(\.\d+)?$/), z.number().nonnegative()]),
  currency: z.string().length(3),
  merchantId: z.string().min(1),
});

function serialize(inv: InvoiceDoc) {
  return {
    invoiceId: inv.invoiceId,
    merchantId: inv.merchantId,
    currency: inv.currency,
    status: inv.status,
    amount: fromMinor(inv.amount, inv.currency),
    fee: fromMinor(inv.fee, inv.currency),
    amountToReceive: fromMinor(inv.amountToReceive, inv.currency),
    amountMinor: inv.amount,
    feeMinor: inv.fee,
    amountToReceiveMinor: inv.amountToReceive,
  };
}

router.post("/invoice", async (req, res, next) => {
  try {
    const body = createSchema.parse(req.body);
    const invoice = await createInvoice(body);
    res.status(201).json(serialize(invoice));
  } catch (err) {
    next(err);
  }
});

router.get("/invoice/:id", async (req, res, next) => {
  try {
    const invoice = await getInvoice(req.params.id);
    res.json(serialize(invoice));
  } catch (err) {
    next(err);
  }
});

export default router;
