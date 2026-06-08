import request from "supertest";
import { createApp } from "../src/app";
import { Merchant } from "../src/models/Merchant";
import { startTestInfra, stopTestInfra, resetData } from "./helpers";

const app = createApp();

beforeAll(async () => {
  await startTestInfra();
});
afterAll(async () => {
  await stopTestInfra();
});
beforeEach(async () => {
  await resetData();
  await Merchant.create({ merchantId: "m1", feePercent: "2.5", secret: "s3cr3t" });
});

describe("POST /invoice", () => {
  test("создаёт инвойс и считает комиссию", async () => {
    const res = await request(app)
      .post("/invoice")
      .send({ amount: "100.00", currency: "USD", merchantId: "m1" })
      .expect(201);

    expect(res.body.status).toBe("pending");
    expect(res.body.amountMinor).toBe(10000);
    expect(res.body.feeMinor).toBe(250);
    expect(res.body.amountToReceiveMinor).toBe(9750);
    expect(res.body.amount).toBe("100.00");
    expect(res.body.fee).toBe("2.50");
    expect(res.body.amountToReceive).toBe("97.50");
    expect(typeof res.body.invoiceId).toBe("string");
  });

  test("404, если мерчант не найден", async () => {
    await request(app)
      .post("/invoice")
      .send({ amount: "10", currency: "USD", merchantId: "ghost" })
      .expect(404);
  });

  test("400 при невалидном теле", async () => {
    await request(app)
      .post("/invoice")
      .send({ amount: "abc", currency: "US", merchantId: "" })
      .expect(400);
  });
});

describe("GET /invoice/:id", () => {
  test("возвращает существующий инвойс", async () => {
    const created = await request(app)
      .post("/invoice")
      .send({ amount: "50.00", currency: "USD", merchantId: "m1" })
      .expect(201);

    const res = await request(app).get(`/invoice/${created.body.invoiceId}`).expect(200);
    expect(res.body.invoiceId).toBe(created.body.invoiceId);
    expect(res.body.status).toBe("pending");
  });

  test("404 для несуществующего", async () => {
    await request(app).get("/invoice/does-not-exist").expect(404);
  });
});
