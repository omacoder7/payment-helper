// Модель инвойса. Все денежные поля хранятся в минорных единицах валюты
// (например, копейки для RUB, центы для USD) как целые числа.
import { Schema, model, InferSchemaType, Model } from "mongoose";

export type InvoiceStatus = "pending" | "paid" | "failed";

const invoiceSchema = new Schema(
  {
    invoiceId: { type: String, required: true, unique: true, index: true },
    merchantId: { type: String, required: true, index: true },
    // Сумма к оплате в минорных единицах.
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, uppercase: true, minlength: 3, maxlength: 3 },
    // Комиссия в минорных единицах.
    fee: { type: Number, required: true, min: 0 },
    // Сумма к зачислению мерчанту (amount - fee) в минорных единицах.
    amountToReceive: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ["pending", "paid", "failed"],
      default: "pending",
      required: true,
      index: true,
    },
    paidAt: { type: Date, required: false },
    failedAt: { type: Date, required: false },
  },
  { timestamps: true }
);

export type InvoiceDoc = InferSchemaType<typeof invoiceSchema>;
export const Invoice: Model<InvoiceDoc> = model<InvoiceDoc>("Invoice", invoiceSchema);
