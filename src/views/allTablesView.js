import {
  esc, cash, cval, pct, dec, fmt, intFmt, monthLabel, ageKeys, ageLabels, getVal,
} from '../engine/finance.js';
import { renderTable } from '../engine/tables.js';

function chip(s, kind = 'neutral') {
  return `<span class="chip ${kind}">${esc(s)}</span>`;
}

function statusChip(s) {
  return chip(s, s === 'On track' ? 'good' : s === 'Action needed' ? 'bad' : s === 'Watch' ? 'warn' : 'neutral');
}

function varianceHtml(a, b, favourable = true) {
  const d = (a - b) * (favourable ? 1 : -1);
  return {
    html: `<span class="${d >= 0 ? 'positive' : 'negative'}">${d >= 0 ? '+' : ''}${cval(d)}</span>`,
    value: d,
  };
}

/**
 * Build structured definitions of every financial table in the dashboard.
 * Used both to render the unified "All Data Tables" tab AND to export a multi-sheet Excel workbook.
 */
export function buildAllTableSections({ m, bs, kras, currentRows, branches, uploadedTable }) {
  const sections = [];

  // 0. Uploaded Custom Excel / CSV Table (pinned first when present)
  if (uploadedTable && uploadedTable.headers?.length) {
    const { fileName, activeSheet, sheetNames, headers, rows } = uploadedTable;
    const isNumCol = headers.map((_, colIdx) => {
      const sample = rows.slice(0, 30).map((r) => r[colIdx]).filter((v) => String(v ?? '').trim() !== '');
      if (!sample.length) return false;
      const numericCount = sample.filter((v) => {
        if (typeof v === 'number') return Number.isFinite(v);
        const cleaned = String(v).replace(/[₹$,%\s,]/g, '').replace(/−/g, '-');
        return cleaned !== '' && Number.isFinite(Number(cleaned));
      }).length;
      return numericCount / sample.length >= 0.7;
    });

    const displayLimit = 250;
    const sliced = rows.slice(0, displayLimit);
    const sheetSwitcher =
      sheetNames && sheetNames.length > 1
        ? `<select id="uploadedSheetSwitch" class="tiny-btn" aria-label="Switch Excel sheet">${sheetNames
            .map((s) => `<option value="${esc(s)}" ${s === activeSheet ? 'selected' : ''}>Sheet: ${esc(s)}</option>`)
            .join('')}</select>`
        : '';

    sections.push({
      id: 'tbl-uploaded',
      shortName: 'Uploaded Data',
      title: `Uploaded file: ${fileName}`,
      subtitle: `${intFmt.format(rows.length)} rows · ${headers.length} columns${activeSheet ? ` · Sheet "${activeSheet}"` : ''}${rows.length > displayLimit ? ` (showing first ${displayLimit} rows)` : ''}`,
      rowCount: rows.length,
      extraControls: sheetSwitcher,
      headers: headers.map((h, i) => ({
        label: h,
        type: isNumCol[i] ? 'number' : 'text',
        align: isNumCol[i] ? 'right' : 'left',
        sortable: true,
      })),
      rows: sliced.map((r) => ({
        searchText: r.join(' '),
        cells: r.map((v, i) => ({
          html: esc(v),
          value: isNumCol[i] ? Number(String(v).replace(/[₹$,%\s,]/g, '')) : String(v ?? ''),
        })),
      })),
      exportData: [headers, ...rows],
    });
  }

  // 1. Income Statement (P&L)
  const plKeys = [
    ['Revenue', 'revenue', true],
    ['Cost of goods sold', 'cost', false],
    ['Gross profit', 'gp', true],
    ['Operating expenses', 'opex', false],
    ['EBITDA', 'ebitda', true],
    ['Depreciation', 'dep', false],
    ['EBIT', 'ebit', true],
    ['Finance costs', 'interest', false],
    ['Profit before tax', 'pbt', true],
    ['Income tax', 'tax', false],
    ['Net profit', 'pat', true],
  ];
  sections.push({
    id: 'tbl-pl',
    shortName: 'Profit & Loss',
    title: 'Income statement (Profit & Loss)',
    subtitle: 'Actual vs Budget vs Forecast · Amounts in ₹ Crore',
    rowCount: plKeys.length,
    headers: [
      { label: 'Line item', type: 'text', align: 'left' },
      { label: 'Actual (Cr)', type: 'number' },
      { label: 'Budget (Cr)', type: 'number' },
      { label: 'Forecast (Cr)', type: 'number' },
      { label: 'Fav. variance (Cr)', type: 'number' },
    ],
    rows: plKeys.map(([label, k, up]) => ({
      total: ['gp', 'ebitda', 'pbt', 'pat'].includes(k),
      searchText: label,
      cells: [
        { html: esc(label), value: label },
        { html: cval(m.pl[k]), value: m.pl[k] },
        { html: cval(m.budget[k]), value: m.budget[k] },
        { html: cval(m.forecast[k]), value: m.forecast[k] },
        varianceHtml(m.pl[k], m.budget[k], up),
      ],
    })),
    exportData: [
      ['Line item', 'Actual INR', 'Budget INR', 'Forecast INR'],
      ...plKeys.map(([label, k]) => [label, m.pl[k] / 100, m.budget[k] / 100, m.forecast[k] / 100]),
    ],
  });

  // 2. Balance Sheet
  const b = m.b;
  const bsItems = [
    ['Cash & cash equivalents', b.cash],
    ['Trade receivables', b.ar],
    ['Inventory', b.inv],
    ['GST input credit', b.gst],
    ['Current assets', b.ca],
    ['Net property, plant & equipment', b.ppe],
    ['Total assets', b.assets],
    ['Trade payables', b.ap],
    ['Other current liabilities', b.cl - b.ap],
    ['Total current liabilities', b.cl],
    ['Non-current liabilities', b.ncl],
    ['Total liabilities', b.liab],
    ['Recorded equity', b.capital],
    ['Cumulative earnings', b.earned],
    ['Total equity', b.equity],
    ['Liabilities + equity', b.liab + b.equity],
  ];
  sections.push({
    id: 'tbl-bs',
    shortName: 'Balance Sheet',
    title: 'Statement of financial position (Balance Sheet)',
    subtitle: `As of ${monthLabel(m.monthset.at(-1))} · Amounts in ₹ Crore`,
    rowCount: bsItems.length,
    headers: [
      { label: 'Balance sheet line', type: 'text', align: 'left' },
      { label: 'Closing (Cr)', type: 'number' },
    ],
    rows: bsItems.map(([n, v]) => ({
      total: n.startsWith('Total') || n === 'Liabilities + equity',
      searchText: n,
      cells: [
        { html: esc(n), value: n },
        { html: cval(v), value: v },
      ],
    })),
    exportData: [['Balance sheet line', 'Closing INR'], ...bsItems.map(([n, v]) => [n, v / 100])],
  });

  // 3. Cash Flow Statement
  const cfItems = [
    ['Opening cash', m.o.cash],
    ['Operating cash flow', m.ocf],
    ['Investing cash flow', m.icf],
    ['Financing cash flow', m.fcf],
    ['Net cash movement', m.netCF],
    ['Closing cash', m.b.cash],
    ['Capital expenditure', m.capex],
    ['Free cash flow', m.free],
  ];
  sections.push({
    id: 'tbl-cf',
    shortName: 'Cash Flow',
    title: 'Cash flow statement',
    subtitle: 'Operating, investing & financing movement · Amounts in ₹ Crore',
    rowCount: cfItems.length,
    headers: [
      { label: 'Description', type: 'text', align: 'left' },
      { label: 'Amount (Cr)', type: 'number' },
    ],
    rows: cfItems.map(([n, v]) => ({
      total: n === 'Closing cash' || n === 'Net cash movement' || n === 'Free cash flow',
      searchText: n,
      cells: [
        { html: esc(n), value: n },
        { html: cval(v), value: v },
      ],
    })),
    exportData: [['Cash flow item', 'Amount INR'], ...cfItems.map(([n, v]) => [n, v / 100])],
  });

  // 4. Branch Financial Performance
  const sortedBranches = bs.slice().sort((a, b2) => b2.m.pl.revenue - a.m.pl.revenue);
  sections.push({
    id: 'tbl-branch',
    shortName: 'Branches',
    title: 'Branch financial performance',
    subtitle: 'Click any branch name to filter the entire dashboard',
    rowCount: sortedBranches.length,
    headers: [
      { label: 'Branch', type: 'text', align: 'left' },
      { label: 'Region', type: 'text', align: 'left' },
      { label: 'Revenue (Cr)', type: 'number' },
      { label: 'EBITDA (Cr)', type: 'number' },
      { label: 'Net profit (Cr)', type: 'number' },
      { label: 'EBITDA %', type: 'number' },
      { label: 'AR overdue %', type: 'number' },
    ],
    rows: sortedBranches.map((x) => ({
      searchText: `${x.name} ${x.region}`,
      cells: [
        { html: `<button type="button" class="tiny-btn" data-branch="${x.id}">${esc(x.name)}</button>`, value: x.name },
        { html: esc(x.region), value: x.region },
        { html: cval(x.m.pl.revenue), value: x.m.pl.revenue },
        { html: cval(x.m.pl.ebitda), value: x.m.pl.ebitda },
        { html: cval(x.m.pl.pat), value: x.m.pl.pat },
        { html: pct(x.m.pl.em), value: x.m.pl.em },
        { html: chip(pct(x.m.aroPct), x.m.aroPct > 0.1 ? 'bad' : 'good'), value: x.m.aroPct },
      ],
    })),
    exportData: [
      ['Branch', 'Region', 'Revenue INR', 'EBITDA INR', 'Net Profit INR', 'EBITDA %', 'AR Overdue %'],
      ...sortedBranches.map((x) => [
        x.name, x.region, x.m.pl.revenue / 100, x.m.pl.ebitda / 100, x.m.pl.pat / 100,
        Number((x.m.pl.em * 100).toFixed(2)), Number((x.m.aroPct * 100).toFixed(2)),
      ]),
    ],
  });

  // 5. Receivables & Payables Aging Summary
  sections.push({
    id: 'tbl-aging',
    shortName: 'AR & AP Aging',
    title: 'Receivables & payables aging buckets',
    subtitle: 'Closing balances as of selected cutoff',
    rowCount: ageKeys.length,
    headers: [
      { label: 'Age bucket', type: 'text', align: 'left' },
      { label: 'Receivables (Cr)', type: 'number' },
      { label: 'AR Share', type: 'number' },
      { label: 'Payables (Cr)', type: 'number' },
      { label: 'AP Share', type: 'number' },
    ],
    rows: ageKeys.map((k, i) => {
      const arV = getVal(m.ar, k);
      const apV = getVal(m.ap, k);
      const arShare = m.ar.open ? arV / m.ar.open : 0;
      const apShare = m.ap.open ? apV / m.ap.open : 0;
      return {
        searchText: ageLabels[i],
        cells: [
          { html: esc(ageLabels[i]), value: i },
          { html: cval(arV), value: arV },
          { html: pct(arShare), value: arShare },
          { html: cval(apV), value: apV },
          { html: pct(apShare), value: apShare },
        ],
      };
    }),
    exportData: [
      ['Age bucket', 'Receivables INR', 'AR Share %', 'Payables INR', 'AP Share %'],
      ...ageKeys.map((k, i) => {
        const arV = getVal(m.ar, k);
        const apV = getVal(m.ap, k);
        return [
          ageLabels[i],
          arV / 100,
          m.ar.open ? Number(((arV / m.ar.open) * 100).toFixed(2)) : 0,
          apV / 100,
          m.ap.open ? Number(((apV / m.ap.open) * 100).toFixed(2)) : 0,
        ];
      }),
    ],
  });

  // 6. Working Capital Position
  const wcItems = [
    ['Cash & equivalents', m.b.cash],
    ['Trade receivables', m.b.ar],
    ['Inventory', m.b.inv],
    ['Other current assets', m.b.gst],
    ['Total current assets', m.b.ca],
    ['Total current liabilities', m.b.cl],
    ['Net working capital', m.b.wc],
  ];
  sections.push({
    id: 'tbl-wc',
    shortName: 'Working Capital',
    title: 'Working capital position',
    subtitle: `DSO ${dec(m.dso)}d · DIO ${dec(m.dio)}d · DPO ${dec(m.dpo)}d · CCC ${dec(m.ccc)}d`,
    rowCount: wcItems.length,
    headers: [
      { label: 'Component', type: 'text', align: 'left' },
      { label: 'Closing (Cr)', type: 'number' },
    ],
    rows: wcItems.map(([n, v]) => ({
      total: n === 'Net working capital' || n === 'Total current assets',
      searchText: n,
      cells: [
        { html: esc(n), value: n },
        { html: cval(v), value: v },
      ],
    })),
    exportData: [['Component', 'Closing INR'], ...wcItems.map(([n, v]) => [n, v / 100])],
  });

  // 7. Management KRA Scorecard
  sections.push({
    id: 'tbl-kra',
    shortName: 'KRA Scorecard',
    title: 'Management KRA scorecard',
    subtitle: `${kras.filter((r) => r.status === 'On track').length} on track · ${kras.filter((r) => r.status === 'Action needed').length} action needed`,
    rowCount: kras.length,
    headers: [
      { label: 'Metric', type: 'text', align: 'left' },
      { label: 'Owner', type: 'text', align: 'left' },
      { label: 'Actual', type: 'number' },
      { label: 'Target', type: 'text' },
      { label: 'Status', type: 'text' },
      { label: 'Recommended action', type: 'text', align: 'left' },
    ],
    rows: kras.map((r) => ({
      searchText: `${r.name} ${r.owner} ${r.status} ${r.action}`,
      cells: [
        { html: esc(r.name), value: r.name },
        { html: esc(r.owner), value: r.owner },
        { html: esc(r.actual), value: Number.isFinite(r.v) ? r.v : -1e18 },
        { html: esc(r.targetLabel), value: r.targetLabel },
        { html: statusChip(r.status), value: r.status },
        { html: `<span class="caption">${esc(r.action)}</span>`, value: r.action },
      ],
    })),
    exportData: [
      ['Metric', 'Owner', 'Actual', 'Target', 'Status', 'Recommended action'],
      ...kras.map((r) => [r.name, r.owner, r.actual, r.targetLabel, r.status, r.action]),
    ],
  });

  // 8. Financial Controls & Reconciliation
  sections.push({
    id: 'tbl-controls',
    shortName: 'Controls',
    title: 'Financial controls & reconciliation',
    subtitle: 'Ledger-to-subledger integrity checks',
    rowCount: m.checks.length,
    headers: [
      { label: 'Control check', type: 'text', align: 'left' },
      { label: 'Difference (₹)', type: 'number' },
      { label: 'Result', type: 'text' },
    ],
    rows: m.checks.map(([n, v]) => ({
      searchText: `${n} ${v === 0 ? 'pass on track' : 'fail action needed'}`,
      cells: [
        { html: esc(n), value: n },
        { html: fmt.format(v / 100), value: v },
        { html: statusChip(v === 0 ? 'On track' : 'Action needed'), value: v === 0 ? 'PASS' : 'FAIL' },
      ],
    })),
    exportData: [
      ['Control', 'Difference INR', 'Result'],
      ...m.checks.map(([n, v]) => [n, v / 100, v === 0 ? 'PASS' : 'FAIL']),
    ],
  });

  // 9. Granular Branch-Month Ledger Records
  const bLookup = new Map(branches.map((br) => [br.id, br]));
  const sortedLedger = currentRows
    .slice()
    .sort((x, y) => y.m.localeCompare(x.m) || x.b - y.b);

  sections.push({
    id: 'tbl-ledger',
    shortName: 'Branch-Month Ledger',
    title: 'Branch-month granular ledger',
    subtitle: `${intFmt.format(sortedLedger.length)} reconciled periods in current filter scope · Amounts in ₹ Crore`,
    rowCount: sortedLedger.length,
    headers: [
      { label: 'Period', type: 'text', align: 'left' },
      { label: 'Branch', type: 'text', align: 'left' },
      { label: 'Region', type: 'text', align: 'left' },
      { label: 'Revenue (Cr)', type: 'number' },
      { label: 'COGS (Cr)', type: 'number' },
      { label: 'Opex (Cr)', type: 'number' },
      { label: 'Net profit (Cr)', type: 'number' },
      { label: 'Closing cash (Cr)', type: 'number' },
    ],
    rows: sortedLedger.slice(0, 200).map((r) => {
      const br = bLookup.get(r.b) || { name: `Branch ${r.b}`, region: '—' };
      const rev = -getVal(r.a, 4000);
      const cogs = getVal(r.a, 5000);
      const opex = [6000, 6100, 6200, 6300, 6400, 6500, 6600].reduce((z, k) => z + getVal(r.a, k), 0);
      const dep = getVal(r.a, 7000);
      const intExp = getVal(r.a, 7100);
      const tax = getVal(r.a, 7200);
      const pat = rev - cogs - opex - dep - intExp - tax;
      const closeCash = getVal(r.end, 1000);
      return {
        searchText: `${r.m} ${monthLabel(r.m)} ${br.name} ${br.region}`,
        cells: [
          { html: esc(monthLabel(r.m)), value: r.m },
          { html: esc(br.name), value: br.name },
          { html: esc(br.region), value: br.region },
          { html: cval(rev), value: rev },
          { html: cval(cogs), value: cogs },
          { html: cval(opex), value: opex },
          { html: cval(pat), value: pat },
          { html: cval(closeCash), value: closeCash },
        ],
      };
    }),
    exportData: [
      ['Period', 'Branch', 'Region', 'Revenue INR', 'COGS INR', 'Opex INR', 'Net Profit INR', 'Closing Cash INR'],
      ...sortedLedger.map((r) => {
        const br = bLookup.get(r.b) || { name: `Branch ${r.b}`, region: '—' };
        const rev = -getVal(r.a, 4000);
        const cogs = getVal(r.a, 5000);
        const opex = [6000, 6100, 6200, 6300, 6400, 6500, 6600].reduce((z, k) => z + getVal(r.a, k), 0);
        const pat = rev - cogs - opex - getVal(r.a, 7000) - getVal(r.a, 7100) - getVal(r.a, 7200);
        return [r.m, br.name, br.region, rev / 100, cogs / 100, opex / 100, pat / 100, getVal(r.end, 1000) / 100];
      }),
    ],
  });

  return sections;
}

