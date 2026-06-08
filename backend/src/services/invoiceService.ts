// Бизнес-логика создания и получения инвойсов.
import { randomUUID } from "crypto";
import { Merchant } from "../models/Merchant";
import { Invoice, InvoiceDoc } from "../models/Invoice";
import { calculateFee, toMinor } from "./money";

export class NotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NotFoundError";
  }
}

export interface CreateInvoiceInput {
  // Сумма в "человеческом" формате (строка/число), напр. "100.50".
  amount: string | number;
  currency: string;
  merchantId: string;
}

export async function createInvoice(input: CreateInvoiceInput): Promise<InvoiceDoc> {
  const merchant = await Merchant.findOne({ merchantId: input.merchantId }).lean();
  if (!merchant) {
    throw new NotFoundError(`Мерчант не найден: ${input.merchantId}`);
  }

  const currency = input.currency.toUpperCase();
  const amountMinor = toMinor(input.amount, currency);
  const { fee, amountToReceive } = calculateFee(amountMinor, merchant.feePercent);

  const invoice = await Invoice.create({
    invoiceId: randomUUID(),
    merchantId: merchant.merchantId,
    amount: amountMinor,
    currency,
    fee,
    amountToReceive,
    status: "pending",
  });

  return invoice;
}

export async function getInvoice(invoiceId: string): Promise<InvoiceDoc> {
  const invoice = await Invoice.findOne({ invoiceId });
  if (!invoice) {
    throw new NotFoundError(`Инвойс не найден: ${invoiceId}`);
  }
  return invoice;
}
