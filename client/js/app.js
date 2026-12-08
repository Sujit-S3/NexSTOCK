import { matchRoute } from './router.js';
import { renderSidebar } from './components/sidebar.js';
import { renderTopbar } from './components/topbar.js';
import { systemService } from './services/systemService.js';
import { dashboardService } from './services/dashboardService.js';
import {
  getTheme,
  applyTheme,
  getSidebarCollapsed,
  setSidebarCollapsed,
} from './utils/uiPreferences.js';

let currentCleanup = null;
let currentRouteMeta = { title: 'Dashboard', breadcrumb: 'NexSTOCK / Overview' };
let lowStockAlertCount = 0;
let apiStatus = 'checking';

function getShell() {
  return document.getElementById('app-shell');
}

function closeMobileNav() {
  getShell()?.classList.remove('mobile-nav-open');
}

function toggleMobileNav() {
  getShell()?.classList.toggle('mobile-nav-open');
}

function toggleSidebarCollapse() {
  const shell = getShell();
  if (!shell) return;
  const collapsed = shell.classList.toggle('sidebar-collapsed');
  setSidebarCollapsed(collapsed);
}

function syncChrome() {
  const currentPath = window.location.pathname || '/dashboard';

  renderSidebar({
    currentPath,
    lowStockAlertCount,
    onNavigate: navigate,
  });

  renderTopbar({
    title: currentRouteMeta.title,
    breadcrumb: currentRouteMeta.breadcrumb,
    apiStatus,
    onToggleCollapse: toggleSidebarCollapse,
    onToggleMobileNav: toggleMobileNav,
    onToggleTheme: () => {
      const next = getTheme() === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      syncChrome();
      // Re-render chart pages so Chart.js axis colors match active theme
      if (['/dashboard', '/', '/analytics'].includes(window.location.pathname)) {
        renderCurrentRoute();
      }
    },
    onNavigate: navigate,
  });
}

async function refreshApiHealthAndBadge() {
  try {
    const [healthRes, statsRes] = await Promise.allSettled([
      systemService.getHealth(),
      dashboardService.getStats(),
    ]);

    apiStatus =
      healthRes.status === 'fulfilled' && healthRes.value?.success ? 'online' : 'offline';

    if (statsRes.status === 'fulfilled' && statsRes.value?.data) {
      const d = statsRes.value.data;
      lowStockAlertCount = (d.lowStockProducts || 0) + (d.outOfStockProducts || 0);
    }
  } catch {
    apiStatus = 'offline';
  }
  syncChrome();
}

const appContext = {
  navigate,
  updateLowStockBadge(count) {
    lowStockAlertCount = Number(count) || 0;
    syncChrome();
  },
  refreshLowStockBadge: refreshApiHealthAndBadge,
  syncThemeUi: syncChrome,
};

async function renderCurrentRoute() {
  const container = document.getElementById('page-container');
  if (!container) return;

  if (typeof currentCleanup === 'function') {
    currentCleanup();
    currentCleanup = null;
  }

  const matched = matchRoute(window.location.pathname);
  currentRouteMeta = { title: matched.title, breadcrumb: matched.breadcrumb };
  document.title = `${matched.title} — NexSTOCK`;

  closeMobileNav();
  syncChrome();

  const cleanup = await matched.render(container, appContext);
  if (typeof cleanup === 'function') {
    currentCleanup = cleanup;
  }

  document.getElementById('main-content')?.focus({ preventScroll: true });
}

export function navigate(targetPath) {
  const currentFull = `${window.location.pathname}${window.location.search}`;
  if (currentFull === targetPath) {
    closeMobileNav();
    return;
  }
  window.history.pushState({}, '', targetPath);
  renderCurrentRoute();
}

function initApp() {
  applyTheme(getTheme());

  if (getSidebarCollapsed()) {
    getShell()?.classList.add('sidebar-collapsed');
  }

  document.getElementById('sidebar-backdrop')?.addEventListener('click', closeMobileNav);
  window.addEventListener('popstate', renderCurrentRoute);

  renderCurrentRoute();
  refreshApiHealthAndBadge();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
