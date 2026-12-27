import { describe, expect, it } from "vitest";
import { groupPaymentsByAccount, toInclusiveEndDate } from "../electron/utils/accountTransaction.js";

describe("Account transaction ledger: invoice payment grouping", () => {
  it("keeps invoice transaction amounts positive", () => {
    const result = groupPaymentsByAccount([
      { accountId: "cash-account", amount: 250, method: "cash" },
    ]);

    expect(result).toEqual([
      {
        accountId: "cash-account",
        amount: 250,
        methods: ["cash"],
      },
    ]);
  });

  it("creates separate movements for split payments", () => {
    const result = groupPaymentsByAccount([
      { accountId: "cash-account", amount: 100, method: "cash" },
      { accountId: "bank-account", amount: 150, method: "bank" },
    ]);

    expect(result).toHaveLength(2);
    expect(result.map((payment) => payment.amount)).toEqual([100, 150]);
  });

  it("aggregates repeated splits for the same account", () => {
    const result = groupPaymentsByAccount([
      { accountId: "cash-account", amount: 100.1, method: "cash" },
      { accountId: "cash-account", amount: 49.9, method: "card" },
    ]);

    expect(result).toEqual([
      {
        accountId: "cash-account",
        amount: 150,
        methods: ["cash", "card"],
      },
    ]);
  });

  it("ignores invalid, missing and non-positive movements", () => {
    const result = groupPaymentsByAccount([
      { accountId: "", amount: 100, method: "cash" },
      { accountId: "cash-account", amount: -20, method: "cash" },
      { accountId: "cash-account", amount: 0, method: "cash" },
      { accountId: "cash-account", amount: "not-a-number", method: "cash" },
    ]);

    expect(result).toEqual([]);
  });

  it("includes the complete selected end date", () => {
    const endDate = toInclusiveEndDate("2026-07-23");

    expect(endDate.getHours()).toBe(23);
    expect(endDate.getMinutes()).toBe(59);
    expect(endDate.getSeconds()).toBe(59);
    expect(endDate.getMilliseconds()).toBe(999);
  });
});
