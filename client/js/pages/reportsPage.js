import { reportService } from '../services/reportService.js';
import { categoryService } from '../services/categoryService.js';
import { supplierService } from '../services/supplierService.js';
import { createAbortScope } from '../services/api.js';
import { el, clear, icon, createSkeletonRows, createEmptyState, createErrorState } from '../utils/dom.js';
import { formatCurrency, formatDateTime, formatNumber } from '../utils/formatters.js';
import { showToast } from '../components/toast.js';

export async function renderReportsPage(container) {
  const scope = createAbortScope();
  const state = {
    type: 'inventory',
    category: '',
    supplier: '',
    startDate: '',
    endDate: '',
  };

  clear(container);
  const root = el('div', { className: 'page-enter' });
  container.appendChild(root);

  const typeSelect = el('select', { className: 'nx-select', attrs: { 'aria-label': 'Report type' } }, [
    el('option', { attrs: { value: 'inventory' }, text: 'Complete Inventory Report' }),
    el('option', { attrs: { value: 'low-stock' }, text: 'Low-Stock Restock Report' }),
    el('option', { attrs: { value: 'out-of-stock' }, text: 'Out-of-Stock Alert Report' }),
    el('option', { attrs: { value: 'supplier-wise' }, text: 'Supplier-Wise Inventory' }),
    el('option', { attrs: { value: 'category-wise' }, text: 'Category-Wise Inventory' }),
    el('option', { attrs: { value: 'transactions' }, text: 'Stock Movement History' }),
    el('option', { attrs: { value: 'valuation' }, text: 'Inventory Valuation Report' }),
  ]);

  const catSelect = el('select', { className: 'nx-select', attrs: { 'aria-label': 'Filter category' } }, [
    el('option', { attrs: { value: '' }, text: 'All Categories' }),
  ]);
  const supSelect = el('select', { className: 'nx-select', attrs: { 'aria-label': 'Filter supplier' } }, [
    el('option', { attrs: { value: '' }, text: 'All Suppliers' }),
  ]);
  const startInput = el('input', { className: 'nx-input', attrs: { type: 'date', 'aria-label': 'Start date' } });
  const endInput = el('input', { className: 'nx-input', attrs: { type: 'date', 'aria-label': 'End date' } });

  const header = el('div', { className: 'nx-card mb-3 d-flex flex-wrap align-items-center justify-content-between gap-2 no-print' }, [
    el('div', {}, [
      el('h2', { className: 'h4 mb-1 fw-bold', text: 'Inventory Reports & Exports' }),
      el('p', {
        className: 'text-secondary small mb-0',
        text: 'Generate server-verified audit reports, print summaries, and download sanitized CSV files.',
      }),
    ]),
    el('div', { className: 'd-flex flex-wrap gap-2' }, [
      el(
        'button',
        {
          className: 'btn-nx-secondary',
          attrs: { type: 'button' },
          on: { click: () => window.print() },
        },
        [icon('bi-printer'), el('span', { text: 'Print Report' })]
      ),
      el(
        'button',
        {
          className: 'btn-nx-primary',
          attrs: { type: 'button' },
          on: { click: handleExportCsv },
        },
        [icon('bi-download'), el('span', { text: 'Export CSV' })]
      ),
    ]),
  ]);

  const filters = el('div', { className: 'nx-card mb-3 no-print' }, [
    el('div', { className: 'row g-2 align-items-end' }, [
      el('div', { className: 'col-12 col-md-4' }, [
        el('label', { className: 'nx-form-label', text: 'Report Type' }),
        typeSelect,
      ]),
      el('div', { className: 'col-6 col-md-2' }, [
        el('label', { className: 'nx-form-label', text: 'Category' }),
        catSelect,
      ]),
      el('div', { className: 'col-6 col-md-2' }, [
        el('label', { className: 'nx-form-label', text: 'Supplier' }),
        supSelect,
      ]),
      el('div', { className: 'col-6 col-md-2' }, [
        el('label', { className: 'nx-form-label', text: 'From Date' }),
        startInput,
      ]),
      el('div', { className: 'col-6 col-md-2' }, [
        el('label', { className: 'nx-form-label', text: 'To Date' }),
        endInput,
      ]),
    ]),
  ]);

  const reportArea = el('div');
  root.append(header, filters, reportArea);

  const onFilterChange = () => {
    state.type = typeSelect.value;
    state.category = catSelect.value;
    state.supplier = supSelect.value;
    state.startDate = startInput.value;
    state.endDate = endInput.value;
    loadReport();
  };

  [typeSelect, catSelect, supSelect, startInput, endInput].forEach((node) =>
    node.addEventListener('change', onFilterChange)
  );

  async function handleExportCsv() {
    try {
      const csv = await reportService.exportCsvText(state);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `nexstock-${state.type}-report-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('CSV report exported successfully', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function loadDropdowns() {
    try {
      const [cRes, sRes] = await Promise.all([
        categoryService.list({ limit: 100 }),
        supplierService.list({ limit: 100 }),
      ]);
      (cRes.data || []).forEach((c) => catSelect.appendChild(el('option', { attrs: { value: c._id }, text: c.name })));
      (sRes.data || []).forEach((s) =>
        supSelect.appendChild(el('option', { attrs: { value: s._id }, text: s.companyName || s.name }))
      );
    } catch {
      // Optional filters
    }
  }

  async function loadReport() {
    clear(reportArea);
    reportArea.appendChild(createSkeletonRows(5, 50));
    const signal = scope.nextSignal();

    try {
      const res = await reportService.getReport(state, signal);
      const { type, rows = [], summary = {} } = res.data;

      clear(reportArea);

      // Summary Strip
      const summaryEntries = Object.entries(summary).map(([k, v]) => {
        const label = k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
        const formatted = k.toLowerCase().includes('value') || k.toLowerCase().includes('cost') || k.toLowerCase().includes('profit')
          ? formatCurrency(v)
          : formatNumber(v);
        return el('div', { className: 'kpi-card' }, [
          el('div', { className: 'kpi-label mb-1', text: label }),
          el('div', { className: 'h4 fw-bold mb-0', text: formatted }),
        ]);
      });

      reportArea.appendChild(el('div', { className: 'kpi-grid mb-3' }, summaryEntries));

      const card = el('div', { className: 'nx-card' });
      if (rows.length === 0) {
        card.appendChild(
          createEmptyState({
            iconName: 'bi-file-earmark-text',
            title: 'No report records found',
            description: 'Try widening your date range or removing category/supplier filters.',
          })
        );
        reportArea.appendChild(card);
        return;
      }

      const { columns, rowCells } = buildReportColumns(type);
      const tbody = el('tbody');
      rows.forEach((r) => {
        tbody.appendChild(
          el(
            'tr',
            {},
            rowCells(r).map((cellText) => el('td', { text: cellText }))
          )
        );
      });

      card.appendChild(
        el('div', { className: 'nx-table-wrap' }, [
          el('table', { className: 'nx-table' }, [
            el('thead', {}, [el('tr', {}, columns.map((c) => el('th', { text: c })))]),
            tbody,
          ]),
        ])
      );
      reportArea.appendChild(card);
    } catch (err) {
      if (err.isAborted) return;
      clear(reportArea);
      reportArea.appendChild(
        createErrorState({
          title: 'Failed to generate report',
          message: err.message,
          onRetry: loadReport,
        })
      );
    }
  }

  await loadDropdowns();
  await loadReport();
  return () => scope.abort();
}

function buildReportColumns(type) {
  if (type === 'transactions') {
    return {
      columns: ['Reference', 'Product', 'SKU', 'Type', 'Qty', 'Balance', 'Reason', 'Timestamp'],
      rowCells: (r) => [
        r.reference,
        r.productName,
        r.sku,
        r.type,
        String(r.quantity),
        `${r.previousStock} → ${r.updatedStock}`,
        r.reason,
        formatDateTime(r.transactionDate),
      ],
    };
  }
  if (type === 'supplier-wise' || type === 'category-wise') {
    return {
      columns: [
        type === 'supplier-wise' ? 'Supplier' : 'Category',
        'Products',
        'Total Units',
        'Low Stock',
        'Out of Stock',
        'Purchase Value',
        'Selling Value',
        'Est. Margin',
      ],
      rowCells: (r) => [
        r.name,
        formatNumber(r.productCount),
        formatNumber(r.totalUnits),
        formatNumber(r.lowStockCount),
        formatNumber(r.outOfStockCount),
        formatCurrency(r.totalPurchaseValue),
        formatCurrency(r.totalSellingValue),
        formatCurrency(r.estimatedMargin),
      ],
    };
  }
  if (type === 'low-stock' || type === 'out-of-stock') {
    return {
      columns: ['SKU', 'Product', 'Category', 'Supplier', 'Stock', 'Reorder', 'Suggested Restock', 'Est. Cost'],
      rowCells: (r) => [
        r.sku,
        r.name,
        r.category,
        r.supplier,
        `${r.quantity} ${r.unit || ''}`,
        String(r.reorderLevel),
        String(r.suggestedRestock),
        formatCurrency(r.estimatedRestockCost),
      ],
    };
  }
  return {
    columns: ['SKU', 'Product', 'Category', 'Supplier', 'Qty', 'Cost', 'Selling', 'Total Cost', 'Total Selling', 'Status'],
    rowCells: (r) => [
      r.sku,
      r.name,
      r.category,
      r.supplier,
      `${r.quantity} ${r.unit || ''}`,
      formatCurrency(r.purchasePrice),
      formatCurrency(r.sellingPrice),
      formatCurrency(r.purchaseValue),
      formatCurrency(r.sellingValue),
      r.stockStatus,
    ],
  };
}
