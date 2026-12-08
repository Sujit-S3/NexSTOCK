import { dashboardService } from '../services/dashboardService.js';
import { createAbortScope } from '../services/api.js';
import { el, clear, icon, createSkeletonRows, createErrorState, animateCounter } from '../utils/dom.js';
import { formatCurrency, formatNumber, formatDateTime, getStockBadgeInfo } from '../utils/formatters.js';
import { renderChart, destroyAllCharts } from '../components/charts.js';

export async function renderDashboardPage(container, ctx) {
  const scope = createAbortScope();
  destroyAllCharts();

  const wrapper = el('div', { className: 'page-enter' });
  clear(container);
  container.appendChild(wrapper);

  function showLoading() {
    clear(wrapper);
    wrapper.appendChild(createSkeletonRows(6, 72));
  }

  async function loadDashboard() {
    showLoading();
    const signal = scope.nextSignal();

    try {
      const [statsRes, movementRes, distRes, activityRes] = await Promise.all([
        dashboardService.getStats(signal),
        dashboardService.getStockMovement(6, signal),
        dashboardService.getCategoryDistribution(signal),
        dashboardService.getRecentActivity(8, signal),
      ]);

      const stats = statsRes.data;
      const movement = movementRes.data;
      const distribution = distRes.data || [];
      const activity = activityRes.data || { transactions: [], lowStockAlerts: [] };

      ctx.updateLowStockBadge((stats.lowStockProducts || 0) + (stats.outOfStockProducts || 0));
      renderContent(stats, movement, distribution, activity);
    } catch (err) {
      if (err.isAborted) return;
      clear(wrapper);
      wrapper.appendChild(
        createErrorState({
          title: 'Dashboard failed to load',
          message: err.message,
          onRetry: loadDashboard,
        })
      );
    }
  }

  function renderContent(stats, movement, distribution, activity) {
    clear(wrapper);

    // Hero Action Strip
    const hero = el('div', { className: 'nx-card mb-4 d-flex flex-wrap align-items-center justify-content-between gap-3' }, [
      el('div', {}, [
        el('div', { className: 'nx-badge nx-badge-success mb-2' }, [
          icon('bi-lightning-charge-fill'),
          el('span', { text: 'Live Inventory Intelligence' }),
        ]),
        el('h2', { className: 'h4 mb-1 fw-bold', text: 'Operations Command Center' }),
        el('p', {
          className: 'text-secondary mb-0 small',
          text: 'Real-time metrics aggregated directly from MongoDB inventory collections.',
        }),
      ]),
      el('div', { className: 'd-flex flex-wrap gap-2' }, [
        el(
          'button',
          {
            className: 'btn-nx-primary',
            attrs: { type: 'button' },
            on: { click: () => ctx.navigate('/stock-in') },
          },
          [icon('bi-box-arrow-in-down'), el('span', { text: 'Stock In' })]
        ),
        el(
          'button',
          {
            className: 'btn-nx-secondary',
            attrs: { type: 'button' },
            on: { click: () => ctx.navigate('/stock-out') },
          },
          [icon('bi-box-arrow-up'), el('span', { text: 'Stock Out' })]
        ),
        el(
          'button',
          {
            className: 'btn-nx-secondary',
            attrs: { type: 'button' },
            on: { click: () => ctx.navigate('/reports') },
          },
          [icon('bi-file-earmark-bar-graph'), el('span', { text: 'Reports' })]
        ),
      ]),
    ]);
    wrapper.appendChild(hero);

    // 8 KPI Cards
    const kpiDefs = [
      {
        label: 'Total Products',
        value: stats.totalProducts,
        format: formatNumber,
        sub: `${stats.archivedProducts} archived SKU(s)`,
        icon: 'bi-box-seam',
      },
      {
        label: 'Total Stock Units',
        value: stats.totalStockUnits,
        format: formatNumber,
        sub: `${stats.inStockProducts} healthy SKU(s)`,
        icon: 'bi-boxes',
      },
      {
        label: 'Inventory Cost Value',
        value: stats.totalPurchaseValue,
        format: formatCurrency,
        sub: 'Total purchase valuation',
        icon: 'bi-wallet2',
      },
      {
        label: 'Est. Selling Value',
        value: stats.totalSellingValue,
        format: formatCurrency,
        sub: `Margin: ${formatCurrency(stats.potentialProfit)}`,
        icon: 'bi-currency-dollar',
      },
      {
        label: 'Active Suppliers',
        value: stats.activeSuppliers,
        format: formatNumber,
        sub: `${stats.totalSuppliers} total registered`,
        icon: 'bi-truck',
      },
      {
        label: 'Total Categories',
        value: stats.totalCategories,
        format: formatNumber,
        sub: `${stats.totalTransactions} audit txns`,
        icon: 'bi-tags',
      },
      {
        label: 'Low-Stock Alerts',
        value: stats.lowStockProducts,
        format: formatNumber,
        sub: 'At or below reorder level',
        icon: 'bi-exclamation-triangle',
        color: '#F59E0B',
      },
      {
        label: 'Out-of-Stock Items',
        value: stats.outOfStockProducts,
        format: formatNumber,
        sub: 'Requires immediate restock',
        icon: 'bi-x-octagon',
        color: '#EF4444',
      },
    ];

    const kpiGrid = el('div', { className: 'kpi-grid' });
    kpiDefs.forEach((item) => {
      const valueEl = el('div', { className: 'kpi-value', text: item.format(0) });
      const iconStyle = item.color
        ? `background: ${item.color}22; color: ${item.color};`
        : undefined;

      const card = el('div', { className: 'kpi-card' }, [
        el('div', { className: 'kpi-top' }, [
          el('span', { className: 'kpi-label', text: item.label }),
          el('div', { className: 'kpi-icon', attrs: { style: iconStyle } }, [icon(item.icon)]),
        ]),
        valueEl,
        el('div', { className: 'kpi-sub', text: item.sub }),
      ]);
      kpiGrid.appendChild(card);
      animateCounter(valueEl, item.value, item.format);
    });
    wrapper.appendChild(kpiGrid);

    // Charts Row 1: Monthly Stock Movement Line + Stock-In vs Stock-Out Bar
    const row1 = el('div', { className: 'charts-grid-2' });

    const lineCanvas = el('canvas', { attrs: { 'aria-label': 'Monthly Stock Movement Chart' } });
    const lineCard = el('div', { className: 'nx-card' }, [
      el('div', { className: 'nx-card-header' }, [
        el('div', {}, [
          el('h3', { className: 'nx-card-title', text: 'Monthly Stock Movement' }),
          el('p', { className: 'nx-card-subtitle', text: 'Inbound vs outbound units (6 months)' }),
        ]),
      ]),
      el('div', { className: 'chart-canvas-wrap' }, [lineCanvas]),
    ]);

    const barCanvas = el('canvas', { attrs: { 'aria-label': 'Stock In vs Stock Out Bar Chart' } });
    const barCard = el('div', { className: 'nx-card' }, [
      el('div', { className: 'nx-card-header' }, [
        el('div', {}, [
          el('h3', { className: 'nx-card-title', text: 'Stock-In vs Stock-Out Volume' }),
          el('p', { className: 'nx-card-subtitle', text: 'Monthly inbound/outbound comparison' }),
        ]),
      ]),
      el('div', { className: 'chart-canvas-wrap' }, [barCanvas]),
    ]);

    row1.append(lineCard, barCard);
    wrapper.appendChild(row1);

    // Charts Row 2: Category Distribution Doughnut + Inventory Value by Category + Inventory Status
    const row2 = el('div', { className: 'charts-grid-3' });

    const valueCanvas = el('canvas', { attrs: { 'aria-label': 'Inventory Value by Category Chart' } });
    const valueCard = el('div', { className: 'nx-card' }, [
      el('div', { className: 'nx-card-header' }, [
        el('div', {}, [
          el('h3', { className: 'nx-card-title', text: 'Inventory Value by Category' }),
          el('p', { className: 'nx-card-subtitle', text: 'Estimated selling value across top categories' }),
        ]),
      ]),
      el('div', { className: 'chart-canvas-wrap' }, [valueCanvas]),
    ]);

    const catCanvas = el('canvas', { attrs: { 'aria-label': 'Category Distribution Chart' } });
    const catCard = el('div', { className: 'nx-card' }, [
      el('div', { className: 'nx-card-header' }, [
        el('div', {}, [
          el('h3', { className: 'nx-card-title', text: 'Category & Stock Health' }),
          el('p', { className: 'nx-card-subtitle', text: 'Product distribution by category' }),
        ]),
      ]),
      el('div', { className: 'chart-canvas-wrap' }, [catCanvas]),
    ]);

    row2.append(valueCard, catCard);
    wrapper.appendChild(row2);

    // Charts Row 3 (Status Breakdown) + Low Stock Alerts & Recent Activity
    const statusCanvas = el('canvas', { attrs: { 'aria-label': 'Inventory Status Breakdown Chart' } });
    const bottomGrid = el('div', { className: 'row g-3' }, [
      el('div', { className: 'col-12 col-xl-4' }, [
        el('div', { className: 'nx-card h-100' }, [
          el('div', { className: 'nx-card-header' }, [
            el('div', {}, [
              el('h3', { className: 'nx-card-title', text: 'Inventory Status' }),
              el('p', { className: 'nx-card-subtitle', text: 'In Stock vs Low Stock vs Out of Stock' }),
            ]),
          ]),
          el('div', { className: 'chart-canvas-wrap', attrs: { style: 'height:230px;' } }, [statusCanvas]),
        ]),
      ]),
      el('div', { className: 'col-12 col-xl-8' }, [
        el('div', { className: 'nx-card h-100' }, [
          el('div', { className: 'nx-card-header' }, [
            el('div', {}, [
              el('h3', { className: 'nx-card-title', text: 'Recent Inventory Transactions' }),
              el('p', { className: 'nx-card-subtitle', text: 'Latest append-only audit log entries' }),
            ]),
            el(
              'button',
              {
                className: 'btn-nx-secondary btn-sm',
                attrs: { type: 'button' },
                on: { click: () => ctx.navigate('/transactions') },
              },
              [el('span', { text: 'View All' }), icon('bi-arrow-right')]
            ),
          ]),
          buildRecentTransactionsTable(activity.transactions || [], ctx),
        ]),
      ]),
    ]);
    wrapper.appendChild(bottomGrid);

    // Low Stock Quick Action Table
    const alerts = activity.lowStockAlerts || [];
    if (alerts.length > 0) {
      const alertCard = el('div', { className: 'nx-card mt-3' }, [
        el('div', { className: 'nx-card-header' }, [
          el('div', {}, [
            el('h3', { className: 'nx-card-title', text: 'Low-Stock & Replenishment Watchlist' }),
            el('p', { className: 'nx-card-subtitle', text: 'Active items at or below configured reorder threshold' }),
          ]),
          el(
            'button',
            {
              className: 'btn-nx-secondary btn-sm',
              attrs: { type: 'button' },
              on: { click: () => ctx.navigate('/products?stockStatus=low-stock') },
            },
            [el('span', { text: 'Filter Low Stock' })]
          ),
        ]),
        buildLowStockTable(alerts, ctx),
      ]);
      wrapper.appendChild(alertCard);
    }

    // Render all Chart.js widgets
    const monthly = movement.monthly || [];
    renderChart('dash-line', lineCanvas, {
      type: 'line',
      data: {
        labels: monthly.map((m) => m.label),
        datasets: [
          {
            label: 'Stock In',
            data: monthly.map((m) => m.stockIn),
            borderColor: '#10B981',
            backgroundColor: 'rgba(16, 185, 129, 0.16)',
            fill: true,
            tension: 0.35,
          },
          {
            label: 'Stock Out',
            data: monthly.map((m) => m.stockOut),
            borderColor: '#F59E0B',
            backgroundColor: 'rgba(245, 158, 11, 0.1)',
            fill: true,
            tension: 0.35,
          },
        ],
      },
    });

    renderChart('dash-bar', barCanvas, {
      type: 'bar',
      data: {
        labels: monthly.map((m) => m.label),
        datasets: [
          {
            label: 'Stock In',
            data: monthly.map((m) => m.stockIn),
            backgroundColor: '#10B981',
            borderRadius: 6,
          },
          {
            label: 'Stock Out',
            data: monthly.map((m) => m.stockOut),
            backgroundColor: '#64748B',
            borderRadius: 6,
          },
        ],
      },
    });

    const topCats = distribution.slice(0, 8);
    renderChart('dash-value', valueCanvas, {
      type: 'bar',
      data: {
        labels: topCats.map((c) => c.name),
        datasets: [
          {
            label: 'Selling Value ($)',
            data: topCats.map((c) => c.sellingValue),
            backgroundColor: topCats.map((c) => c.color || '#10B981'),
            borderRadius: 6,
          },
        ],
      },
      options: {
        indexAxis: 'y',
      },
    });

    const activeCats = distribution.filter((c) => c.productCount > 0);
    renderChart('dash-cat', catCanvas, {
      type: 'doughnut',
      data: {
        labels: activeCats.length ? activeCats.map((c) => c.name) : ['No Products'],
        datasets: [
          {
            data: activeCats.length ? activeCats.map((c) => c.productCount) : [1],
            backgroundColor: activeCats.length
              ? activeCats.map((c) => c.color || '#10B981')
              : ['#334155'],
            borderWidth: 0,
          },
        ],
      },
      options: { cutout: '64%' },
    });

    renderChart('dash-status', statusCanvas, {
      type: 'doughnut',
      data: {
        labels: ['In Stock', 'Low Stock', 'Out of Stock'],
        datasets: [
          {
            data: [stats.inStockProducts, stats.lowStockProducts, stats.outOfStockProducts],
            backgroundColor: ['#10B981', '#F59E0B', '#EF4444'],
            borderWidth: 0,
          },
        ],
      },
      options: { cutout: '66%' },
    });
  }

  await loadDashboard();
  return () => {
    scope.abort();
    destroyAllCharts();
  };
}

