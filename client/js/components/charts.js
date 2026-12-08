const chartInstances = new Map();

export function destroyChart(key) {
  const existing = chartInstances.get(key);
  if (existing && typeof existing.destroy === 'function') {
    existing.destroy();
  }
  chartInstances.delete(key);
}

export function destroyAllCharts() {
  for (const key of Array.from(chartInstances.keys())) {
    destroyChart(key);
  }
}

function getChartThemeColors() {
  const isLight = document.documentElement.getAttribute('data-theme') === 'light';
  return {
    text: isLight ? '#475569' : '#94A3B8',
    grid: isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(148, 163, 184, 0.12)',
    surface: isLight ? '#FFFFFF' : '#0D1117',
  };
}

export function renderChart(key, canvas, config) {
  destroyChart(key);
  if (!canvas || typeof Chart === 'undefined') return null;

  const theme = getChartThemeColors();
  const baseOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: {
          color: theme.text,
          font: { family: 'Inter, sans-serif', size: 12 },
          usePointStyle: true,
        },
      },
      tooltip: {
        backgroundColor: '#0D1117',
        titleColor: '#F8FAFC',
        bodyColor: '#CBD5E1',
        borderColor: 'rgba(16, 185, 129, 0.35)',
        borderWidth: 1,
        padding: 10,
        cornerRadius: 8,
      },
    },
  };

  const mergedConfig = {
    ...config,
    options: {
      ...baseOptions,
      ...(config.options || {}),
      plugins: {
        ...baseOptions.plugins,
        ...(config.options?.plugins || {}),
      },
    },
  };

  if (mergedConfig.type !== 'doughnut' && mergedConfig.type !== 'pie') {
    mergedConfig.options.scales = {
      x: {
        ticks: { color: theme.text },
        grid: { color: theme.grid },
        ...(config.options?.scales?.x || {}),
      },
      y: {
        beginAtZero: true,
        ticks: { color: theme.text },
        grid: { color: theme.grid },
        ...(config.options?.scales?.y || {}),
      },
    };
  }

  const instance = new Chart(canvas.getContext('2d'), mergedConfig);
  chartInstances.set(key, instance);
  return instance;
}
