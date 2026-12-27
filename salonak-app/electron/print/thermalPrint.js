const THERMAL_PRINTER_KEYWORDS = ['xprint', 'thermal', 'pos', 'epson'];

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function resolveTargetPrinter(printers = [], preferredPrinterName = null) {
  if (!Array.isArray(printers) || printers.length === 0) {
    return null;
  }

  const normalizedPreference = String(preferredPrinterName || '').trim().toLowerCase();
  if (normalizedPreference) {
    const exactMatch = printers.find((printer) => String(printer?.name || '').toLowerCase() === normalizedPreference);
    if (exactMatch) {
      return exactMatch.name;
    }

    const partialMatch = printers.find((printer) => String(printer?.name || '').toLowerCase().includes(normalizedPreference));
    if (partialMatch) {
      return partialMatch.name;
    }
  }

  const thermalPrinter = printers.find((printer) => {
    const name = String(printer?.name || '').toLowerCase();
    return THERMAL_PRINTER_KEYWORDS.some((keyword) => name.includes(keyword));
  });
  if (thermalPrinter) {
    return thermalPrinter.name;
  }

  const defaultPrinter = printers.find((printer) => printer?.isDefault);
  if (defaultPrinter) {
    return defaultPrinter.name;
  }

  return printers[0]?.name || null;
}

function upsertRootAttr(attrs, name, fallbackValue) {
  const attrPattern = new RegExp(`\\s${name}=(["']).*?\\1`, 'i');
  if (attrPattern.test(attrs)) {
    return attrs;
  }

  return `${attrs} ${name}="${fallbackValue}"`;
}

function injectNormalizeCss(html, css) {
  if (/<\/head>/i.test(html)) {
    return html.replace(/<\/head>/i, `${css}</head>`);
  }

  if (/<body\b/i.test(html)) {
    return html.replace(/<body\b/i, `<head>${css}</head><body`);
  }

  return `${css}${html}`;
}

export function normalizeThermalHtml(
  htmlContent,
  { defaultLang = 'en', defaultDir = 'ltr' } = {},
) {
  const source = String(htmlContent || '').trim();
  const normalizeCss = `
  <style id="thermal-print-normalize">
    @page { size: 80mm auto; margin: 0; }
    html {
      margin: 0;
      padding: 0;
      background: #fff;
      color: #000;
      width: 80mm;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    body {
      width: 72mm;
      margin: 0;
      padding: 3mm 2mm 4mm 0;
      background: #fff;
      color: #000;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    * {
      box-sizing: border-box;
      overflow-wrap: anywhere;
      word-break: break-word;
    }
    .num,
    [data-print-dir="ltr"] {
      direction: ltr;
      unicode-bidi: isolate;
    }
  </style>`;

  if (/<html[\s>]/i.test(source)) {
    const htmlWithRootAttrs = source.replace(/<html\b([^>]*)>/i, (match, rawAttrs = '') => {
      const attrs = upsertRootAttr(upsertRootAttr(rawAttrs, 'lang', defaultLang), 'dir', defaultDir).trim();
      return `<html${attrs ? ` ${attrs}` : ''}>`;
    });

    return injectNormalizeCss(htmlWithRootAttrs, normalizeCss);
  }

  return `
<!DOCTYPE html>
<html lang="${defaultLang}" dir="${defaultDir}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=302, initial-scale=1">
  ${normalizeCss}
</head>
<body style="font-family: Tahoma, Arial, sans-serif; direction: ${defaultDir}; text-align: ${defaultDir === 'rtl' ? 'right' : 'left'};">
  ${htmlContent}
</body>
</html>`.trim();
}

