// Создание тестового мерчанта для локальной разработки.
import "dotenv/config";
import { connectMongo, disconnectMongo } from "../config/db";
import { Merchant } from "../models/Merchant";

async function main() {
  await connectMongo();
  const merchantId = process.env.SEED_MERCHANT_ID ?? "merchant_demo";
  const secret = process.env.SEED_MERCHANT_SECRET ?? "super_secret_change_me";
  const feePercent = process.env.SEED_MERCHANT_FEE_PERCENT ?? "2.5";

  const res = await Merchant.findOneAndUpdate(
    { merchantId },
    { $set: { merchantId, secret, feePercent } },
    { upsert: true, new: true }
  );
  // eslint-disable-next-line no-console
  console.log("Мерчант создан/обновлён:", {
    merchantId: res.merchantId,
    feePercent: res.feePercent,
  });
  await disconnectMongo();
}

main().catch(async (err) => {
  // eslint-disable-next-line no-console
  console.error("Ошибка сидирования:", err);
  await disconnectMongo();
  process.exit(1);
});
