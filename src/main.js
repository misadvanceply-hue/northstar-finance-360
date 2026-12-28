import defaultFinanceData from './data/defaultFinanceData.json';
import {
  esc, fmt, intFmt, fiscal, fiscalLabel, monthLabel, calc, getPrevious, monthly, branked, score,
} from './engine/finance.js';
import { drawAllCharts } from './engine/charts.js';
import { wireSortableTables, renderTable } from './engine/tables.js';
import {
  parseSpreadsheetFile, detectSchemaAndConvert, downloadTemplate, exportWorkbook, exportArrayToCSV,
} from './engine/upload.js';
import {
  PAGES, renderOverview, renderPL, renderBS, renderCash, renderPlan,
  renderAging, renderWC, renderBranch, renderKRA, renderControls, renderLive,
} from './views/pages.js';
import { renderAllTablesView, buildAllTablesExportMap } from './views/allTablesView.js';

const $ = (id) => document.getElementById(id);

// Application State
let activeData = defaultFinanceData;
let datasetMeta = {
  isCustom: false,
  label: 'Northstar 360 · Default',
  sourceRecords: '945,899',
  journals: '181,953',
  periods: defaultFinanceData.records.length,
};
let uploadedWorkbook = null; // { fileName, sheetNames, sheets, activeSheet }
let pendingUpload = null;    // staged in upload dialog before clicking "Load into dashboard"

let page = 'overview';
let embedUrl = '';
let filterStatus = 'all';
let allTablesFilter = 'all';
let allTablesSearch = '';
let lastExport = [];
let lastTableSections = [];
let chartRegistry = [];

/* =========================================================
   Theme Management (Modern Web Guidance dark-mode-toggle)
   ========================================================= */
function getSystemTheme() {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function getEffectiveTheme() {
  const metaContent = document.querySelector('meta[name="color-scheme"]')?.content;
  if (metaContent === 'dark' || metaContent === 'light') return metaContent;
  return getSystemTheme();
}

function applyTheme(storedValue) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) meta.content = storedValue || 'light dark';
  document.documentElement.dataset.theme = storedValue || getSystemTheme();
  drawAllCharts(chartRegistry, false);
}

function toggleTheme() {
  const current = getEffectiveTheme();
  const target = current === 'dark' ? 'light' : 'dark';
  const system = getSystemTheme();
  let nextStored = null;

  try {
    if (target === system) {
      localStorage.removeItem('color-scheme');
      nextStored = null;
    } else {
      localStorage.setItem('color-scheme', target);
      nextStored = target;
    }
  } catch {
    nextStored = target;
  }

  applyTheme(nextStored);
  showToast(`Switched to ${target} mode`);
}

window.addEventListener('storage', (e) => {
  if (e.key === 'color-scheme') {
    applyTheme(e.newValue);
  }
});

window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  try {
    const saved = localStorage.getItem('color-scheme');
    if (!saved) applyTheme(null);
  } catch {
    applyTheme(null);
  }
});

/* =========================================================
   Toast Notifications
   ========================================================= */
function showToast(message, isError = false) {
  const container = $('toastContainer');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'toast' + (isError ? ' error' : '');
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    el.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, 3200);
}

/* =========================================================
   KPI Count-Up Animation
   ========================================================= */
function animateKpiNumbers() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const els = document.querySelectorAll('.kpi-value[data-count]');
  const duration = 560;
  const start = performance.now();

  const items = [...els]
    .map((el) => ({
      el,
      target: Number(el.dataset.count),
      prefix: el.dataset.prefix || '',
      suffix: el.dataset.suffix || '',
      decimals: Number(el.dataset.decimals ?? 2),
    }))
    .filter((x) => Number.isFinite(x.target));

  if (!items.length) return;

  const step = (now) => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    for (const item of items) {
      const val = item.target * eased;
      item.el.innerHTML = `${item.prefix}${fmt.format(val)}${item.suffix}`;
    }
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* =========================================================
   Filters & Data Scoping
   ========================================================= */
