'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const pricing = require('../lib/pricing');
const invoice = require('../lib/invoice');
const reports = require('../lib/reports');

function sampleOrder() {
  const items = [{
    id: 1,
    sku: 'RICE-1',
    name: 'Rice',
    hsn: '1006',
    price: 600,
    qty: 1
  }];
  const totals = pricing.computeTotals(items, 'SAVE10');

  return {
    id: 1,
    date: '29/11/2026',
    customer: 'Sample customer',
    paymentMode: 'cash',
    status: 'completed',
    items,
    coupon: 'SAVE10',
    subtotal: totals.subtotal,
    discount: totals.discount,
    tax: totals.tax,
    total: totals.total
  };
}

test('CURRENT BEHAVIOUR: order pricing applies HSN GST to the discounted taxable amount', () => {
  const order = sampleOrder();
  const totals = pricing.computeTotals(order.items, order.coupon);

  assert.equal(totals.subtotal, 600);
  assert.equal(totals.discount, 60);
  assert.equal(totals.tax, 27);
  assert.equal(totals.cgst, 13.5);
  assert.equal(totals.sgst, 13.5);
  assert.equal(totals.total, 567);
  assert.equal(totals.lines[0].gstPercent, 5);
  assert.equal(totals.lines[0].taxable, 540);
});

test('CURRENT BEHAVIOUR: invoice uses the order HSN rate and post-discount taxable amount', () => {
  const figures = invoice.computeInvoiceFigures(sampleOrder());

  assert.equal(figures.subtotal, 600);
  assert.equal(figures.discount, 60);
  assert.equal(figures.rows[0].gstPercent, 5);
  assert.equal(figures.rows[0].lineTax, 27);
  assert.equal(figures.tax, 27);
  assert.equal(figures.cgst, 13.5);
  assert.equal(figures.sgst, 13.5);
});

test('CURRENT BEHAVIOUR: invoice total reflects the validated coupon discount', () => {
  const figures = invoice.computeInvoiceFigures(sampleOrder());

  assert.equal(figures.discount, 60);
  assert.equal(figures.total, 567);
});

test('CURRENT BEHAVIOUR: GST reconciliation matches invoice figures to the billed order', () => {
  const order = sampleOrder();
  const result = reports.getGstReconciliation({ orders: [order] });

  assert.equal(result.totalChecked, 1);
  assert.equal(result.mismatchCount, 0);
  assert.equal(result.totalDelta, 0);
  assert.equal(result.rows[0].ledgerTax, 27);
  assert.equal(result.rows[0].invoiceTax, 27);
  assert.equal(result.rows[0].ledgerTotal, 567);
  assert.equal(result.rows[0].invoiceTotal, 567);
  assert.equal(result.rows[0].delta, 0);
  assert.equal(result.rows[0].matched, true);
});