function buildRecentTransactionsTable(transactions, ctx) {
  if (!transactions.length) {
    return el('p', { className: 'text-secondary small mb-0', text: 'No inventory transactions recorded yet.' });
  }

  const tbody = el('tbody');
  transactions.forEach((tx) => {
    const isIn = tx.type === 'STOCK_IN';
    tbody.appendChild(
      el('tr', {}, [
        el('td', { className: 'fw-semibold font-monospace small', text: tx.reference }),
        el('td', {}, [
          el(
            'a',
            {
              href: tx.product?._id ? `/products/${tx.product._id}` : '/products',
              className: 'fw-medium',
              on: {
                click: (e) => {
                  e.preventDefault();
                  if (tx.product?._id) ctx.navigate(`/products/${tx.product._id}`);
                },
              },
            },
            tx.product?.name || 'Unknown Product'
          ),
        ]),
        el('td', {}, [
          el('span', { className: `nx-badge ${isIn ? 'nx-badge-success' : 'nx-badge-warning'}` }, [
            icon(isIn ? 'bi-arrow-down-left' : 'bi-arrow-up-right'),
            el('span', { text: isIn ? 'STOCK IN' : 'STOCK OUT' }),
          ]),
        ]),
        el('td', { className: 'fw-bold', text: `${isIn ? '+' : '-'}${tx.quantity}` }),
        el('td', { className: 'text-secondary small', text: `${tx.previousStock} → ${tx.updatedStock}` }),
        el('td', { className: 'text-secondary small', text: formatDateTime(tx.transactionDate) }),
      ])
    );
  });

  return el('div', { className: 'nx-table-wrap' }, [
    el('table', { className: 'nx-table' }, [
      el('thead', {}, [
        el('tr', {}, [
          el('th', { text: 'Reference' }),
          el('th', { text: 'Product' }),
          el('th', { text: 'Type' }),
          el('th', { text: 'Qty' }),
          el('th', { text: 'Balance' }),
          el('th', { text: 'Timestamp' }),
        ]),
      ]),
      tbody,
    ]),
  ]);
}