function populateFilters(preserveSelection = false) {
  const fyEl = $('fy');
  const regEl = $('region');
  const prevFy = fyEl.value;
  const prevReg = regEl.value;

  const fys = [...new Set(activeData.months.map(fiscal))].sort();
  fyEl.innerHTML =
    '<option value="all">All financial years</option>' +
    fys.map((y) => `<option value="${y}">${fiscalLabel(y)}</option>`).join('');

  if (preserveSelection && (prevFy === 'all' || fys.includes(prevFy))) {
    fyEl.value = prevFy;
  } else {
    fyEl.value = fys.at(-1) || 'all';
  }

  const regs = [...new Set(activeData.branches.map((b) => b.region))].sort();
  regEl.innerHTML =
    '<option value="all">All regions</option>' +
    regs.map((r) => `<option value="${esc(r)}">${esc(r)}</option>`).join('');

  if (preserveSelection && (prevReg === 'all' || regs.includes(prevReg))) {
    regEl.value = prevReg;
  } else {
    regEl.value = 'all';
  }

  updateMonthOptions();
  updateBranchOptions();
}

function updateMonthOptions() {
  const prev = $('month').value;
  const fy = $('fy').value;
  const ms = activeData.months.filter((m) => fy === 'all' || fiscal(m) === fy);
  $('month').innerHTML =
    '<option value="all">Full period</option>' +
    ms.map((m) => `<option value="${m}">${monthLabel(m)}</option>`).join('');
  if (ms.includes(prev)) $('month').value = prev;
}

function updateBranchOptions() {
  const old = $('branch').value;
  const reg = $('region').value;
  const bs = activeData.branches.filter((b) => reg === 'all' || b.region === reg);
  $('branch').innerHTML =
    '<option value="all">All branches</option>' +
    bs.map((b) => `<option value="${b.id}">${esc(b.name)}</option>`).join('');
  if (bs.some((b) => String(b.id) === old)) $('branch').value = old;
}

function getSelectedRows() {
  const fy = $('fy').value;
  const mo = $('month').value;
  const r = $('region').value;
  const b = $('branch').value;
  const bMap = new Map(activeData.branches.map((x) => [x.id, x]));

  return activeData.records.filter(
    (x) =>
      (fy === 'all' || fiscal(x.m) === fy) &&
      (mo === 'all' || x.m === mo) &&
      (r === 'all' || bMap.get(x.b)?.region === r) &&
      (b === 'all' || String(x.b) === b)
  );
}

function getUploadedTableView() {
  if (!uploadedWorkbook) return null;
  const sheet = uploadedWorkbook.sheets[uploadedWorkbook.activeSheet];
  if (!sheet) return null;
  return {
    fileName: uploadedWorkbook.fileName,
    activeSheet: uploadedWorkbook.activeSheet,
    sheetNames: uploadedWorkbook.sheetNames,
    headers: sheet.headers,
    rows: sheet.rows,
  };
}

function updateDataStatusUI() {
  const pill = $('dataPill');
  const pillText = $('dataPillText');
  const banner = $('customDataBanner');
  const wsSource = $('workspaceSourceLabel');
  const wsBadge = $('workspaceBadge');
  const statusSub = $('statusSub');

  if (datasetMeta.isCustom || uploadedWorkbook) {
    pill?.classList.add('custom');
    if (pillText) pillText.textContent = uploadedWorkbook ? uploadedWorkbook.fileName : datasetMeta.label;
    if (wsSource) wsSource.textContent = uploadedWorkbook ? uploadedWorkbook.fileName : 'Custom dataset';
    if (wsBadge) wsBadge.textContent = 'UPLOADED';
    if (statusSub) statusSub.textContent = `${intFmt.format(activeData.records.length)} active periods`;
    if (banner) {
      banner.hidden = false;
      $('customBannerTitle').textContent = datasetMeta.isCustom
        ? `Financial dataset active: ${uploadedWorkbook?.fileName || 'Uploaded file'}`
        : `Custom spreadsheet loaded: ${uploadedWorkbook?.fileName}`;
      $('customBannerMeta').textContent = datasetMeta.isCustom
        ? `All KPIs, charts & tables recalculated from your file (${intFmt.format(activeData.records.length)} branch-month records).`
        : `Showing your uploaded table in the "All Data Tables" tab alongside Northstar financial tables.`;
    }
  } else {
    pill?.classList.remove('custom');
    if (pillText) pillText.textContent = 'Northstar 360 · Default';
    if (wsSource) wsSource.textContent = 'Default 36-mo dataset';
    if (wsBadge) wsBadge.textContent = 'LIVE';
    if (statusSub) statusSub.textContent = '432 reconciled periods';
    if (banner) banner.hidden = true;
  }
}

