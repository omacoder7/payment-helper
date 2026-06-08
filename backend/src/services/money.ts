// Утилиты для точных денежных вычислений.
// Никогда не используем обычные JS-float для денег: всё считаем в минорных
// единицах валюты (копейки/центы) через big.js.
import Big from "big.js";

// Округление "половина вверх" (банковский стандарт для большинства витрин).
Big.RM = Big.roundHalfUp;

// Карта количества десятичных разрядов в минорной единице. Расширяется по
// необходимости. JPY, KRW — 0 знаков, BHD — 3 и т.д.
const CURRENCY_DECIMALS: Record<string, number> = {
  RUB: 2,
  USD: 2,
  EUR: 2,
  GBP: 2,
  JPY: 0,
  KRW: 0,
  BHD: 3,
};

export function decimalsFor(currency: string): number {
  const d = CURRENCY_DECIMALS[currency.toUpperCase()];
  if (d === undefined) {
    // По умолчанию 2 знака — наиболее частый случай.
    return 2;
  }
  return d;
}

// Преобразование "человеческой" суммы (например, "100.50") в минорные единицы.
export function toMinor(amount: string | number, currency: string): number {
  const decimals = decimalsFor(currency);
  const big = new Big(amount).times(new Big(10).pow(decimals));
  // После умножения на 10^decimals результат должен быть целым.
  // Округляем на случай артефактов представления.
  return Number(big.round(0, Big.roundHalfUp).toString());
}

// Обратное преобразование (для ответов API/логов).
export function fromMinor(minor: number, currency: string): string {
  const decimals = decimalsFor(currency);
  return new Big(minor).div(new Big(10).pow(decimals)).toFixed(decimals);
}

export interface FeeCalculation {
  amount: number; // минорные единицы
  fee: number; // минорные единицы
  amountToReceive: number; // минорные единицы
}

// Расчёт комиссии и суммы к зачислению.
// amountMinor — сумма платежа в минорных единицах (целое).
// feePercent  — процент комиссии (строка, например "2.5").
export function calculateFee(amountMinor: number, feePercent: string | number): FeeCalculation {
  if (!Number.isInteger(amountMinor) || amountMinor < 0) {
    throw new Error("amountMinor должен быть неотрицательным целым числом");
  }
  const percent = new Big(feePercent);
  if (percent.lt(0) || percent.gt(100)) {
    throw new Error("feePercent должен быть в диапазоне [0, 100]");
  }
  const feeBig = new Big(amountMinor).times(percent).div(100).round(0, Big.roundHalfUp);
  const fee = Number(feeBig.toString());
  const amountToReceive = amountMinor - fee;
  return { amount: amountMinor, fee, amountToReceive };
}