function buildLowStockTable(alerts, ctx) {
  const tbody = el('tbody');
  alerts.forEach((item) => {
    const badge = getStockBadgeInfo(item.quantity, item.reorderLevel);
    tbody.appendChild(
      el('tr', {}, [
        el('td', { className: 'fw-semibold', text: item.name }),
        el('td', { className: 'font-monospace small text-secondary', text: item.sku }),
        el('td', { className: 'fw-bold', text: `${item.quantity} ${item.unit || 'pcs'}` }),
        el('td', { className: 'text-secondary', text: String(item.reorderLevel) }),
        el('td', {}, [el('span', { className: `nx-badge ${badge.badgeClass}`, text: badge.label })]),
        el('td', {}, [
          el(
            'button',
            {
              className: 'btn-nx-primary btn-sm',
              attrs: { type: 'button' },
              on: { click: () => ctx.navigate(`/stock-in?product=${item._id}`) },
            },
            [icon('bi-plus-circle'), el('span', { text: 'Restock' })]
          ),
        ]),
      ])
    );
  });

  return el('div', { className: 'nx-table-wrap' }, [
    el('table', { className: 'nx-table' }, [
      el('thead', {}, [
        el('tr', {}, [
          el('th', { text: 'Product' }),
          el('th', { text: 'SKU' }),
          el('th', { text: 'Current Qty' }),
          el('th', { text: 'Reorder Level' }),
          el('th', { text: 'Status' }),
          el('th', { text: 'Action' }),
        ]),
      ]),
      tbody,
    ]),
  ]);
}