/* =========================================================
   Main Render Pipeline
   ========================================================= */
function renderCore() {
  chartRegistry = [];
  const currentRows = getSelectedRows();
  const m = calc(currentRows);
  const prev = calc(getPrevious(currentRows, activeData.records));
  const mo = monthly(currentRows);
  const bs = branked(currentRows, activeData.branches);
  const kras = score(m);
  const p = PAGES.find((x) => x.id === page) || PAGES[0];

  $('breadcrumb').textContent = p.name;
  $('pageTitle').textContent = p.title;
  $('pageDesc').textContent = p.desc;
  $('sectionLabel').textContent =
    page === 'overview'
      ? 'EXECUTIVE OVERVIEW'
      : page === 'tables'
        ? 'UNIFIED DATA REPOSITORY'
        : page === 'live'
          ? 'CONNECTED EXPERIENCE'
          : 'FINANCIAL INTELLIGENCE';

  $('filters').hidden = page === 'live';
  $('exportBtn').disabled = page === 'live';

  $('nav').querySelectorAll('button').forEach((btn) => {
    const isAct = btn.dataset.page === page;
    btn.classList.toggle('active', isAct);
    btn.setAttribute('aria-current', isAct ? 'page' : 'false');
  });

  const uploadedTable = getUploadedTableView();
  let html = '';
  lastExport = [];
  lastTableSections = [];

  if (page !== 'live' && !currentRows.length && !(page === 'tables' && uploadedTable)) {
    html = '<div class="panel empty">No data matches the selected filters. Try clicking <strong>Reset</strong> above.</div>';
  } else if (page === 'tables') {
    const res = renderAllTablesView(
      { m, bs, kras, currentRows, branches: activeData.branches, uploadedTable },
      allTablesFilter,
      allTablesSearch
    );
    html = res.html;
    lastTableSections = res.sections;
    lastExport = res.sections[0]?.exportData || [];
  } else {
    const renderers = {
      overview: () => renderOverview({ m, prev, mo, bs, kras, chartRegistry }),
      pl: () => renderPL({ m, mo, chartRegistry }),
      bs: () => renderBS({ m, mo, chartRegistry }),
      cash: () => renderCash({ m, mo, chartRegistry }),
      plan: () => renderPlan({ m, mo, chartRegistry }),
      ar: () => renderAging({ m, mo, bs, kind: 'ar', chartRegistry }),
      ap: () => renderAging({ m, mo, bs, kind: 'ap', chartRegistry }),
      wc: () => renderWC({ m, mo, chartRegistry }),
      branch: () => renderBranch({ m, bs, chartRegistry }),
      kra: () => renderKRA({ kras, filterStatus }),
      controls: () => renderControls({ m, datasetMeta }),
      live: () => renderLive({ embedUrl }),
    };
    const result = renderers[page]();
    html = result.html;
    lastExport = result.exportRows || [];
  }

  $('report').innerHTML = html;
  $('footerScope').textContent = m.monthset.length
    ? `${monthLabel(m.monthset[0])} – ${monthLabel(m.monthset.at(-1))} · ${bs.length} branch${bs.length === 1 ? '' : 'es'}`
    : 'No selected rows';

  wirePageInteractions();
  wireSortableTables($('report'));

  if (page === 'tables' && allTablesSearch) {
    applyAllTablesSearchFilter(allTablesSearch);
  }

  requestAnimationFrame(() => {
    drawAllCharts(chartRegistry, true);
    animateKpiNumbers();
  });
}

function render(useViewTransition = false) {
  if (
    useViewTransition &&
    typeof document.startViewTransition === 'function' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    document.startViewTransition(() => renderCore());
  } else {
    renderCore();
  }
}

