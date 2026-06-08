import { calculateFee, toMinor, fromMinor } from "../src/services/money";


describe("money", () => {
  test("toMinor/fromMinor корректно конвертируют суммы с 2 знаками", () => {
    expect(toMinor("100.50", "USD")).toBe(10050);
    expect(fromMinor(10050, "USD")).toBe("100.50");
  });

  test("toMinor для JPY (0 знаков)", () => {
    expect(toMinor("1234", "JPY")).toBe(1234);
    expect(fromMinor(1234, "JPY")).toBe("1234");
  });

  test("calculateFee: ровный процент", () => {
    const res = calculateFee(10000, "2.5");
    expect(res.fee).toBe(250);
    expect(res.amountToReceive).toBe(9750);
  });

  test("calculateFee: округление half-up", () => {
    expect(calculateFee(333, "1").fee).toBe(3);
    expect(calculateFee(555, "1").fee).toBe(6);
    expect(calculateFee(250, "1").fee).toBe(3);
  });

  test("calculateFee: 0% и 100%", () => {
    expect(calculateFee(1000, "0")).toEqual({ amount: 1000, fee: 0, amountToReceive: 1000 });
    expect(calculateFee(1000, "100")).toEqual({ amount: 1000, fee: 1000, amountToReceive: 0 });
  });

  test("calculateFee: невалидные значения", () => {
    expect(() => calculateFee(-1, "1")).toThrow();
    expect(() => calculateFee(1.5, "1")).toThrow();
    expect(() => calculateFee(100, "-1")).toThrow();
    expect(() => calculateFee(100, "101")).toThrow();
  });
});