export function buildThermalReceiptHtml({ invoice, shopConfig, headerMeta = [], items = [], paymentBreakdown = [] }) {
  const subtotal = Number(invoice?.subtotal) || 0;
  const discountAmount = Number(invoice?.discountAmount) || 0;
  const total = Number(invoice?.total) || 0;

  const footerLines = String(shopConfig?.footer || '')
    .split('\n')
    .filter((line) => line.trim().length > 0)
    .map((line) => `<div>${escapeHtml(line)}</div>`)
    .join('');

  const renderInfoRow = (label, value, { valueClass = 'value-text', strong = false } = {}) => {
    if (value === null || value === undefined || value === '') {
      return '';
    }

    return `
      <tr>
        <td class="info-label">${escapeHtml(label)}</td>
        <td class="${valueClass}">${strong ? `<b>${escapeHtml(value)}</b>` : escapeHtml(value)}</td>
      </tr>`;
  };

  const renderAmountRow = (label, value, { strong = false, negative = false } = {}) => {
    const formatted = `${negative ? '-' : ''}${(Number(value) || 0).toFixed(2)}`;
    return `
      <tr>
        <td class="info-label">${escapeHtml(label)}</td>
        <td class="value-num${strong ? ' strong' : ''}">${strong ? `<b>${formatted}</b>` : formatted}</td>
      </tr>`;
  };

  const receiptDate = invoice?.createdAt ? new Date(invoice.createdAt) : null;
  const receiptDateText = receiptDate ? receiptDate.toLocaleDateString('en-GB') : '';
  const receiptTimeText = receiptDate
    ? receiptDate.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
    : '';

  return `
<!DOCTYPE html>
<html lang="en" dir="ltr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=302, initial-scale=1">
  <style>
    @page {
      size: 80mm auto;
      margin: 0;
    }
    * {
      box-sizing: border-box;
    }
    html {
      width: 80mm;
      margin: 0;
      padding: 0;
      background: #fff;
    }
    body {
      width: 72mm;
      margin: 0;
      padding: 3mm 2mm 4mm 0;
      font-family: Tahoma, Arial, sans-serif;
      font-size: 12px;
      line-height: 1.4;
      color: #000;
      direction: ltr;
      text-align: left;
      background: #fff;
    }
    .center {
      text-align: center;
    }
    .divider {
      border-top: 1px dashed #000;
      margin: 6px 0;
    }
    .solid-divider {
      border-top: 1px solid #000;
      margin: 4px 0;
    }
    .logo-wrap {
      margin-bottom: 6px;
    }
    .logo {
      display: inline-block;
      width: 50mm;
      max-width: 100%;
      height: auto;
    }
    .shop-name {
      font-size: 15px;
      font-weight: 700;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
    }
    td, th {
      padding: 2px 0;
      vertical-align: top;
      overflow-wrap: anywhere;
      word-break: break-word;
    }
    .info-label {
      width: 22mm;
      padding-right: 2mm;
    }
    .info-value,
    .value-num,
    .qty-col,
    .amount-col {
      direction: ltr;
      unicode-bidi: isolate;
      font-variant-numeric: tabular-nums;
    }
    .info-value,
    .value-num,
    .amount-col {
      text-align: right;
    }
    .info-value {
      white-space: normal;
    }
    .section-title {
      font-weight: 700;
    }
    .item-table th {
      font-weight: 700;
      text-align: left;
      padding-bottom: 3px;
    }
    .item-name {
      width: auto;
      padding-right: 2mm;
      white-space: normal;
    }
    .qty-col {
      width: 9mm;
      text-align: center;
      white-space: nowrap;
    }
    .amount-col {
      width: 20mm;
      text-align: right;
      white-space: nowrap;
    }
    .item-table tbody td {
      padding: 3px 0;
    }
    .footer {
      margin-top: 4px;
    }
      .font-small{
      width:50%;
      font-size:10px;
      text-wrap:wrap;
      margin:auto;
      text-align:center;
      }
      .font-big{
        font-weight:700;
      }
  </style>
</head>
<body>
  ${shopConfig?.logoBase64 ? `
    <div class="center logo-wrap">
      <img class="logo" src="data:image/png;base64,${shopConfig.logoBase64}" />
    </div>` : ''}

  ${shopConfig?.phone ? `<div class="center font-big">${escapeHtml(shopConfig.phone)}</div>` : ''}
  ${shopConfig?.address ? `<div class="center font-small">${escapeHtml(shopConfig.address)}</div>` : ''}

  <div class="divider"></div>

  <table>
    <tbody>
      ${renderInfoRow('Invoice', invoice?.invoiceNumber, { valueClass: 'value-num', strong: true })}
      ${renderInfoRow('Date', receiptDateText, { valueClass: 'value-num' })}
      ${renderInfoRow('Time', receiptTimeText, { valueClass: 'value-num' })}
      ${invoice?.customerName ? renderInfoRow('Customer', invoice.customerName, { valueClass: 'info-value' }) : ''}
    </tbody>
  </table>

  ${headerMeta.length ? `
    <div class="divider"></div>
    <table>
      <tbody>
        ${headerMeta.map((meta) => renderInfoRow(meta.key, meta.value, { valueClass: 'info-value' })).join('')}
      </tbody>
    </table>
  ` : ''}

  <div class="divider"></div>

  <table class="item-table">
    <thead>
      <tr>
        <th class="item-name">Item</th>
        <th class="qty-col">Qty</th>
        <th class="amount-col">Amount</th>
      </tr>
    </thead>
  </table>
  <div class="solid-divider"></div>

  <table class="item-table">
    <tbody>
      ${items.map((item) => `
        <tr>
          <td class="item-name">${escapeHtml(item?.name || '')}</td>
          <td class="qty-col">${Number(item?.quantity) || 1}</td>
          <td class="amount-col">${((Number(item?.price) || 0) * (Number(item?.quantity) || 1)).toFixed(2)}</td>
        </tr>
      `).join('')}
    </tbody>
  </table>

  <div class="divider"></div>

  <table>
    <tbody>
      ${renderAmountRow('Subtotal', subtotal)}
      ${discountAmount > 0 ? renderAmountRow('Discount', discountAmount, { negative: true }) : ''}
      ${renderAmountRow('Total', total, { strong: true })}
    </tbody>
  </table>

  ${paymentBreakdown.length ? `
    <div class="divider"></div>
    <div class="center section-title">Payment</div>
    <table>
      <tbody>
        ${paymentBreakdown.map((payment) => `
          <tr>
            <td class="info-label">${escapeHtml(payment?.method || '')}</td>
            <td class="value-num">${(Number(payment?.amount) || 0).toFixed(2)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  ` : ''}

  ${footerLines ? `
    <div class="divider"></div>
    <div class="center footer">${footerLines}</div>
  ` : ''}
</body>
</html>`.trim();
}
