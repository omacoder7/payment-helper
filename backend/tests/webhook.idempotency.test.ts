import request from "supertest";
import { randomUUID } from "crypto";
import { createApp } from "../src/app";
import { Merchant } from "../src/models/Merchant";
import { Invoice } from "../src/models/Invoice";
import { signPayload } from "../src/utils/hmac";
import { startTestInfra, stopTestInfra, resetData } from "./helpers";

const app = createApp();
const SECRET = "idem_secret";

beforeAll(async () => {
  await startTestInfra();
});
afterAll(async () => {
  await stopTestInfra();
});
beforeEach(async () => {
  await resetData();
  await Merchant.create({ merchantId: "m1", feePercent: "2.5", secret: SECRET });
});

async function createInvoice() {
  return Invoice.create({
    invoiceId: randomUUID(),
    merchantId: "m1",
    amount: 10000,
    currency: "USD",
    fee: 250,
    amountToReceive: 9750,
    status: "pending",
  });
}

function send(invoiceId: string, status: "paid" | "failed") {
  const body = JSON.stringify({ invoiceId, status });
  const ts = String(Math.floor(Date.now() / 1000));
  const nonce = randomUUID();
  const sig = signPayload(SECRET, ts, body);
  return request(app)
    .post("/webhook")
    .set("x-signature", sig)
    .set("x-timestamp", ts)
    .set("x-nonce", nonce)
    .set("content-type", "application/json")
    .send(body);
}

describe("Идемпотентность вебхука", () => {
  test("повторная доставка paid возвращает alreadyProcessed=true и не меняет инвойс", async () => {
    const inv = await createInvoice();
    const first = await send(inv.invoiceId, "paid").expect(200);
    expect(first.body.alreadyProcessed).toBe(false);

    const second = await send(inv.invoiceId, "paid").expect(200);
    expect(second.body.alreadyProcessed).toBe(true);

    const inDb = await Invoice.findOne({ invoiceId: inv.invoiceId });
    expect(inDb?.status).toBe("paid");
    expect(inDb?.paidAt).toBeTruthy();
  });

  test("параллельные доставки paid: ровно один переход pending->paid", async () => {
    const inv = await createInvoice();
    const results = await Promise.allSettled([
      send(inv.invoiceId, "paid"),
      send(inv.invoiceId, "paid"),
      send(inv.invoiceId, "paid"),
    ]);

    const ok = results.filter(
      (r) => r.status === "fulfilled" && (r as PromiseFulfilledResult<request.Response>).value.status === 200
    ) as PromiseFulfilledResult<request.Response>[];

    const fresh = ok.filter((r) => r.value.body.alreadyProcessed === false);
    expect(fresh.length).toBe(1);

    const inDb = await Invoice.findOne({ invoiceId: inv.invoiceId });
    expect(inDb?.status).toBe("paid");
  });

  test("после paid нельзя перевести в failed", async () => {
    const inv = await createInvoice();
    await send(inv.invoiceId, "paid").expect(200);
    await send(inv.invoiceId, "failed").expect(409);

    const inDb = await Invoice.findOne({ invoiceId: inv.invoiceId });
    expect(inDb?.status).toBe("paid");
  });
});
