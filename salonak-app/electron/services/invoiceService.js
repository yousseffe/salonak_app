import { Op, Sequelize } from "sequelize";
import { Invoice } from "../models/Invoice.js";
import { Account } from "../models/Account.js";
import { BaseService } from "./BaseService.js";
import { customerService } from "./customerService.js";
import { productService } from "./productService.js";
import { settingsService } from "./settingsService.js";
import commissionService from "./commissionService.js";
import { accountTransactionService } from "./accountTransactionService.js";
import { APIError } from "../ipc/utils/errorHandler.js";
import { getDatabase } from "../config/database.js";

import http from "http";
import fs from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { app } from "electron";
import { buildThermalReceiptHtml } from "../print/thermalPrint.js";

function formatLocalDateOnly(value) {
  const date = value instanceof Date ? value : new Date(value);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function validatePaymentBreakdown(payment, total) {
  if (!payment?.breakdown || payment.breakdown.length === 0) {
    throw new APIError("Payment information is required", 400);
  }

  for (const paymentItem of payment.breakdown) {
    const amount = Number(paymentItem.amount);
    if (!paymentItem.accountId) {
      throw new APIError("Every payment must be linked to an account", 400);
    }
    if (!Number.isFinite(amount) || amount < 0) {
      throw new APIError("Payment amounts must be valid non-negative values", 400);
    }
  }

  const paymentTotal = payment.breakdown.reduce((sum, item) => sum + Number(item.amount), 0);
  if (Math.abs(paymentTotal - total) > 0.01) {
    throw new APIError(`Payment total (${paymentTotal}) does not match invoice total (${total})`, 400);
  }
}

class InvoiceService extends BaseService {
  constructor() {
    super(Invoice);
  }

  /**
   * Create a new invoice with multi-payment support
   * Handles account balance updates and thermal receipt generation
   */
  async create(data) {
    const {
      customerId,
      customerName,
      customerPhone,
      customerDateOfBirth,
      items,
      discount,
      payment, // { total, breakdown: [{ method, amount, accountId }] }
      notes,
    } = data;

    // Validate items
    if (!items || items.length === 0) {
      throw new APIError("Invoice must contain at least one item", 400);
    }

    // Calculate totals
    const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

    let discountAmount = 0;
    if (discount) {
      discountAmount = discount.type === "percentage" ? (subtotal * discount.value) / 100 : discount.value;
    }

    const total = subtotal - discountAmount;
    if (!Number.isFinite(total) || total < 0) {
      throw new APIError("Invoice total cannot be negative", 400);
    }

    validatePaymentBreakdown(payment, total);

    // Validate all accounts exist
    for (const paymentItem of payment.breakdown) {
      const account = await Account.findByPk(paymentItem.accountId);
      if (!account) {
        throw new APIError(`Account ${paymentItem.accountId} not found`, 404);
      }
    }

    // ==========================================
    // PREPARE ITEM SNAPSHOTS
    // ==========================================
    // Fetch active employees (Optimization: could cache this)
    const allEmployees = await import("../models/Employee.js").then((m) => m.Employee.findAll({ where: { isActive: true } }));
    const employeeMap = new Map(allEmployees.map((e) => [e.id, e]));

    // Iterate items to calculate commissions and update snapshots
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.employeeId && (item.type === "service" || item.type === "product")) {
        const employee = employeeMap.get(item.employeeId);
        if (employee) {
          items[i].employeeName = employee.name;
          // Note: Full commission calculation is done in _processInvoiceEffects for finalized invoices.
          // We set 0/null here for drafts as a placeholder, it will be recalculated on finalize.
          items[i].commissionAmount = 0;
        }
      }
    }

    // Generate invoice number
    // If draft, generate a temporary ID or use a different prefix
    const invoiceNumber = data.isDraft ? `DRAFT-${Date.now()}` : await this.generateInvoiceNumber();

    const invoiceData = {
      invoiceNumber,
      items,
      discountType: discount?.type,
      discountValue: discount?.value,
      customerId,
      customerName,
      customerPhone,
      subtotal,
      discountAmount,
      total,
      paymentBreakdown: payment.breakdown,
      paymentMethod: payment.breakdown[0]?.method || "cash", // For backward compatibility
      notes,
      isVoided: false,
      isDraft: !!data.isDraft,
    };

    let invoice;
    if (data.isDraft) {
      invoice = await this.model.create(invoiceData);
    } else {
      // The invoice, positive ledger entries, account balances, stock and
      // commissions are committed as one atomic unit.
      const sequelize = getDatabase();
      const transaction = await sequelize.transaction();
      try {
        invoice = await this.model.create(invoiceData, { transaction });
        await this._processInvoiceEffects(
          invoice,
          items,
          payment.breakdown,
          transaction,
          customerDateOfBirth,
          `invoice:${invoice.id}:income`,
        );
        await transaction.commit();
      } catch (err) {
        await transaction.rollback();
        throw new APIError(`Failed to process invoice effects: ${err.message}`, 500);
      }
    }

    const plainInvoice = invoice.get({ plain: true });

    // Generate thermal receipt HTML only if not draft (optional, but usually drafts aren't printed)
    // or we can allow printing drafts with a "DRAFT" watermark.
    // For now, let's allow it but it might look like a regular receipt.
    // The user might want to print a draft "offer".
    // Let's generate it anyway.
    const receiptHtml = await this.generateThermalReceipt(plainInvoice);

    // Send to thermal printer server (non-blocking) - Only if NOT draft usually?
    if (!data.isDraft) {
      const settings = await settingsService.getSettings();
      if (settings.autoPrint) {
        this.sendToPrinter(receiptHtml, invoiceNumber, settings.defaultPrinter).catch((err) => {
          console.error("Failed to send to printer:", err.message);
        });
      } else {
        console.log("Auto-print is disabled in settings. Skipping thermal print.");
      }
    }

    return {
      ...plainInvoice,
      discount:
        plainInvoice.discountType && plainInvoice.discountValue !== null
          ? { type: plainInvoice.discountType, value: plainInvoice.discountValue }
          : null,
      payment: {
        total: plainInvoice.total,
        breakdown: plainInvoice.paymentBreakdown || [],
      },
      receiptHtml,
    };
  }

  /**
   * Process side effects of a finalized invoice:
   * - Update Account Balances
   * - Calculate Employee Commissions
   * - Record Service Executions
   * - Update Customer Stats
   * - Update Product Stock
   * FIX BUG-009: Accepts optional transaction for data consistency
   */
  async _processInvoiceEffects(
    invoice,
    items,
    paymentBreakdown,
    transaction = null,
    customerDateOfBirth = null,
    ledgerKeyPrefix = `invoice:${invoice.id}:income`,
  ) {
    const txOptions = transaction ? { transaction } : {};

    // Persist each invoice payment as a positive ledger entry while updating
    // its account balance in the same database transaction.
    await accountTransactionService.recordInvoiceIncome(
      invoice,
      paymentBreakdown,
      transaction,
      ledgerKeyPrefix,
    );

    // ==========================================
    // PREPARE EMPLOYEE COMMISSIONS & LOGS
    // ==========================================
    const executionRecords = [];
    let itemsUpdated = false;

    // Use sequential loop to handle async commission lookups
    for (let i = 0; i < items.length; i++) {
      const item = items[i];

      if (item.employeeId && (item.type === "service" || item.type === "product")) {
        try {
          // 1. Get Commission Settings (New System)
          let commissionSettings;
          let itemId = null;
          let originalItemId = null; // Keep track of the raw ID

          console.log(`[COMMISSION] Processing item:`, {
            name: item.name,
            type: item.type,
            serviceId: item.serviceId,
            id: item.id,
            _id: item._id,
            employeeId: item.employeeId,
            employeeName: item.employeeName,
          });

          if (item.type === "service") {
            originalItemId = item.serviceId || item.id || item._id;

            console.log(`[COMMISSION] Original ID extracted: ${originalItemId}`);

            // Validate UUID - if not valid (e.g. custom item), treat as null for DB lookups
            const isUUID = (str) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);
            if (originalItemId && isUUID(originalItemId)) {
              itemId = originalItemId;
              console.log(`[COMMISSION] ✅ Valid UUID: ${itemId}`);
            } else {
              console.log(`[COMMISSION] ❌ Invalid/Missing UUID - will use employee default`);
            }

            console.log(
              `[COMMISSION] Getting service commission for employee ${item.employeeId}, serviceId: ${itemId || "NULL (custom item)"}`,
            );

            // Get service commission (defaults to employee default if no custom)
            commissionSettings = await commissionService.getServiceCommission(item.employeeId, itemId);

            console.log(`[COMMISSION] Retrieved settings:`, {
              type: commissionSettings.commissionType,
              value: commissionSettings.commissionValue,
              isCustom: commissionSettings.isCustom,
            });
          } else {
            originalItemId = item.productId || item.id || item._id;

            // Validate UUID
            const isUUID = (str) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);
            if (originalItemId && isUUID(originalItemId)) {
              itemId = originalItemId;
            }

            console.log(
              `[COMMISSION] Getting product commission for employee ${item.employeeId}, productId: ${itemId || "NULL (custom item)"}`,
            );

            // Get product commission
            commissionSettings = await commissionService.getProductCommission(item.employeeId, itemId);

            console.log(`[COMMISSION] Retrieved settings:`, {
              type: commissionSettings.commissionType,
              value: commissionSettings.commissionValue,
              isCustom: commissionSettings.isCustom,
            });
          }

          // Ensure we have a valid UUID for logging (CommissionLog requires it)
          // If itemId was null (custom/invalid), generate a new one for the log record
          const logItemId = itemId || randomUUID();

          // 2. Get Employee settings (needed to determine salary type)
          const empSettings = await commissionService.getEmployeeCommissionSettings(item.employeeId);

          // 3. Calculate Amount
          // Note: item.price here is unit price, need total price
          const totalItemPrice = (item.price || 0) * (item.quantity || 1);

          // ─── SALARY+COMMISSION SPECIAL HANDLING ───────────────────────
          // For salary_plus_commission employees, commission is NOT calculated
          // per-invoice. Instead, we log itemPrice only (commissionAmount = 0),
          // and the real commission is computed monthly by:
          //   calculateMonthlySalaryPlusCommission(employeeId, startDate, endDate)
          // This ensures the salary threshold is applied to the full month's work.
          let commissionAmount = 0;
          const isSalaryPlusCommission = empSettings.salaryType === 'salary_plus_commission';

          if (!isSalaryPlusCommission) {
            console.log(
              `[COMMISSION] Calculating per-invoice: ${totalItemPrice} EGP × ${commissionSettings.commissionValue}${commissionSettings.commissionType === 'percentage' ? '%' : ' EGP'}`,
            );
            commissionAmount = commissionService.calculateCommissionAmount({
              itemType: item.type,
              itemPrice: totalItemPrice,
              commissionType: commissionSettings.commissionType,
              commissionValue: commissionSettings.commissionValue,
            });
            console.log(`[COMMISSION] Calculated commission: ${commissionAmount} EGP`);
          } else {
            console.log(
              `[COMMISSION] salary_plus_commission: deferring commission to monthly report. Logging itemPrice=${totalItemPrice} only.`,
            );
          }

          // 3. Get Employee details for Snapshot & Period (already fetched above)

          // 4. Log Commission (New System)
          // Always log, even if it's a custom item (using logItemId)
          if (logItemId) {
            // Commission periods follow the shop's local calendar day. Using
            // toISOString() here moved invoices created after midnight to the
            // previous day in positive UTC offsets (for example Cairo).
            const periodDateStr = formatLocalDateOnly(invoice.createdAt);

            await commissionService.logCommission({
              employeeId: item.employeeId,
              invoiceId: invoice.id,
              itemType: item.type,
              itemId: logItemId,
              itemName: item.name,
              itemPrice: totalItemPrice,         // ← always log full price
              commissionType: commissionSettings.commissionType,
              commissionValue: commissionSettings.commissionValue,
              commissionAmount: commissionAmount, // ← 0 for salary+commission (deferred)
              period: empSettings.salaryPeriod || 'monthly',
              periodDate: periodDateStr,
            }, transaction);
          }

          // 5. Update Invoice Item Snapshot (Legacy + UI display)
          // We update the item in memory. If it changed, we flag for saving/items update.
          if (
            item.employeeName !== empSettings.employeeName ||
            Math.abs((item.commissionAmount || 0) - commissionAmount) > 0.01
          ) {
            items[i].employeeName = empSettings.employeeName;
            items[i].commissionAmount = commissionAmount;
            itemsUpdated = true;
          }

          // 6. Prepare ServiceExecution object (Legacy Backward Compatibility)
          executionRecords.push({
            employeeId: item.employeeId,
            employeeName: empSettings.employeeName,
            serviceId: item.serviceId || null,
            serviceName: item.name,
            servicePrice: totalItemPrice,
            commissionAmount: commissionAmount,
            date: invoice.createdAt,
          });
        } catch (err) {
          // Roll the whole invoice back rather than silently paying no commission.
          throw new APIError(`تعذر حساب عمولة "${item.name}": ${err.message}`, 500);
        }
      }
    }

    // Save updated items snapshot to Invoice if changed
    if (itemsUpdated) {
      await invoice.update({ items: items }, txOptions);
    }

    // Save Service Executions (Legacy)
    if (executionRecords.length > 0) {
      const { ServiceExecution } = await import("../models/ServiceExecution.js");
      const recordsWithInvoiceId = executionRecords.map((rec) => ({
        ...rec,
        invoiceId: invoice.id,
      }));
      await ServiceExecution.bulkCreate(recordsWithInvoiceId, txOptions);
    }

    // Update customer visit count and total spent
    if (invoice.customerId) {
      await customerService.recordVisit(invoice.customerId, invoice.total, 1, transaction);
    } else if (invoice.customerPhone) {
      let customer = await customerService.getByPhone(invoice.customerPhone, transaction);
      if (!customer) {
        customer = await customerService.create({
          name: invoice.customerName || null,
          phone: invoice.customerPhone,
          dateOfBirth: customerDateOfBirth || null,
        }, transaction);
      }

      await invoice.update({ customerId: customer.id || customer._id }, txOptions);
      await customerService.recordVisit(customer.id || customer._id, invoice.total, 1, transaction);
    }

    // Decrease product stock
    for (const item of items) {
      if (item.type === "product" && item.productId) {
        await productService.decreaseStock(item.productId, item.quantity, transaction);
      }
    }
  }

  /**
   * Revert the effects of a finalized invoice
   */
  async _revertInvoiceEffects(
    invoice,
    transaction = null,
    ledgerKeyPrefix = `invoice:${invoice.id}:reversal:${randomUUID()}`,
  ) {
    const txOptions = transaction ? { transaction } : {};

    // 1. Reverse account balances with an immutable negative ledger entry.
    if (invoice.paymentBreakdown && invoice.paymentBreakdown.length > 0) {
      const breakdown = typeof invoice.paymentBreakdown === 'string'
        ? JSON.parse(invoice.paymentBreakdown)
        : invoice.paymentBreakdown;

      await accountTransactionService.recordInvoiceReversal(
        invoice,
        breakdown,
        transaction,
        ledgerKeyPrefix,
      );
    }

    // 2. Reverse customer stats
    if (invoice.customerId) {
      await customerService.recordVisit(invoice.customerId, -invoice.total, -1, transaction);
    }

    // 3. Restore product stock
    const items = typeof invoice.items === 'string' ? JSON.parse(invoice.items) : invoice.items;
    if (items && items.length > 0) {
      for (const item of items) {
        if (item.type === "product" && item.productId) {
          await productService.increaseStock(item.productId, item.quantity, transaction);
        }
      }
    }

    // 4. Delete associated Service Executions
    const { ServiceExecution } = await import("../models/ServiceExecution.js");
    await ServiceExecution.destroy({ where: { invoiceId: invoice.id }, ...txOptions });

    // 5. Delete Commission Logs
    await commissionService.deleteLogsByInvoiceId(invoice.id, transaction);
  }

  /**
   * Update an invoice (Draft or Finalized)
   */
  async update(id, data) {
    const invoice = await this.model.findByPk(id);
    if (!invoice) throw new APIError("Invoice not found", 404);
    if (invoice.isVoided) {
      throw new APIError("Voided invoices cannot be edited", 400);
    }

    const {
      items,
      discount,
      payment,
      customerId,
      customerName,
      customerPhone,
      customerDateOfBirth,
      notes,
      isDraft, // If false, we are finalizing or it's already finalized
    } = data;

    // Recalculate totals
    const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    let discountAmount = 0;
    if (discount) {
      discountAmount = discount.type === "percentage" ? (subtotal * discount.value) / 100 : discount.value;
    }
    const total = subtotal - discountAmount;
    if (!Number.isFinite(total) || total < 0) {
      throw new APIError("Invoice total cannot be negative", 400);
    }

    // Validate payment if finalizing or already finalized
    const targetIsDraft = isDraft !== undefined ? isDraft : invoice.isDraft;

    if (!targetIsDraft) {
      validatePaymentBreakdown(payment, total);
    }

    const updateData = {
      items,
      subtotal,
      discountAmount,
      total,
      discountType: discount?.type,
      discountValue: discount?.value,
      paymentBreakdown: payment.breakdown,
      paymentMethod: payment.breakdown && payment.breakdown.length > 0 ? payment.breakdown[0].method : 'cash',
      customerId,
      customerName,
      customerPhone,
      notes,
    };

    if (invoice.isDraft && !targetIsDraft) {
      // Transitioning from Draft -> Finalized
      updateData.isDraft = false;
      updateData.invoiceNumber = await this.generateInvoiceNumber();
      updateData.createdAt = new Date(); // Reset date to now

      const sequelize = getDatabase();
      const transaction = await sequelize.transaction();
      try {
        await invoice.update(updateData, { transaction });
        await invoice.reload({ transaction });
        await this._processInvoiceEffects(
          invoice,
          items,
          payment.breakdown,
          transaction,
          customerDateOfBirth,
          `invoice:${invoice.id}:income`,
        );
        await transaction.commit();
      } catch (err) {
        await transaction.rollback();
        throw new APIError(`Failed to finalize draft invoice: ${err.message}`, 500);
      }

      const receiptHtml = await this.generateThermalReceipt(invoice.get({ plain: true }));
      const settings = await settingsService.getSettings();
      this.sendToPrinter(receiptHtml, updateData.invoiceNumber, settings.defaultPrinter).catch(console.error);

      return {
        ...invoice.get({ plain: true }),
        receiptHtml,
      };
    } else if (!invoice.isDraft && !targetIsDraft) {
      // Editing an already Finalized invoice — revert then re-apply effects sequentially
      const sequelize = getDatabase();
      const transaction = await sequelize.transaction();
      const ledgerOperationId = randomUUID();
      try {
        // 1. Revert old effects
        await this._revertInvoiceEffects(
          invoice,
          transaction,
          `invoice:${invoice.id}:edit:${ledgerOperationId}:reversal`,
        );

        // 2. Update the record
        await invoice.update(updateData, { transaction });
        await invoice.reload({ transaction });

        // 3. Process new effects
        await this._processInvoiceEffects(
          invoice,
          items,
          payment.breakdown,
          transaction,
          customerDateOfBirth,
          `invoice:${invoice.id}:edit:${ledgerOperationId}:income`,
        );
        await transaction.commit();
      } catch (err) {
        await transaction.rollback();
        throw new APIError(`Failed to update finalized invoice: ${err.message}`, 500);
      }

      // 4. Generate receipt
      const receiptHtml = await this.generateThermalReceipt(invoice.get({ plain: true }));

      return {
        ...invoice.get({ plain: true }),
        receiptHtml,
      };
    } else {
      // Just updating draft
      await invoice.update(updateData);
      return invoice.get({ plain: true });
    }
  }

  /**
   * Generate thermal receipt HTML (80mm paper, 68mm safe content)
   */
  async generateThermalReceipt(invoice) {
    const settings = await settingsService.getSettings();

    // =========================
    // Parse JSON safely
    // =========================
    let items = invoice.items;
    if (typeof items === "string") {
      try { items = JSON.parse(items); } catch { items = []; }
    }
    if (!Array.isArray(items)) items = [];

    let paymentBreakdown = invoice.paymentBreakdown;
    if (typeof paymentBreakdown === "string") {
      try { paymentBreakdown = JSON.parse(paymentBreakdown); } catch { paymentBreakdown = []; }
    }
    if (!Array.isArray(paymentBreakdown)) paymentBreakdown = [];

    // =========================
    // Logo
    // =========================
    let logoBase64 = null;
    try {
      let logoPath = settings.logoPath;
      if (!logoPath) {
        const isDev = !app.isPackaged;
        logoPath = isDev
          ? path.join(process.cwd(), "public", "image.png")
          : path.join(process.resourcesPath, "public", "image.png");
      }

      if (logoPath && fs.existsSync(logoPath)) {
        logoBase64 = fs.readFileSync(logoPath).toString("base64");
      }
    } catch { }

    const shopConfig = {
      name: settings.shopName || "My Store",
      phone: settings.shopPhone || "",
      address: settings.shopAddress || "",
      footer: settings.receiptFooter || "Thank you for your visit",
      logoBase64,
    };

    let headerMeta = invoice.headerMeta;
    if (typeof headerMeta === "string") {
      try { headerMeta = JSON.parse(headerMeta); } catch { headerMeta = []; }
    }
    if (!Array.isArray(headerMeta)) headerMeta = [];

    return buildThermalReceiptHtml({
      invoice,
      shopConfig,
      headerMeta,
      items,
      paymentBreakdown,
    });
  }

  /**
   * Update invoice number
   */
  async updateNumber(id, newNumber) {
    const invoice = await this.model.findByPk(id);
    if (!invoice) throw new APIError("Invoice not found", 404);

    // Check uniqueness
    const existing = await this.model.findOne({ where: { invoiceNumber: newNumber } });
    if (existing && existing.id !== id) {
      throw new APIError("Invoice number already exists", 400);
    }

    await invoice.update({ invoiceNumber: newNumber });
    return this.getById(id);
  }

  /**
   * Update invoice header metadata
   */
  async updateHeaderMeta(id, meta) {
    const invoice = await this.model.findByPk(id);
    if (!invoice) throw new APIError("Invoice not found", 404);

    await invoice.update({ headerMeta: meta });
    return this.getById(id);
  }

  /**
   * Get Thermal HTML for specific invoice
   */
  async getThermalHtml(id) {
    const invoice = await this.getById(id);
    if (!invoice) throw new APIError("Invoice not found", 404);
    return await this.generateThermalReceipt(invoice);
  }

  /**
   * Send receipt to thermal printer server
   */
  async sendToPrinter(html, invoiceNumber, printerName = null) {
    return new Promise((resolve, reject) => {
      const postData = JSON.stringify({
        html,
        invoiceNumber,
        printerName,
      });

      const options = {
        hostname: "localhost",
        port: 3456,
        path: "/print",
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(postData),
        },
      };

      const req = http.request(options, (res) => {
        let data = "";
        res.on("data", (chunk) => {
          data += chunk;
        });
        res.on("end", () => {
          if (res.statusCode === 200) {
            resolve(JSON.parse(data));
          } else {
            reject(new Error(`Print server returned ${res.statusCode}`));
          }
        });
      });

      req.on("error", (error) => {
        reject(error);
      });

      req.write(postData);
      req.end();
    });
  }

  /**
   * Get invoices by date range
   */
  async getByDateRange(startDate, endDate) {
    const invoices = await this.model.findAll({
      where: {
        createdAt: {
          [Op.gte]: startDate,
          [Op.lt]: endDate,
        },
        isVoided: false,
      },
      order: [["createdAt", "DESC"]],
    });

    // Transform to match frontend expectations
    return invoices.map((invoice) => {
      const plain = invoice.get({ plain: true });
      // Safely parse paymentBreakdown - it may already be an array (Sequelize auto-parses JSON)
      let breakdown = plain.paymentBreakdown;
      if (typeof breakdown === "string") {
        try {
          breakdown = JSON.parse(breakdown);
        } catch (e) {
          breakdown = [];
        }
      }
      if (!Array.isArray(breakdown)) breakdown = [];
      return {
        ...plain,
        discount:
          plain.discountType && plain.discountValue !== null ? { type: plain.discountType, value: plain.discountValue } : null,
        payment: {
          total: plain.total,
          breakdown,
        },
      };
    });
  }

  /**
   * Count invoices by date range
   */
  async countByDateRange(startDate, endDate) {
    return this.model.count({
      where: {
        createdAt: {
          [Op.gte]: startDate,
          [Op.lt]: endDate,
        },
        isVoided: false,
      },
    });
  }

  /**
   * Get invoice summary statistics
   */
  async getSummary(options = {}) {
    const { startDate, endDate } = options;

    const where = { isVoided: false };

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt[Op.gte] = new Date(startDate);
      if (endDate) where.createdAt[Op.lt] = new Date(endDate);
    }

    const result = await this.model.findAll({
      where,
      attributes: [
        [Sequelize.fn("SUM", Sequelize.col("total")), "totalSales"],
        [Sequelize.fn("COUNT", Sequelize.col("id")), "totalInvoices"],
        [Sequelize.fn("AVG", Sequelize.col("total")), "averageInvoiceValue"],
        [Sequelize.fn("SUM", Sequelize.col("discountAmount")), "totalDiscount"],
      ],
      raw: true,
    });

    const data = result[0];

    return {
      totalSales: data.totalSales || 0,
      totalInvoices: data.totalInvoices || 0,
      averageInvoiceValue: data.averageInvoiceValue || 0,
      totalDiscount: data.totalDiscount || 0,
    };
  }

  /**
   * Financial invoices are immutable records. Only drafts may be hard-deleted;
   * finalized invoices must be voided so their ledger reversal is preserved.
   */
  async delete(id) {
    const invoice = await this.model.findByPk(id);
    if (!invoice) throw new APIError("Invoice not found", 404);
    if (!invoice.isDraft) {
      throw new APIError("Finalized invoices cannot be deleted; void the invoice instead", 400);
    }

    await invoice.destroy();
    return true;
  }

  /**
   * Void an invoice (reverse all transactions)
   */
  async void(id) {
    const invoice = await this.model.findByPk(id);

    if (!invoice) {
      throw new APIError("Invoice not found", 404);
    }

    if (invoice.isVoided) {
      throw new APIError("Invoice is already voided", 400);
    }
    if (invoice.isDraft) {
      throw new APIError("Draft invoices cannot be voided", 400);
    }

    // FIX BUG-009: Wrap void in transaction for data consistency
    const sequelize = getDatabase();
    const transaction = await sequelize.transaction();
    try {
      // Revert all invoice effects (account balances, customer stats, product stock, service executions, commissions)
      await this._revertInvoiceEffects(
        invoice,
        transaction,
        `invoice:${invoice.id}:void`,
      );
      await invoice.update({ isVoided: true }, { transaction });
      await transaction.commit();
    } catch (err) {
      await transaction.rollback();
      throw new APIError(`Failed to void invoice: ${err.message}`, 500);
    }

    const plain = invoice.get({ plain: true });
    return {
      ...plain,
      discount:
        plain.discountType && plain.discountValue !== null ? { type: plain.discountType, value: plain.discountValue } : null,
      payment: {
        total: plain.total,
        breakdown: plain.paymentBreakdown || [],
      },
    };
  }

  /**
   * Update invoice date
   */
  async updateDate(id, date) {
    const invoice = await this.model.findByPk(id);
    if (!invoice) throw new APIError("Invoice not found", 404);

    const sequelize = getDatabase();
    const transaction = await sequelize.transaction();
    try {
      invoice.setDataValue("createdAt", date);
      invoice.changed("createdAt", true);
      await invoice.save({ silent: true, transaction });

      await accountTransactionService.updateInvoiceDate(id, date, transaction);

      const { ServiceExecution } = await import("../models/ServiceExecution.js");
      await ServiceExecution.update({ date }, { where: { invoiceId: id }, transaction });

      const { CommissionLog } = await import("../models/CommissionLog.js");
      await CommissionLog.update(
        { periodDate: formatLocalDateOnly(date) },
        { where: { invoiceId: id }, transaction },
      );

      await transaction.commit();
    } catch (err) {
      await transaction.rollback();
      throw new APIError(`Failed to update invoice date: ${err.message}`, 500);
    }

    await invoice.reload();
    const plain = invoice.get({ plain: true });
    return {
      ...plain,
      discount:
        plain.discountType && plain.discountValue !== null ? { type: plain.discountType, value: plain.discountValue } : null,
      payment: {
        total: plain.total,
        breakdown: plain.paymentBreakdown || [],
      },
    };
  }

  /**
   * Generate unique invoice number using timestamp
   */
  async generateInvoiceNumber() {
    return `INV-${Date.now()}`;
  }

  /**
   * Get all invoices with filters
   */
  async getAll(options = {}) {
    const { skip = 0, limit = 10, startDate, endDate, customerId, paymentMethod, minTotal, maxTotal, isDraft = false } = options;

    const where = {
      isVoided: false,
      isDraft: isDraft === "true" || isDraft === true,
    };

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt[Op.gte] = new Date(startDate);
      if (endDate) where.createdAt[Op.lt] = new Date(endDate);
    }

    if (customerId) where.customerId = customerId;
    if (paymentMethod) {
      // paymentMethod contains the primary method, breaking down search in JSON string for any partial matches
      where[Op.or] = [
        { paymentMethod: paymentMethod },
        { paymentBreakdown: { [Op.like]: `%"method":"${paymentMethod}"%` } },
      ];
    }

    if (minTotal !== undefined || maxTotal !== undefined) {
      where.total = {};
      if (minTotal !== undefined) where.total[Op.gte] = minTotal;
      if (maxTotal !== undefined) where.total[Op.lte] = maxTotal;
    }

    const invoices = await super.getAll({
      where,
      order: [["createdAt", "DESC"]],
      skip,
      limit,
    });

    // Transform to match frontend expectations
    return invoices.map((invoice) => ({
      ...invoice,
      discount:
        invoice.discountType && invoice.discountValue !== null
          ? { type: invoice.discountType, value: invoice.discountValue }
          : null,
      payment: {
        total: invoice.total,
        breakdown: invoice.paymentBreakdown || [],
      },
    }));
  }

  /**
   * Get invoice by ID
   */
  async getById(id) {
    const invoice = await super.getById(id);
    if (!invoice) return null;

    let customer = null;
    if (invoice.customerId) {
      customer = await customerService.getById(invoice.customerId);
    }

    return {
      ...invoice,
      customer,
      discount:
        invoice.discountType && invoice.discountValue !== null
          ? { type: invoice.discountType, value: invoice.discountValue }
          : null,
      payment: {
        total: invoice.total,
        breakdown: invoice.paymentBreakdown || [],
      },
    };
  }

  /**
   * Count invoices with filters
   */
  async count(options = {}) {
    const { startDate, endDate, customerId, paymentMethod, isDraft = false } = options;
    const where = {
      isVoided: false,
      isDraft: isDraft === "true" || isDraft === true,
    };

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt[Op.gte] = new Date(startDate);
      if (endDate) where.createdAt[Op.lt] = new Date(endDate);
    }
    if (customerId) where.customerId = customerId;
    if (paymentMethod) where.paymentMethod = paymentMethod;

    return super.count(where);
  }

  /**
   * Delete invoice (soft delete by voiding)
   */
  async delete(id) {
    const invoice = await this.model.findByPk(id);
    if (!invoice) throw new APIError("Invoice not found", 404);

    if (!invoice.isVoided && !invoice.isDraft) {
      await this.void(id);
    } else if (invoice.isDraft) {
      await invoice.destroy();
    }
    return true;
  }
}

export const invoiceService = new InvoiceService();