function wirePageInteractions() {
  $('statusFilter')?.addEventListener('change', (e) => {
    filterStatus = e.target.value;
    render(false);
  });
  $('connectReport')?.addEventListener('click', openEmbedDialog);
  $('changeEmbed')?.addEventListener('click', openEmbedDialog);

  // All Data Tables controls
  const searchInput = $('allTablesSearch');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      allTablesSearch = e.target.value;
      applyAllTablesSearchFilter(allTablesSearch);
    });
  }

  $('inlineUploadBtn')?.addEventListener('click', openUploadDialog);
  $('inlineExportAllBtn')?.addEventListener('click', handleExportAllExcel);

  $('uploadedSheetSwitch')?.addEventListener('change', (e) => {
    if (!uploadedWorkbook) return;
    uploadedWorkbook.activeSheet = e.target.value;
    render(false);
  });
}

function applyAllTablesSearchFilter(query) {
  const q = query.trim().toLowerCase();
  const stack = $('allTablesStack');
  if (!stack) return;

  for (const card of stack.querySelectorAll('[data-table-card]')) {
    const tblId = card.dataset.tableCard;
    const tbody = card.querySelector('tbody');
    if (!tbody) continue;

    let visibleCount = 0;
    for (const tr of tbody.rows) {
      const hay = tr.dataset.search || tr.textContent.toLowerCase();
      const match = !q || hay.includes(q);
      tr.hidden = !match;
      if (match) visibleCount++;
    }

    const badge = card.querySelector(`[data-count-badge="${tblId}"]`);
    if (badge) {
      badge.textContent = q ? `${visibleCount} match${visibleCount === 1 ? '' : 'es'}` : `${tbody.rows.length} rows`;
    }
    card.hidden = Boolean(q && visibleCount === 0);
  }
}

