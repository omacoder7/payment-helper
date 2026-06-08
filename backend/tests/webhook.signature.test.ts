import request from "supertest";
import { createApp } from "../src/app";
import { Merchant } from "../src/models/Merchant";
import { Invoice } from "../src/models/Invoice";
import { signPayload } from "../src/utils/hmac";
import { startTestInfra, stopTestInfra, resetData } from "./helpers";
import { randomUUID } from "crypto";

const app = createApp();
const SECRET = "test_secret";

beforeAll(async () => {
  await startTestInfra();
});
afterAll(async () => {
  await stopTestInfra();
});

async function createPendingInvoice() {
  await Merchant.create({ merchantId: "m1", feePercent: "2.5", secret: SECRET });
  const inv = await Invoice.create({
    invoiceId: randomUUID(),
    merchantId: "m1",
    amount: 10000,
    currency: "USD",
    fee: 250,
    amountToReceive: 9750,
    status: "pending",
  });
  return inv;
}

function buildHeaders(rawBody: string, opts?: { ts?: number; nonce?: string; secret?: string }) {
  const ts = String(opts?.ts ?? Math.floor(Date.now() / 1000));
  const nonce = opts?.nonce ?? randomUUID();
  const sig = signPayload(opts?.secret ?? SECRET, ts, rawBody);
  return { "x-signature": sig, "x-timestamp": ts, "x-nonce": nonce };
}

beforeEach(async () => {
  await resetData();
});

describe("Webhook signature/timestamp/nonce", () => {
  test("успешно принимает валидный запрос", async () => {
    const inv = await createPendingInvoice();
    const body = JSON.stringify({ invoiceId: inv.invoiceId, status: "paid" });
    const headers = buildHeaders(body);

    const res = await request(app)
      .post("/webhook")
      .set(headers)
      .set("content-type", "application/json")
      .send(body)
      .expect(200);

    expect(res.body.status).toBe("paid");
    expect(res.body.alreadyProcessed).toBe(false);
  });

  test("отклоняет неверную подпись", async () => {
    const inv = await createPendingInvoice();
    const body = JSON.stringify({ invoiceId: inv.invoiceId, status: "paid" });
    const headers = buildHeaders(body, { secret: "wrong_secret" });

    await request(app)
      .post("/webhook")
      .set(headers)
      .set("content-type", "application/json")
      .send(body)
      .expect(401);
  });

  test("отклоняет устаревший timestamp", async () => {
    const inv = await createPendingInvoice();
    const body = JSON.stringify({ invoiceId: inv.invoiceId, status: "paid" });
    const headers = buildHeaders(body, { ts: Math.floor(Date.now() / 1000) - 10_000 });

    await request(app)
      .post("/webhook")
      .set(headers)
      .set("content-type", "application/json")
      .send(body)
      .expect(410);
  });

  test("отклоняет повторное использование nonce", async () => {
    const inv = await createPendingInvoice();
    const body = JSON.stringify({ invoiceId: inv.invoiceId, status: "paid" });
    const nonce = randomUUID();
    const headers = buildHeaders(body, { nonce });

    await request(app)
      .post("/webhook")
      .set(headers)
      .set("content-type", "application/json")
      .send(body)
      .expect(200);

    const body2 = JSON.stringify({ invoiceId: inv.invoiceId, status: "paid" });
    const headers2 = buildHeaders(body2, { nonce });
    await request(app)
      .post("/webhook")
      .set(headers2)
      .set("content-type", "application/json")
      .send(body2)
      .expect(409);
  });

  test("400 без обязательных заголовков", async () => {
    const inv = await createPendingInvoice();
    const body = JSON.stringify({ invoiceId: inv.invoiceId, status: "paid" });
    await request(app)
      .post("/webhook")
      .set("content-type", "application/json")
      .send(body)
      .expect(400);
  });
});