export function buildAllTablesExportMap(ctx) {
  const sections = buildAllTableSections(ctx);
  const map = {};
  for (const s of sections) {
    map[s.shortName] = s.exportData;
  }
  return map;
}

export function renderAllTablesView(ctx, activeFilter = 'all', searchQuery = '') {
  const sections = buildAllTableSections(ctx);
  const totalRows = sections.reduce((sum, s) => sum + s.rowCount, 0);

  const pills = [
    `<button type="button" class="section-pill ${activeFilter === 'all' ? 'active' : ''}" data-table-filter="all">All tables (${sections.length})</button>`,
    ...sections.map(
      (s) =>
        `<button type="button" class="section-pill ${activeFilter === s.id ? 'active' : ''}" data-table-filter="${s.id}">${esc(s.shortName)} (${intFmt.format(s.rowCount)})</button>`
    ),
  ].join('');

  const visibleSections =
    activeFilter === 'all' ? sections : sections.filter((s) => s.id === activeFilter);

  const cards = visibleSections
    .map((s, idx) => {
      const tblHtml = renderTable({
        id: s.id,
        caption: s.title,
        headers: s.headers,
        rows: s.rows,
        sortable: true,
      });

      return `<section class="panel anim-card" style="--stagger:${idx}" data-table-card="${s.id}">
        <div class="panel-head">
          <div>
            <h2>${esc(s.title)}</h2>
            <p>${esc(s.subtitle)}</p>
          </div>
          <div class="table-card-meta">
            ${s.extraControls || ''}
            <span class="row-count-badge" data-count-badge="${s.id}">${intFmt.format(s.rowCount)} rows</span>
            <button type="button" class="tiny-btn" data-export-section="${s.id}">↓ CSV</button>
          </div>
        </div>
        ${tblHtml}
      </section>`;
    })
    .join('');

  return {
    sections,
    html: `
      <div class="all-tables-toolbar anim-card" style="--stagger:0">
        <div class="all-tables-search-row">
          <div class="search-input-wrap">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <input type="search" id="allTablesSearch" value="${esc(searchQuery)}" placeholder="Search across all ${sections.length} data tables (${intFmt.format(totalRows)} rows)…" aria-label="Search across all data tables" />
          </div>
          <div class="table-actions">
            <button type="button" class="button subtle" id="inlineUploadBtn">↑ Upload Excel / CSV</button>
            <button type="button" class="button primary" id="inlineExportAllBtn">↓ Export All (.xlsx)</button>
          </div>
        </div>
        <div class="section-pills" role="tablist" aria-label="Filter data tables">
          ${pills}
        </div>
      </div>
      <div class="table-card-stack" id="allTablesStack">${cards}</div>
    `,
  };
}
