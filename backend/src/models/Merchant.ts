// Модель мерчанта. Хранит идентификатор, процент комиссии и секрет для HMAC.
import { Schema, model, InferSchemaType, Model } from "mongoose";

const merchantSchema = new Schema(
  {
    // Публичный идентификатор мерчанта (используется во входящих запросах).
    merchantId: { type: String, required: true, unique: true, index: true },
    // Процент комиссии (например, 2.5 = 2.5%). Хранится как строка для точности.
    feePercent: { type: String, required: true },
    // Секрет для проверки HMAC-подписи вебхуков. В реальном проекте — в KMS.
    secret: { type: String, required: true },
  },
  { timestamps: true }
);

export type MerchantDoc = InferSchemaType<typeof merchantSchema>;
export const Merchant: Model<MerchantDoc> = model<MerchantDoc>("Merchant", merchantSchema);