function setPage(id) {
  if (!PAGES.some((p) => p.id === id)) return;
  if (page === id) {
    closeMobileSidebar();
    return;
  }
  page = id;
  closeMobileSidebar();
  render(true);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* =========================================================
   Excel / CSV Upload Modal & Workflow
   ========================================================= */
function openUploadDialog() {
  pendingUpload = null;
  $('uploadError').textContent = '';
  $('uploadPreview').hidden = true;
  $('applyUploadBtn').disabled = true;
  $('fileInput').value = '';
  $('uploadDialog').showModal();
}

async function handleFileSelection(file) {
  if (!file) return;
  $('uploadError').textContent = '';
  try {
    const parsed = await parseSpreadsheetFile(file);
    pendingUpload = {
      ...parsed,
      activeSheet: parsed.sheetNames[0],
    };
    renderUploadPreview();
  } catch (err) {
    pendingUpload = null;
    $('uploadPreview').hidden = true;
    $('applyUploadBtn').disabled = true;
    $('uploadError').textContent = err?.message || 'Could not parse this file. Please upload a valid .xlsx, .xls, or .csv file.';
  }
}

function renderUploadPreview() {
  if (!pendingUpload) return;
  const sheet = pendingUpload.sheets[pendingUpload.activeSheet];
  if (!sheet || !sheet.headers.length) {
    $('uploadError').textContent = 'The selected sheet appears to be empty.';
    $('applyUploadBtn').disabled = true;
    return;
  }

  $('uploadError').textContent = '';
  const detected = detectSchemaAndConvert(sheet.headers, sheet.rows);
  pendingUpload.detected = detected;

  $('previewFileName').textContent = pendingUpload.fileName;
  $('previewMeta').textContent = `${intFmt.format(sheet.rows.length)} rows · ${sheet.headers.length} columns`;

  const badge = $('previewModeBadge');
  if (detected.mode === 'financial') {
    badge.textContent = `Full Financial Sync (${detected.unitLabel})`;
  } else {
    badge.textContent = 'Universal Tabular Mode';
  }

  const sheetWrap = $('sheetSelectorWrap');
  const sheetSel = $('sheetSelector');
  if (pendingUpload.sheetNames.length > 1) {
    sheetWrap.hidden = false;
    sheetSel.innerHTML = pendingUpload.sheetNames
      .map((s) => `<option value="${esc(s)}" ${s === pendingUpload.activeSheet ? 'selected' : ''}>${esc(s)}</option>`)
      .join('');
  } else {
    sheetWrap.hidden = true;
  }

  $('previewTableWrap').innerHTML = renderTable({
    id: 'uploadPreviewTbl',
    caption: 'Uploaded file preview',
    headers: sheet.headers.slice(0, 12).map((h) => ({ label: h, type: 'text', align: 'left', sortable: false })),
    rows: sheet.rows.slice(0, 6).map((r) => ({
      cells: r.slice(0, 12).map((c) => esc(c)),
    })),
    sortable: false,
  });

  $('uploadPreview').hidden = false;
  $('applyUploadBtn').disabled = false;
}

function applyUploadedData() {
  if (!pendingUpload) return;
  uploadedWorkbook = {
    fileName: pendingUpload.fileName,
    sheetNames: pendingUpload.sheetNames,
    sheets: pendingUpload.sheets,
    activeSheet: pendingUpload.activeSheet,
  };

  if (pendingUpload.detected?.mode === 'financial' && pendingUpload.detected.financeData) {
    activeData = pendingUpload.detected.financeData;
    datasetMeta = {
      isCustom: true,
      label: pendingUpload.fileName,
      sourceRecords: intFmt.format(pendingUpload.sheets[pendingUpload.activeSheet].rows.length),
      journals: 'Client-reconciled',
      periods: activeData.records.length,
    };
    populateFilters(false);
    showToast(`Loaded "${pendingUpload.fileName}" — all KPIs, charts & tables updated!`);
  } else {
    showToast(`Loaded "${pendingUpload.fileName}" into All Data Tables!`);
  }

  updateDataStatusUI();
  $('uploadDialog').close();

  // Navigate to All Data Tables so user immediately sees their uploaded data in context
  allTablesFilter = 'all';
  allTablesSearch = '';
  page = 'tables';
  render(true);
}

function restoreDefaultDataset() {
  activeData = defaultFinanceData;
  uploadedWorkbook = null;
  datasetMeta = {
    isCustom: false,
    label: 'Northstar 360 · Default',
    sourceRecords: '945,899',
    journals: '181,953',
    periods: defaultFinanceData.records.length,
  };
  allTablesFilter = 'all';
  allTablesSearch = '';
  populateFilters(false);
  updateDataStatusUI();
  render(true);
  showToast('Restored default Northstar Finance 360 dataset');
}

/* =========================================================
   Exports (CSV + Multi-Sheet Excel Workbook)
   ========================================================= */
function handleExportCSV() {
  if (!lastExport.length) return;
  const suffix = $('month').value === 'all' ? $('fy').value : $('month').value;
  exportArrayToCSV(lastExport, `Northstar_${page}_${suffix}.csv`);
  showToast('Exported CSV file');
}

function handleExportAllExcel() {
  const currentRows = getSelectedRows();
  const m = calc(currentRows);
  const bs = branked(currentRows, activeData.branches);
  const kras = score(m);
  const sheetsMap = buildAllTablesExportMap({
    m,
    bs,
    kras,
    currentRows,
    branches: activeData.branches,
    uploadedTable: getUploadedTableView(),
  });
  const suffix = $('month').value === 'all' ? $('fy').value : $('month').value;
  exportWorkbook(sheetsMap, `Northstar_Finance360_All_Tables_${suffix}.xlsx`);
  showToast('Exported multi-sheet Excel workbook (.xlsx)');
}

/* =========================================================
   Power BI Dialog & Mobile Drawer
   ========================================================= */
function openEmbedDialog() {
  $('embedUrl').value = embedUrl;
  $('embedError').textContent = '';
  $('embedDialog').showModal();
}

function openMobileSidebar() {
  $('sidebar').classList.add('open');
  $('mobileBackdrop').hidden = false;
}

function closeMobileSidebar() {
  $('sidebar').classList.remove('open');
  $('mobileBackdrop').hidden = true;
}

/* =========================================================
   Dialog light-dismiss fallback (Modern Web Guidance)
   ========================================================= */
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const isOutside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = isOutside(e, dialog);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutside(e, dialog)) dialog.close();
    });
  }
}

/* =========================================================
   Bootstrap & Event Wiring
   ========================================================= */
