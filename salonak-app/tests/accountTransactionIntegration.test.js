import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

vi.mock("electron", () => ({
  app: {
    getPath: () => process.env.SALONAK_LEDGER_TEST_DATA_DIR,
  },
}));

let testDataDirectory;
let database;
let closeDatabase;
let Account;
let AccountTransaction;
let Invoice;
let accountTransactionService;
let accountService;
let migrateAccountTransactions;

beforeAll(async () => {
  testDataDirectory = mkdtempSync(join(tmpdir(), "salonak-ledger-"));
  process.env.SALONAK_LEDGER_TEST_DATA_DIR = testDataDirectory;

  const databaseModule = await import("../electron/config/database.js");
  database = await databaseModule.connectDatabase();
  closeDatabase = databaseModule.closeDatabase;

  ({ Account } = await import("../electron/models/Account.js"));
  ({ AccountTransaction } = await import("../electron/models/AccountTransaction.js"));
  ({ Invoice } = await import("../electron/models/Invoice.js"));
  ({ accountTransactionService } = await import("../electron/services/accountTransactionService.js"));
  ({ accountService } = await import("../electron/services/accountService.js"));
  ({ migrateAccountTransactions } = await import("../electron/migrations/migrate-account-transactions.js"));

  await Account.sync({ force: true });
  await AccountTransaction.sync({ force: true });
  await Invoice.sync({ force: true });
});

afterAll(async () => {
  await closeDatabase();
  rmSync(testDataDirectory, { recursive: true, force: true });
  delete process.env.SALONAK_LEDGER_TEST_DATA_DIR;
});

describe("Account transaction ledger: SQLite integration", () => {
  it("atomically stores positive invoice income, updates balance and records reversal", async () => {
    const account = await Account.create({
      name: "Cash",
      type: "cash",
      balance: 100,
      isActive: true,
    });
    const invoice = {
      id: randomUUID(),
      invoiceNumber: "INV-INTEGRATION-1",
      customerName: "Test Customer",
    };
    const payment = [{ accountId: account.id, amount: 250, method: "cash" }];

    const incomeDatabaseTransaction = await database.transaction();
    await accountTransactionService.recordInvoiceIncome(
      invoice,
      payment,
      incomeDatabaseTransaction,
      `invoice:${invoice.id}:income`,
    );
    // A retry with the same key must not duplicate either the ledger or balance.
    await accountTransactionService.recordInvoiceIncome(
      invoice,
      payment,
      incomeDatabaseTransaction,
      `invoice:${invoice.id}:income`,
    );
    await incomeDatabaseTransaction.commit();

    await account.reload();
    const incomeEntries = await AccountTransaction.findAll({
      where: { referenceId: invoice.id },
      raw: true,
    });

    expect(Number(account.balance)).toBe(350);
    expect(incomeEntries).toHaveLength(1);
    expect(incomeEntries[0].type).toBe("income");
    expect(Number(incomeEntries[0].amount)).toBe(250);
    expect(Number(incomeEntries[0].balanceBefore)).toBe(100);
    expect(Number(incomeEntries[0].balanceAfter)).toBe(350);

    const reversalDatabaseTransaction = await database.transaction();
    await accountTransactionService.recordInvoiceReversal(
      invoice,
      payment,
      reversalDatabaseTransaction,
      `invoice:${invoice.id}:void`,
    );
    await reversalDatabaseTransaction.commit();

    await account.reload();
    const allEntries = await AccountTransaction.findAll({
      where: { referenceId: invoice.id },
      order: [["createdAt", "ASC"]],
      raw: true,
    });

    expect(Number(account.balance)).toBe(100);
    expect(allEntries).toHaveLength(2);
    expect(allEntries[1].type).toBe("expense");
    expect(Number(allEntries[1].amount)).toBe(250);
  });

  it("backfills legacy invoices without changing existing account balances", async () => {
    const account = await Account.create({
      name: "Legacy Cash",
      type: "cash",
      balance: 500,
      isActive: true,
    });
    const invoice = await Invoice.create({
      invoiceNumber: "INV-LEGACY-1",
      items: [{ type: "service", name: "Legacy service", price: 75, quantity: 1 }],
      subtotal: 75,
      total: 75,
      paymentBreakdown: [{ accountId: account.id, amount: 75, method: "cash" }],
      paymentMethod: "cash",
      isDraft: false,
      isVoided: false,
    });

    const backfilledCount = await migrateAccountTransactions();
    const entry = await AccountTransaction.findOne({
      where: {
        referenceId: invoice.id,
        entryKind: "invoice_payment",
      },
      raw: true,
    });

    await account.reload();
    expect(backfilledCount).toBe(1);
    expect(entry.type).toBe("income");
    expect(Number(entry.amount)).toBe(75);
    expect(entry.balanceBefore).toBeNull();
    expect(entry.balanceAfter).toBeNull();
    expect(Number(account.balance)).toBe(500);

    // Running the migration again is idempotent.
    expect(await migrateAccountTransactions()).toBe(0);
  });

  it("stores manual balance edits and resets as atomic positive ledger movements", async () => {
    const account = await Account.create({
      name: "Adjustable Cash",
      type: "cash",
      balance: 100,
      isActive: true,
    });

    await accountService.updateWithBalanceAdjustment(account.id, {
      balance: 175.5,
      adjustmentReason: "Manual increase",
    });
    await accountService.updateWithBalanceAdjustment(account.id, {
      balance: 125.25,
      adjustmentReason: "Manual decrease",
    });
    await accountService.updateWithBalanceAdjustment(account.id, {
      balance: 0,
      adjustmentReason: "Manual reset",
    });

    await account.reload();
    const entries = await AccountTransaction.findAll({
      where: { accountId: account.id, referenceType: "account" },
      order: [["createdAt", "ASC"]],
      raw: true,
    });

    expect(Number(account.balance)).toBe(0);
    expect(entries).toHaveLength(3);
    expect(entries.map((entry) => entry.type)).toEqual(["income", "expense", "expense"]);
    expect(entries.map((entry) => Number(entry.amount))).toEqual([75.5, 50.25, 125.25]);
    expect(entries.map((entry) => Number(entry.balanceAfter))).toEqual([175.5, 125.25, 0]);
    expect(entries[2].entryKind).toBe("balance_reset");
  });

  it("rejects a negative manual balance without changing the stored balance or ledger", async () => {
    const account = await Account.create({
      name: "Protected Cash",
      type: "cash",
      balance: 80,
      isActive: true,
    });

    await expect(accountService.updateWithBalanceAdjustment(account.id, { balance: -1 }))
      .rejects.toThrow("Account balance must be a positive number or zero");

    await account.reload();
    expect(Number(account.balance)).toBe(80);
    expect(await AccountTransaction.count({ where: { accountId: account.id } })).toBe(0);
  });
});
