import { describe, expect, it } from 'vitest';
import {
  buildThermalReceiptHtml,
  normalizeThermalHtml,
  resolveTargetPrinter,
} from '../electron/print/thermalPrint.js';

describe('Thermal print: printer resolution', () => {
  it('prefers the configured printer when it exists', () => {
    const printers = [
      { name: 'Office LaserJet', isDefault: true },
      { name: 'XP-80C Thermal Printer', isDefault: false },
    ];

    expect(resolveTargetPrinter(printers, 'Office LaserJet')).toBe('Office LaserJet');
  });

  it('falls back to a thermal printer when no preference is provided', () => {
    const printers = [
      { name: 'Office LaserJet', isDefault: true },
      { name: 'POS-58 Printer', isDefault: false },
    ];

    expect(resolveTargetPrinter(printers)).toBe('POS-58 Printer');
  });
});

describe('Thermal print: HTML normalization', () => {
  it('preserves existing ltr documents and injects thermal css', () => {
    const html = normalizeThermalHtml(`
      <!DOCTYPE html>
      <html lang="en" dir="ltr">
        <head><title>Receipt</title></head>
        <body><div>Hello</div></body>
      </html>
    `);

    expect(html).toContain('<html lang="en" dir="ltr">');
    expect(html).toContain('thermal-print-normalize');
    expect(html).toContain('width: 72mm;');
    expect(html).toContain('margin: 0;');
    expect(html).toContain('padding: 3mm 2mm 4mm 0;');
    expect(html).not.toContain('margin-right:');
    expect(html).not.toContain('direction: rtl !important');
  });

  it('wraps fragments in an ltr document by default', () => {
    const html = normalizeThermalHtml('<div>Invoice</div>');

    expect(html).toContain('<html lang="en" dir="ltr">');
    expect(html).toContain('direction: ltr;');
    expect(html).toContain('<body');
  });
});

describe('Thermal print: receipt html generation', () => {
  it('builds English LTR receipt html, wraps long items, and escapes unsafe content', () => {
    const longItemName = 'Ultra Hydrating Keratin Treatment With Extended Consultation And Aftercare Notes';
    const html = buildThermalReceiptHtml({
      invoice: {
        invoiceNumber: 'INV-1001',
        createdAt: '2026-07-19T10:30:00.000Z',
        customerName: 'Ahmed <script>alert(1)</script>',
        subtotal: 150,
        discountAmount: 10,
        total: 140,
      },
      shopConfig: {
        name: 'Salonak',
        phone: '01000000000',
        address: 'Cairo',
        footer: 'Thank you for your visit',
        logoBase64: null,
      },
      headerMeta: [{ key: 'Cashier', value: 'Mina' }],
      items: [
        { name: longItemName, price: 100, quantity: 1 },
        { name: 'Shampoo', price: 25, quantity: 2 },
      ],
      paymentBreakdown: [{ method: 'cash', amount: 140 }],
    });

    expect(html).toContain('<html lang="en" dir="ltr">');
    expect(html).toContain('Invoice');
    expect(html).toContain('Item');
    expect(html).toContain('Payment');
    expect(html).toContain(longItemName);
    expect(html).toContain('50.00');
    expect(html).toContain('overflow-wrap: anywhere;');
    expect(html).toContain('word-break: break-word;');
    expect(html).toContain('width: 80mm;');
    expect(html).toContain('width: 72mm;');
    expect(html).toContain('margin: 0;');
    expect(html).toContain('padding: 3mm 2mm 4mm 0;');
    expect(html).not.toContain('margin-right:');
    expect(html).toContain('width: 20mm;');
    expect(html).toContain('width: 50mm;');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).not.toContain('display: flex');
  });
});