function init() {
  // Build sidebar nav
  $('nav').innerHTML = PAGES.map(
    (p) =>
      `<button type="button" class="nav-item" data-page="${p.id}">
        <span class="nav-icon" aria-hidden="true">${p.icon}</span>
        <span>${esc(p.name)}</span>
        ${p.badge ? `<span class="nav-pill">${esc(p.badge)}</span>` : ''}
      </button>`
  ).join('');

  populateFilters(false);
  updateDataStatusUI();

  // Filter listeners
  $('fy').addEventListener('change', () => {
    updateMonthOptions();
    render(false);
  });
  $('month').addEventListener('change', () => render(false));
  $('region').addEventListener('change', () => {
    updateBranchOptions();
    render(false);
  });
  $('branch').addEventListener('change', () => render(false));
  $('resetBtn').addEventListener('click', () => {
    populateFilters(false);
    render(false);
    showToast('Filters reset');
  });

  // Delegated click handlers
  document.addEventListener('click', (e) => {
    const navBtn = e.target.closest('[data-page]');
    if (navBtn) {
      setPage(navBtn.dataset.page);
      return;
    }

    const branchBtn = e.target.closest('[data-branch]');
    if (branchBtn) {
      $('branch').value = branchBtn.dataset.branch;
      render(false);
      showToast('Filtered by branch');
      return;
    }

    const tblFilterBtn = e.target.closest('[data-table-filter]');
    if (tblFilterBtn) {
      allTablesFilter = tblFilterBtn.dataset.tableFilter;
      render(false);
      return;
    }

    const expSecBtn = e.target.closest('[data-export-section]');
    if (expSecBtn) {
      const sec = lastTableSections.find((s) => s.id === expSecBtn.dataset.exportSection);
      if (sec?.exportData?.length) {
        exportArrayToCSV(sec.exportData, `Northstar_${sec.shortName.replace(/\s+/g, '_')}.csv`);
        showToast(`Exported ${sec.shortName} CSV`);
      }
      return;
    }

    if (e.target.closest('.close-dialog')) {
      e.target.closest('dialog')?.close();
    }
  });

  // Topbar & Sidebar actions
  $('themeToggle').addEventListener('click', toggleTheme);
  $('mobileMenu').addEventListener('click', openMobileSidebar);
  $('sidebarClose').addEventListener('click', closeMobileSidebar);
  $('mobileBackdrop').addEventListener('click', closeMobileSidebar);
  $('profile').addEventListener('click', () => $('about').showModal());
  $('liveBtn').addEventListener('click', () => setPage('live'));
  $('exportBtn').addEventListener('click', handleExportCSV);
  $('exportExcelBtn').addEventListener('click', handleExportAllExcel);

  // Upload triggers
  $('topUploadBtn').addEventListener('click', openUploadDialog);
  $('sideUploadBtn').addEventListener('click', openUploadDialog);
  $('viewAllTablesBannerBtn').addEventListener('click', () => setPage('tables'));
  $('restoreDefaultBtn').addEventListener('click', restoreDefaultDataset);

  // Dropzone & file input
  const dropzone = $('dropzone');
  const fileInput = $('fileInput');
  dropzone.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fileInput.click();
    }
  });
  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('dragover');
  });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFileSelection(file);
  });
  fileInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) handleFileSelection(file);
  });

  $('sheetSelector').addEventListener('change', (e) => {
    if (!pendingUpload) return;
    pendingUpload.activeSheet = e.target.value;
    renderUploadPreview();
  });
  $('applyUploadBtn').addEventListener('click', applyUploadedData);
  $('downloadXlsxTemplate').addEventListener('click', () => downloadTemplate('xlsx'));
  $('downloadCsvTemplate').addEventListener('click', () => downloadTemplate('csv'));

  // Power BI connect
  $('connectBtn').addEventListener('click', () => {
    let u;
    try {
      u = new URL($('embedUrl').value);
      if (
        u.protocol !== 'https:' ||
        u.hostname !== 'app.powerbi.com' ||
        u.pathname.toLowerCase() !== '/reportembed' ||
        !u.searchParams.get('reportId')
      ) {
        throw new Error();
      }
    } catch {
      $('embedError').textContent = 'Enter a valid private reportEmbed URL from Power BI Service.';
      return;
    }
    embedUrl = u.href;
    $('embedDialog').close();
    setPage('live');
  });

  // Resize redraw
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => drawAllCharts(chartRegistry, false), 100);
  });

  render(false);
}

init();
