import { dashboardService } from '../services/dashboardService.js';
import { createAbortScope } from '../services/api.js';
import { el, clear, icon, createSkeletonRows, createErrorState } from '../utils/dom.js';
import { formatCurrency, formatNumber } from '../utils/formatters.js';
import { renderChart, destroyAllCharts } from '../components/charts.js';

export async function renderAnalyticsPage(container) {
  const scope = createAbortScope();
  let months = 6;
  destroyAllCharts();

  clear(container);
  const root = el('div', { className: 'page-enter' });
  container.appendChild(root);

  const rangeSelect = el('select', { className: 'nx-select', attrs: { 'aria-label': 'Select analytics horizon' } }, [
    el('option', { attrs: { value: '3' }, text: 'Last 3 Months' }),
    el('option', { attrs: { value: '6' }, text: 'Last 6 Months' }),
    el('option', { attrs: { value: '12' }, text: 'Last 12 Months' }),
  ]);
  rangeSelect.value = '6';

  const header = el('div', { className: 'nx-card mb-3 d-flex flex-wrap align-items-center justify-content-between gap-2' }, [
    el('div', {}, [
      el('h2', { className: 'h4 mb-1 fw-bold', text: 'Inventory Analytics' }),
      el('p', {
        className: 'text-secondary small mb-0',
        text: 'Deep-dive stock velocity, category valuation, and inventory health breakdowns.',
      }),
    ]),
    el('div', { attrs: { style: 'min-width:170px;' } }, [rangeSelect]),
  ]);

  const body = el('div');
  root.append(header, body);

  rangeSelect.addEventListener('change', (e) => {
    months = parseInt(e.target.value, 10) || 6;
    loadAnalytics();
  });

  async function loadAnalytics() {
    clear(body);
    body.appendChild(createSkeletonRows(5, 72));
    const signal = scope.nextSignal();

    try {
      const [statsRes, movementRes, distRes] = await Promise.all([
        dashboardService.getStats(signal),
        dashboardService.getStockMovement(months, signal),
        dashboardService.getCategoryDistribution(signal),
      ]);

      const stats = statsRes.data;
      const movement = movementRes.data;
      const dist = distRes.data || [];
      const monthly = movement.monthly || [];

      clear(body);

      const summaryRow = el('div', { className: 'kpi-grid mb-3' }, [
        buildMiniKpi('All-Time Stock In', formatNumber(movement.summary?.stockInUnits || 0), `${movement.summary?.stockInTransactions || 0} inbound txns`, 'bi-arrow-down-circle'),
        buildMiniKpi('All-Time Stock Out', formatNumber(movement.summary?.stockOutUnits || 0), `${movement.summary?.stockOutTransactions || 0} outbound txns`, 'bi-arrow-up-circle'),
        buildMiniKpi('Gross Margin Potential', formatCurrency(stats.potentialProfit), 'Selling minus cost value', 'bi-graph-up'),
        buildMiniKpi('30-Day Turnover', formatNumber((stats.recent30Days?.stockInUnits || 0) + (stats.recent30Days?.stockOutUnits || 0)), 'Units moved in last 30 days', 'bi-activity'),
      ]);

      const trendCanvas = el('canvas');
      const valueCanvas = el('canvas');
      const statusCanvas = el('canvas');
      const distCanvas = el('canvas');

      const grid1 = el('div', { className: 'charts-grid-2' }, [
        el('div', { className: 'nx-card' }, [
          el('h3', { className: 'nx-card-title mb-2', text: 'Stock Flow Velocity' }),
          el('div', { className: 'chart-canvas-wrap' }, [trendCanvas]),
        ]),
        el('div', { className: 'nx-card' }, [
          el('h3', { className: 'nx-card-title mb-2', text: 'Cost vs Selling Valuation by Category' }),
          el('div', { className: 'chart-canvas-wrap' }, [valueCanvas]),
        ]),
      ]);

      const grid2 = el('div', { className: 'charts-grid-2' }, [
        el('div', { className: 'nx-card' }, [
          el('h3', { className: 'nx-card-title mb-2', text: 'Category Stock Units Share' }),
          el('div', { className: 'chart-canvas-wrap' }, [distCanvas]),
        ]),
        el('div', { className: 'nx-card' }, [
          el('h3', { className: 'nx-card-title mb-2', text: 'Availability Status Distribution' }),
          el('div', { className: 'chart-canvas-wrap' }, [statusCanvas]),
        ]),
      ]);

      const tbody = el('tbody');
      dist.forEach((c) => {
        const margin = c.sellingValue - c.purchaseValue;
        tbody.appendChild(
          el('tr', {}, [
            el('td', { className: 'fw-semibold', text: c.name }),
            el('td', { text: formatNumber(c.productCount) }),
            el('td', { text: formatNumber(c.totalUnits) }),
            el('td', { text: formatCurrency(c.purchaseValue) }),
            el('td', { className: 'fw-semibold', text: formatCurrency(c.sellingValue) }),
            el('td', { className: 'text-success fw-semibold', text: formatCurrency(margin) }),
          ])
        );
      });

      const tableCard = el('div', { className: 'nx-card' }, [
        el('h3', { className: 'nx-card-title mb-3', text: 'Category Valuation Breakdown' }),
        el('div', { className: 'nx-table-wrap' }, [
          el('table', { className: 'nx-table' }, [
            el('thead', {}, [
              el('tr', {}, [
                el('th', { text: 'Category' }),
                el('th', { text: 'SKUs' }),
                el('th', { text: 'Total Units' }),
                el('th', { text: 'Cost Value' }),
                el('th', { text: 'Selling Value' }),
                el('th', { text: 'Projected Margin' }),
              ]),
            ]),
            tbody,
          ]),
        ]),
      ]);

      body.append(summaryRow, grid1, grid2, tableCard);

      renderChart('an-trend', trendCanvas, {
        type: 'line',
        data: {
          labels: monthly.map((m) => m.label),
          datasets: [
            {
              label: 'Stock In',
              data: monthly.map((m) => m.stockIn),
              borderColor: '#10B981',
              backgroundColor: 'rgba(16, 185, 129, 0.14)',
              fill: true,
              tension: 0.35,
            },
            {
              label: 'Stock Out',
              data: monthly.map((m) => m.stockOut),
              borderColor: '#3B82F6',
              backgroundColor: 'rgba(59, 130, 246, 0.12)',
              fill: true,
              tension: 0.35,
            },
          ],
        },
      });

      const topDist = dist.slice(0, 8);
      renderChart('an-val', valueCanvas, {
        type: 'bar',
        data: {
          labels: topDist.map((d) => d.name),
          datasets: [
            { label: 'Cost Value', data: topDist.map((d) => d.purchaseValue), backgroundColor: '#64748B', borderRadius: 5 },
            { label: 'Selling Value', data: topDist.map((d) => d.sellingValue), backgroundColor: '#10B981', borderRadius: 5 },
          ],
        },
      });

      const nonEmpty = dist.filter((d) => d.totalUnits > 0);
      renderChart('an-dist', distCanvas, {
        type: 'doughnut',
        data: {
          labels: nonEmpty.length ? nonEmpty.map((d) => d.name) : ['Empty'],
          datasets: [
            {
              data: nonEmpty.length ? nonEmpty.map((d) => d.totalUnits) : [1],
              backgroundColor: nonEmpty.length ? nonEmpty.map((d) => d.color || '#10B981') : ['#334155'],
              borderWidth: 0,
            },
          ],
        },
        options: { cutout: '62%' },
      });

      renderChart('an-status', statusCanvas, {
        type: 'bar',
        data: {
          labels: ['In Stock', 'Low Stock', 'Out of Stock'],
          datasets: [
            {
              label: 'Products',
              data: [stats.inStockProducts, stats.lowStockProducts, stats.outOfStockProducts],
              backgroundColor: ['#10B981', '#F59E0B', '#EF4444'],
              borderRadius: 6,
            },
          ],
        },
      });
    } catch (err) {
      if (err.isAborted) return;
      clear(body);
      body.appendChild(
        createErrorState({
          title: 'Failed to load analytics',
          message: err.message,
          onRetry: loadAnalytics,
        })
      );
    }
  }

  await loadAnalytics();
  return () => {
    scope.abort();
    destroyAllCharts();
  };
}

function buildMiniKpi(label, value, sub, iconName) {
  return el('div', { className: 'kpi-card' }, [
    el('div', { className: 'kpi-top' }, [
      el('span', { className: 'kpi-label', text: label }),
      el('div', { className: 'kpi-icon' }, [icon(iconName)]),
    ]),
    el('div', { className: 'kpi-value', text: value }),
    el('div', { className: 'kpi-sub', text: sub }),
  ]);
}
