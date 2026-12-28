import {
  esc, cash, cval, pct, dec, fmt, intFmt, cr, div, delta,
  monthLabel, ageKeys, ageLabels, ageColors, getVal,
} from '../engine/finance.js';
import { renderTable } from '../engine/tables.js';

export const PAGES = [
  {
    id: 'overview',
    name: 'Overview',
    icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>`,
    title: 'Finance overview',
    desc: 'Monitor financial performance, profitability and working capital in real time.',
  },
  {
    id: 'tables',
    name: 'All Data Tables',
    badge: 'ALL',
    icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/></svg>`,
    title: 'All data tables',
    desc: 'Unified hub for every financial statement, branch ledger, scorecard, and uploaded Excel/CSV table.',
  },
  {
    id: 'pl',
    name: 'Profit & loss',
    icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg>`,
    title: 'Profit & loss',
    desc: 'Analyze gross profit, operating expenses, EBITDA and net earnings.',
  },
  {
    id: 'bs',
    name: 'Balance sheet',
    icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M5 8h14M5 16h14"/></svg>`,
    title: 'Balance sheet',
    desc: 'Review assets, liabilities, equity and liquidity as of the selected cutoff.',
  },
  {
    id: 'cash',
    name: 'Cash flow',
    icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 10h14l-4-4M17 14H3l4 4"/></svg>`,
    title: 'Cash flow & treasury',
    desc: 'Track the movement of cash across operations, investing and financing.',
  },
  {
    id: 'plan',
    name: 'Budget & forecast',
    icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/></svg>`,
    title: 'Budget & forecast',
    desc: 'Compare actual financial results against management targets and rolling forecasts.',
  },
  {
    id: 'ar',
    name: 'Receivables',
    icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 7 7 17M17 17H7V7"/></svg>`,
    title: 'Accounts receivable',
    desc: 'Monitor outstanding customer balances, aging buckets and collection efficiency.',
  },
  {
    id: 'ap',
    name: 'Payables',
    icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M7 7h10v10"/></svg>`,
    title: 'Accounts payable',
    desc: 'Understand supplier obligations, aging distribution and payment efficiency.',
  },
  {
    id: 'wc',
    name: 'Working capital',
    icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-6.22-8.56"/><path d="M21 3v5h-5"/></svg>`,
    title: 'Working capital',
    desc: 'Evaluate inventory turnover, cash conversion cycle and operating liquidity.',
  },
  {
    id: 'branch',
    name: 'Branch performance',
    icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-4"/></svg>`,
    title: 'Branch performance',
    desc: 'Compare financial results across regions and individual branches.',
  },
  {
    id: 'kra',
    name: 'KRA scorecard',
    icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>`,
    title: 'Management scorecard',
    desc: 'Track key responsibilities, executive targets and recommended actions.',
  },
  {
    id: 'controls',
    name: 'Data controls',
    icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
    title: 'Financial controls',
    desc: 'Verify accounting integrity and ledger-to-subledger reconciliation.',
  },
  {
    id: 'live',
    name: 'Power BI report',
    icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`,
    title: 'Live Power BI report',
    desc: 'Connect to a private published report through a secure Power BI embed URL.',
  },
];

function chip(s, kind = 'neutral') {
  return `<span class="chip ${kind}">${esc(s)}</span>`;
}

function statusChip(s) {
  return chip(s, s === 'On track' ? 'good' : s === 'Action needed' ? 'bad' : s === 'Watch' ? 'warn' : 'neutral');
}

function varianceCell(a, b, favourable = true) {
  const d = (a - b) * (favourable ? 1 : -1);
  return {
    html: `<span class="${d >= 0 ? 'positive' : 'negative'}">${d >= 0 ? '+' : ''}${cval(d)}</span>`,
    value: d,
  };
}

function kpi(label, valueHtml, icon, sub = '', badge = '', spark = null, chartRegistry = null, stagger = 0, countData = null) {
  const id = spark && chartRegistry ? 'spark' + chartRegistry.length : '';
  if (spark && chartRegistry) {
    chartRegistry.push({ id, type: 'spark', series: [{ values: spark, color: '#14b8a6' }] });
  }
  const countAttr = countData
    ? ` data-count="${countData.target}" data-prefix="${esc(countData.prefix || '')}" data-suffix="${esc(countData.suffix || '')}" data-decimals="${countData.decimals ?? 2}"`
    : '';

  return `<article class="kpi anim-card" style="--stagger:${stagger}">
    <div class="kpi-top">
      <span class="kpi-label">${esc(label)}</span>
      <span class="kpi-ic" aria-hidden="true">${icon}</span>
    </div>
    <div class="kpi-value"${countAttr}>${valueHtml}</div>
    <div class="kpi-sub">
      ${badge}<span>${esc(sub)}</span>
      ${spark ? `<canvas class="spark" id="${id}" aria-hidden="true"></canvas>` : ''}
    </div>
  </article>`;
}

function mKpi(label, v, icon, sub = '', badge = '', spark = null, chartRegistry = null, stagger = 0) {
  const valCr = cr(v);
  return kpi(
    label,
    `₹${cval(v)} <span class="unit">Cr</span>`,
    icon,
    sub,
    badge,
    spark,
    chartRegistry,
    stagger,
    { target: valCr, prefix: '₹', suffix: ' <span class="unit">Cr</span>', decimals: 2 }
  );
}

function panel(title, sub, body, extra = '', stagger = 2) {
  return `<section class="panel anim-card" style="--stagger:${stagger}">
    <div class="panel-head">
      <div><h2>${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div>
      ${extra}
    </div>
    ${body}
  </section>`;
}

function chartCanvas(id, labels, series, type, options, chartRegistry) {
  chartRegistry.push({ id, labels, series, type, ...options });
  return `<canvas id="${id}" class="chart ${options.mini ? 'mini-chart' : ''}" role="img" aria-label="${esc(options.title || 'Financial chart')}"></canvas>`;
}

function legend(series) {
  return `<div class="legend">${series.map((s) => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join('')}</div>`;
}

function stat(icon, label, v, stagger = 0) {
  return `<div class="mini-stat anim-card" style="--stagger:${stagger}">
    <span class="kpi-ic" aria-hidden="true">${icon}</span>
    <div><small>${esc(label)}</small><strong>${esc(v)}</strong></div>
  </div>`;
}

function rankHtml(items, key = 'pat') {
  const sorted = items.slice().sort((a, b) => b.m.pl[key] - a.m.pl[key]);
  const max = Math.max(1, ...sorted.map((r) => Math.abs(r.m.pl[key])));
  return `<div class="rank-list">${sorted
    .map(
      (b, i) => `<button type="button" class="rank" data-branch="${b.id}" title="Filter ${esc(b.name)}">
        <span class="rank-lab">${esc(b.name)}</span>
        <span class="rank-track"><span class="rank-fill" style="--stagger:${i};width:${Math.max(2, (Math.abs(b.m.pl[key]) / max) * 100)}%"></span></span>
        <span class="rank-val">${cval(b.m.pl[key])}</span>
      </button>`
    )
    .join('')}</div>`;
}

function riskList(kras) {
  const risks = kras.filter((r) => r.status === 'Action needed' || r.status === 'Watch').slice(0, 5);
  return risks.length
    ? `<div class="risk-list">${risks
        .map(
          (r) => `<div class="risk">
            <span class="risk-icon" aria-hidden="true">!</span>
            <div class="risk-detail"><strong>${esc(r.name)}</strong><small>${esc(r.action)}</small></div>
            <div><div class="risk-value">${esc(r.actual)}</div><div class="caption">Target ${esc(r.targetLabel)}</div></div>
          </div>`
        )
        .join('')}</div>`
    : '<div class="empty">No exceptions in the selected scope.</div>';
}

export function renderOverview({ m, prev, mo, bs, kras, chartRegistry }) {
  const p = prev.pl;
  const pl = m.pl;
  const cards = [
    ['Revenue', pl.revenue, p.revenue, '↗', 'revenue'],
    ['Gross profit', pl.gp, p.gp, '⊕', 'gp'],
    ['EBITDA', pl.ebitda, p.ebitda, '⌁', 'ebitda'],
    ['Net profit', pl.pat, p.pat, '◆', 'pat'],
  ]
    .map(([n, v, pv, ic, k], idx) => {
      const d = delta(v, prev.monthset.length === m.monthset.length ? pv : NaN);
      return mKpi(n, v, ic, d.cls === 'neutral' ? '' : 'vs prior period', chip(d.text, d.cls), mo.map((r) => cr(r.pl[k])), chartRegistry, idx);
    })
    .join('');

  const rev = [
    { name: 'Actual', color: '#0d9488', values: mo.map((x) => cr(x.pl.revenue)) },
    { name: 'Budget', color: '#60a5fa', values: mo.map((x) => cr(x.budget.revenue)) },
  ];
  const margin = [{ name: 'EBITDA margin', color: '#14b8a6', values: mo.map((x) => x.pl.em * 100) }];
  const scope = mo.map((x) => monthLabel(x.m, mo.length > 12));

  const exportRows = [
    ['Metric', 'Amount INR'],
    ['Revenue', pl.revenue / 100],
    ['Gross profit', pl.gp / 100],
    ['EBITDA', pl.ebitda / 100],
    ['Net profit', pl.pat / 100],
    ['Cash', m.b.cash / 100],
    ['Working capital', m.b.wc / 100],
  ];

  return {
    exportRows,
    html: `
      <div class="kpi-grid">${cards}</div>
      <div class="section-strip">
        ${stat('◉', 'Cash position', cash(m.b.cash), 4)}
        ${stat('⇄', 'Working capital', cash(m.b.wc), 5)}
        ${stat('▱', 'EBITDA margin', pct(pl.em), 6)}
        ${stat('◎', 'Budget achievement', pct(m.achievement), 7)}
      </div>
      <div class="panel-grid">
        ${panel('Revenue vs budget', 'Monthly performance · ₹ Cr', chartCanvas('revenueChart', scope, rev, 'bar', { title: 'Actual and budget revenue in crore' }, chartRegistry), legend(rev), 4)}
        ${panel('Profit by branch', 'Net profit · ₹ Cr · click a branch to filter', rankHtml(bs), '<button type="button" class="tiny-btn" data-page="tables">All tables ↗</button>', 5)}
      </div>
      <div class="panel-grid">
        ${panel('Profitability trend', 'EBITDA margin across selected months', chartCanvas('marginChart', scope, margin, 'line', { suffix: '%', mini: true, title: 'EBITDA margin percentage' }, chartRegistry), legend(margin), 6)}
        ${panel('Management attention', 'Priority exceptions from the KRA scorecard', riskList(kras), '<button type="button" class="tiny-btn" data-page="kra">View scorecard ↗</button>', 7)}
      </div>
    `,
  };
}

export function renderPL({ m, mo, chartRegistry }) {
  const p = m.pl, b = m.budget, f = m.forecast;
  const keys = [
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
  const rows = keys.map(([label, k, up]) => ({
    total: ['gp', 'ebitda', 'pbt', 'pat'].includes(k),
    cells: [
      { html: esc(label), value: label },
      { html: cval(p[k]), value: p[k] },
      { html: cval(b[k]), value: b[k] },
      { html: cval(f[k]), value: f[k] },
      varianceCell(p[k], b[k], up),
    ],
  }));
  const ser = [
    { name: 'Gross profit', color: '#14b8a6', values: mo.map((x) => cr(x.pl.gp)) },
    { name: 'EBITDA', color: '#3b82f6', values: mo.map((x) => cr(x.pl.ebitda)) },
    { name: 'Net profit', color: '#f59e0b', values: mo.map((x) => cr(x.pl.pat)) },
  ];
  return {
    exportRows: [['Line', 'Actual INR', 'Budget INR', 'Forecast INR'], ...keys.map(([label, k]) => [label, p[k] / 100, b[k] / 100, f[k] / 100])],
    html: `
      <div class="kpi-grid">
        ${mKpi('Revenue', p.revenue, '↗', 'Net sales, excl. GST', '', null, null, 0)}
        ${mKpi('Gross profit', p.gp, '⊕', pct(p.gm) + ' margin', '', null, null, 1)}
        ${mKpi('EBITDA', p.ebitda, '⌁', pct(p.em) + ' margin', '', null, null, 2)}
        ${mKpi('Net profit', p.pat, '◆', pct(p.nm) + ' margin', '', null, null, 3)}
      </div>
      <div class="statement-grid">
        ${panel('Income statement', 'Amounts in ₹ crore', renderTable({ id: 'plTable', caption: 'Income statement', headers: ['Line item', 'Actual', 'Budget', 'Forecast', 'Fav. variance'], rows }), '', 4)}
        ${panel('Profit trend', 'Monthly profit metrics · ₹ Cr', chartCanvas('profitChart', mo.map((x) => monthLabel(x.m)), ser, 'line', { title: 'Monthly profit trend' }, chartRegistry), legend(ser), 5)}
      </div>
    `,
  };
}

export function renderBS({ m, mo, chartRegistry }) {
  const b = m.b;
  const items = [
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
  const ser = [
    { name: 'Current assets', color: '#0d9488', values: mo.map((x) => cr(x.b.ca)) },
    { name: 'Current liabilities', color: '#f59e0b', values: mo.map((x) => cr(x.b.cl)) },
  ];
  return {
    exportRows: [['Balance sheet line', 'Amount INR'], ...items.map((x) => [x[0], x[1] / 100])],
    html: `
      <div class="kpi-grid">
        ${mKpi('Total assets', b.assets, '▤', 'As of ' + monthLabel(m.monthset.at(-1)), '', null, null, 0)}
        ${mKpi('Total liabilities', b.liab, '↘', 'Current + non-current', '', null, null, 1)}
        ${mKpi('Equity', b.equity, '◆', 'Includes cumulative earnings', '', null, null, 2)}
        ${kpi('Current ratio', dec(b.current) + '×', '◉', 'Target ≥ 1.5×', statusChip(b.current >= 1.5 ? 'On track' : 'Action needed'), null, null, 3)}
      </div>
      <div class="statement-grid">
        ${panel('Statement of financial position', 'As of ' + monthLabel(m.monthset.at(-1)) + ' · ₹ Cr', renderTable({
          id: 'bsTable',
          caption: 'Balance sheet',
          headers: ['Balance sheet line', 'Closing'],
          rows: items.map(([n, v]) => ({ total: n.startsWith('Total') || n === 'Liabilities + equity', cells: [{ html: esc(n), value: n }, { html: cval(v), value: v }] })),
        }), '', 4)}
        ${panel('Liquidity trend', 'Current assets and liabilities · ₹ Cr', chartCanvas('liquidityChart', mo.map((x) => monthLabel(x.m)), ser, 'bar', { title: 'Liquidity trend' }, chartRegistry), legend(ser), 5)}
      </div>
    `,
  };
}

export function renderCash({ m, mo, chartRegistry }) {
  const s = [
    { name: 'Operating', color: '#0d9488', values: mo.map((x) => cr(x.ocf)) },
    { name: 'Investing', color: '#f59e0b', values: mo.map((x) => cr(x.icf)) },
    { name: 'Financing', color: '#3b82f6', values: mo.map((x) => cr(x.fcf)) },
  ];
  const t = [
    ['Opening cash', m.o.cash],
    ['Operating cash flow', m.ocf],
    ['Investing cash flow', m.icf],
    ['Financing cash flow', m.fcf],
    ['Net cash movement', m.netCF],
    ['Closing cash', m.b.cash],
    ['Capital expenditure', m.capex],
    ['Free cash flow', m.free],
  ];
  return {
    exportRows: [['Cash flow item', 'Amount INR'], ...t.map((x) => [x[0], x[1] / 100])],
    html: `
      <div class="kpi-grid">
        ${mKpi('Closing cash', m.b.cash, '◉', 'As of selected cutoff', '', null, null, 0)}
        ${mKpi('Operating cash flow', m.ocf, '↗', 'Cash generated by business', '', null, null, 1)}
        ${mKpi('Capex', m.capex, '▥', 'Investment in fixed assets', '', null, null, 2)}
        ${mKpi('Free cash flow', m.free, '⇄', 'Operating cash flow less capex', '', null, null, 3)}
      </div>
      <div class="panel-grid">
        ${panel('Cash flow movement', 'Monthly cash movement · ₹ Cr', chartCanvas('cashflowChart', mo.map((x) => monthLabel(x.m)), s, 'bar', { title: 'Cash flow movement' }, chartRegistry), legend(s), 4)}
        ${panel('Cash flow statement', 'Amount in ₹ Cr', renderTable({
          id: 'cfTable',
          caption: 'Cash flow statement',
          headers: ['Description', 'Amount'],
          rows: t.map(([n, v]) => ({ total: n === 'Closing cash' || n === 'Net cash movement', cells: [{ html: esc(n), value: n }, { html: cval(v), value: v }] })),
        }), '', 5)}
      </div>
    `,
  };
}

export function renderPlan({ m, mo, chartRegistry }) {
  const p = m.pl, b = m.budget, f = m.forecast;
  const s = [
    { name: 'Actual', color: '#0d9488', values: mo.map((x) => cr(x.pl.revenue)) },
    { name: 'Budget', color: '#60a5fa', values: mo.map((x) => cr(x.budget.revenue)) },
    { name: 'Forecast', color: '#f59e0b', values: mo.map((x) => cr(x.forecast.revenue)) },
  ];
  const r = [
    ['Revenue', 'revenue', true],
    ['COGS', 'cost', false],
    ['Gross profit', 'gp', true],
    ['Opex', 'opex', false],
    ['EBITDA', 'ebitda', true],
    ['Net profit', 'pat', true],
  ];
  return {
    exportRows: [['Metric', 'Actual INR', 'Budget INR', 'Forecast INR'], ...r.map(([n, k]) => [n, p[k] / 100, b[k] / 100, f[k] / 100])],
    html: `
      <div class="kpi-grid">
        ${mKpi('Actual revenue', p.revenue, '↗', 'Selected period', '', null, null, 0)}
        ${mKpi('Budget revenue', b.revenue, '◎', 'Management plan', '', null, null, 1)}
        ${kpi('Achievement', pct(m.achievement), '✓', 'Target 100%', statusChip(m.achievement >= 1 ? 'On track' : 'Action needed'), null, null, 2)}
        ${mKpi('EBITDA variance', p.ebitda - b.ebitda, '⌁', 'Actual − budget', '', null, null, 3)}
      </div>
      <div class="panel-grid">
        ${panel('Actual vs plan', 'Actual, budget and rolling forecast · ₹ Cr', chartCanvas('planChart', mo.map((x) => monthLabel(x.m)), s, 'bar', { title: 'Actual vs plan' }, chartRegistry), legend(s), 4)}
        ${panel('Variance summary', 'Favourable variance is positive', renderTable({
          id: 'planTable',
          caption: 'Budget variance summary',
          headers: ['Metric', 'Actual', 'Budget', 'Forecast', 'Fav. diff'],
          rows: r.map(([n, k, up]) => ({
            cells: [
              { html: esc(n), value: n },
              { html: cval(p[k]), value: p[k] },
              { html: cval(b[k]), value: b[k] },
              { html: cval(f[k]), value: f[k] },
              varianceCell(p[k], b[k], up),
            ],
          })),
        }), '', 5)}
      </div>
    `,
  };
}

export function renderAging({ m, mo, bs, kind, chartRegistry }) {
  const ar = kind === 'ar';
  const a = m[kind];
  const over = ar ? m.aro : m.apo;
  const opct = ar ? m.aroPct : m.apoPct;
  const days = ar ? m.dso : m.dpo;
  const s = [
    { name: 'Closing balance', color: '#0d9488', values: mo.map((x) => cr(x[kind].open)) },
    { name: 'Overdue', color: '#e11d48', values: mo.map((x) => cr(ar ? x.aro : x.apo)) },
  ];
  const ageBar = `<div style="margin:6px 0 18px">
    <div class="progress">${ageKeys.map((k, i) => `<i title="${ageLabels[i]}" style="background:${ageColors[i]};width:${a.open ? (getVal(a, k) / a.open) * 100 : 0}%"></i>`).join('')}</div>
    <div class="age-legend">${ageKeys.map((k, i) => `<div class="age-item"><span><i style="background:${ageColors[i]}"></i>${ageLabels[i]}</span><b>${cash(getVal(a, k))}</b><small>${pct(div(getVal(a, k), a.open))}</small></div>`).join('')}</div>
  </div>`;
  const rows = bs.slice().sort((u, v) => (ar ? v.m.aro : v.m.apo) - (ar ? u.m.aro : u.m.apo));

  return {
    exportRows: [['Branch', 'Balance INR', 'Overdue INR', 'Overdue %'], ...rows.map((x) => [x.name, x.m[kind].open / 100, (ar ? x.m.aro : x.m.apo) / 100, (ar ? x.m.aroPct : x.m.apoPct) * 100])],
    html: `
      <div class="kpi-grid">
        ${mKpi(ar ? 'Receivables' : 'Payables', a.open, '▤', 'Closing balance', '', null, null, 0)}
        ${mKpi('Overdue', over, '!', 'Past original due date', chip(pct(opct), 'bad'), null, null, 1)}
        ${kpi(ar ? 'DSO' : 'DPO', dec(days) + ' <span class="unit">days</span>', '◉', ar ? 'Collection period' : 'Payment period', '', null, null, 2)}
        ${mKpi(ar ? 'Collections' : 'Payments', a.settled, '⇄', 'Actual cash settlements', '', null, null, 3)}
      </div>
      <div class="panel-grid">
        ${panel('Aging distribution', 'Outstanding balances as of month-end', ageBar + renderTable({
          id: `${kind}BucketTable`,
          caption: 'Aging buckets',
          headers: ['Age bucket', 'Balance'],
          rows: ageKeys.map((k, i) => ({ cells: [{ html: esc(ageLabels[i]), value: i }, { html: cash(getVal(a, k)), value: getVal(a, k) }] })),
        }), '', 4)}
        ${panel('Balance and overdue trend', 'Closing amount · ₹ Cr', chartCanvas('agingTrendChart', mo.map((x) => monthLabel(x.m)), s, 'line', { title: 'Aging trend' }, chartRegistry), legend(s), 5)}
      </div>
      <div class="full">
        ${panel('Branch exposure', 'Prioritize high-overdue balances', renderTable({
          id: `${kind}BranchTable`,
          caption: 'Branch exposure',
          headers: ['Branch', 'Balance (Cr)', 'Overdue (Cr)', 'Overdue %'],
          rows: rows.map((x) => ({
            cells: [
              { html: esc(x.name), value: x.name },
              { html: cval(x.m[kind].open), value: x.m[kind].open },
              { html: cval(ar ? x.m.aro : x.m.apo), value: ar ? x.m.aro : x.m.apo },
              { html: chip(pct(ar ? x.m.aroPct : x.m.apoPct), 'bad'), value: ar ? x.m.aroPct : x.m.apoPct },
            ],
          })),
        }), '', 6)}
      </div>
    `,
  };
}

export function renderWC({ m, mo, chartRegistry }) {
  const ss = [
    { name: 'DSO', color: '#0d9488', values: mo.map((x) => x.dso) },
    { name: 'DPO', color: '#f59e0b', values: mo.map((x) => x.dpo) },
    { name: 'DIO', color: '#3b82f6', values: mo.map((x) => x.dio) },
  ];
  const t = [
    ['Cash', m.b.cash],
    ['Trade receivables', m.b.ar],
    ['Inventory', m.b.inv],
    ['Other current assets', m.b.gst],
    ['Current assets', m.b.ca],
    ['Current liabilities', m.b.cl],
    ['Working capital', m.b.wc],
  ];
  return {
    exportRows: [['Metric', 'Amount INR'], ...t.map((x) => [x[0], x[1] / 100])],
    html: `
      <div class="kpi-grid">
        ${mKpi('Working capital', m.b.wc, '⇄', 'Current assets − current liabilities', '', null, null, 0)}
        ${kpi('DSO', dec(m.dso) + ' <span class="unit">days</span>', '↙', 'Average receivables', '', null, null, 1)}
        ${kpi('DPO', dec(m.dpo) + ' <span class="unit">days</span>', '↗', 'Average payables', '', null, null, 2)}
        ${kpi('Cash conversion cycle', dec(m.ccc) + ' <span class="unit">days</span>', '◉', 'DSO + DIO − DPO', '', null, null, 3)}
      </div>
      <div class="panel-grid">
        ${panel('Working-capital efficiency', 'Days over the selected monthly periods', chartCanvas('wcTrendChart', mo.map((x) => monthLabel(x.m)), ss, 'line', { suffix: 'd', title: 'Working capital efficiency' }, chartRegistry), legend(ss), 4)}
        ${panel('Working capital position', 'Closing values · ₹ Cr', renderTable({
          id: 'wcTable',
          caption: 'Working capital position',
          headers: ['Item', 'Amount'],
          rows: t.map(([n, v]) => ({ total: n === 'Working capital', cells: [{ html: esc(n), value: n }, { html: cval(v), value: v }] })),
        }), '', 5)}
      </div>
    `,
  };
}

export function renderBranch({ m, bs, chartRegistry }) {
  const r = bs.slice().sort((a, b) => b.m.pl.revenue - a.m.pl.revenue);
  const s = [
    { name: 'Revenue', color: '#0d9488', values: r.map((x) => cr(x.m.pl.revenue)) },
    { name: 'Net profit', color: '#60a5fa', values: r.map((x) => cr(x.m.pl.pat)) },
  ];
  return {
    exportRows: [['Branch', 'Region', 'Revenue INR', 'Profit INR', 'EBITDA %', 'AR overdue %'], ...r.map((x) => [x.name, x.region, x.m.pl.revenue / 100, x.m.pl.pat / 100, x.m.pl.em * 100, x.m.aroPct * 100])],
    html: `
      <div class="kpi-grid">
        ${mKpi('Total revenue', m.pl.revenue, '↗', 'Accessible selected branches', '', null, null, 0)}
        ${mKpi('Total profit', m.pl.pat, '◆', 'Net profit', '', null, null, 1)}
        ${kpi('Branches', String(r.length), '▥', 'Active scope', '', null, null, 2)}
        ${kpi('Gross margin', pct(m.pl.gm), '⌁', 'Selected branch mix', '', null, null, 3)}
      </div>
      <div class="full">
        ${panel('Branch comparison', 'Revenue and net profit · ₹ Cr', chartCanvas('branchChart', r.map((x) => x.name), s, 'bar', { title: 'Branch comparison' }, chartRegistry), legend(s), 4)}
      </div>
      <div class="full">
        ${panel('Branch financial performance', 'Click any column header to sort, or click a branch to filter', renderTable({
          id: 'branchPerfTable',
          caption: 'Branch financial performance',
          headers: [
            { label: 'Branch', type: 'text', align: 'left' },
            { label: 'Region', type: 'text', align: 'left' },
            { label: 'Revenue (Cr)', type: 'number' },
            { label: 'Net profit (Cr)', type: 'number' },
            { label: 'EBITDA %', type: 'number' },
            { label: 'AR overdue', type: 'number' },
          ],
          rows: r.map((x) => ({
            cells: [
              { html: `<button type="button" class="tiny-btn" data-branch="${x.id}">${esc(x.name)}</button>`, value: x.name },
              { html: esc(x.region), value: x.region },
              { html: cval(x.m.pl.revenue), value: x.m.pl.revenue },
              { html: cval(x.m.pl.pat), value: x.m.pl.pat },
              { html: pct(x.m.pl.em), value: x.m.pl.em },
              { html: pct(x.m.aroPct), value: x.m.aroPct },
            ],
          })),
        }), '', 5)}
      </div>
    `,
  };
}

export function renderKRA({ kras, filterStatus }) {
  const count = (s) => kras.filter((r) => r.status === s).length;
  const rr = kras.filter((r) => filterStatus === 'all' || r.status === filterStatus);
  return {
    exportRows: [['Metric', 'Owner', 'Actual', 'Target', 'Status', 'Action'], ...rr.map((r) => [r.name, r.owner, r.actual, r.targetLabel, r.status, r.action])],
    html: `
      <div class="kpi-grid">
        ${kpi('Tracked KRAs', String(kras.length), '◎', 'Selected financial scope', '', null, null, 0)}
        ${kpi('On track', String(count('On track')), '✓', 'Meeting target', chip('Healthy', 'good'), null, null, 1)}
        ${kpi('Action needed', String(count('Action needed')), '!', 'Outside target', chip('Priority', 'bad'), null, null, 2)}
        ${kpi('Watch / monitor', String(count('Watch') + count('Monitor')), '◉', 'Observe trends', '', null, null, 3)}
      </div>
      <div class="full">
        ${panel('KRA performance', 'Management benchmarks across profitability, liquidity and working capital', renderTable({
          id: 'kraTable',
          caption: 'KRA performance scorecard',
          headers: [
            { label: 'Metric', type: 'text', align: 'left' },
            { label: 'Owner', type: 'text', align: 'left' },
            { label: 'Actual', type: 'number' },
            { label: 'Target', type: 'text' },
            { label: 'Status', type: 'text' },
            { label: 'Recommended action', type: 'text', align: 'left' },
          ],
          rows: rr.map((r) => ({
            cells: [
              { html: esc(r.name), value: r.name },
              { html: esc(r.owner), value: r.owner },
              { html: esc(r.actual), value: Number.isFinite(r.v) ? r.v : -1e18 },
              { html: esc(r.targetLabel), value: r.targetLabel },
              { html: statusChip(r.status), value: r.status },
              { html: `<span class="caption">${esc(r.action)}</span>`, value: r.action },
            ],
          })),
        }), `<div class="table-actions"><select id="statusFilter" class="tiny-btn" aria-label="KRA status filter">${['all', 'On track', 'Action needed', 'Watch', 'Monitor', 'Unavailable'].map((s) => `<option ${filterStatus === s ? 'selected ' : ''}value="${s}">${s === 'all' ? 'All statuses' : s}</option>`).join('')}</select></div>`, 4)}
      </div>
    `,
  };
}

export function renderControls({ m, datasetMeta }) {
  const passed = m.checks.filter(([, v]) => Math.abs(v) <= 1).length;
  return {
    exportRows: [['Control', 'Difference INR', 'Result'], ...m.checks.map(([n, v]) => [n, v / 100, Math.abs(v) <= 1 ? 'PASS' : 'FAIL'])],
    html: `
      <div class="kpi-grid">
        ${kpi('Checks passed', `${passed}/${m.checks.length}`, '✓', 'Selected scope', chip(passed === m.checks.length ? 'All passed' : 'Investigate', passed === m.checks.length ? 'good' : 'bad'), null, null, 0)}
        ${kpi('Source records', datasetMeta.sourceRecords, '▤', datasetMeta.label, '', null, null, 1)}
        ${kpi('Accounting journals', datasetMeta.journals, '◇', 'Dataset-level validations', '', null, null, 2)}
        ${kpi('Branch-month periods', intFmt.format(datasetMeta.periods), '▥', 'Independently reconciled', '', null, null, 3)}
      </div>
      <div class="full">
        ${panel('Reconciliation results', 'Ledger-to-subledger checks · exact integer paise precision', renderTable({
          id: 'controlsTable',
          caption: 'Reconciliation controls',
          headers: ['Financial control', 'Difference (₹)', 'Result'],
          rows: m.checks.map(([n, v]) => ({
            cells: [
              { html: esc(n), value: n },
              { html: fmt.format(v / 100), value: v },
              { html: statusChip(Math.abs(v) <= 1 ? 'On track' : 'Action needed'), value: Math.abs(v) <= 1 ? 'PASS' : 'FAIL' },
            ],
          })),
        }), '', 4)}
      </div>
    `,
  };
}

export function renderLive({ embedUrl }) {
  return {
    exportRows: [],
    html: embedUrl
      ? `<section class="panel full anim-card"><div class="panel-head"><div><h2>Private Power BI report</h2><p>Authentication and data access are controlled by Microsoft Power BI.</p></div><button type="button" class="tiny-btn" id="changeEmbed">Change report URL</button></div><iframe class="embed-frame" title="Private Power BI report" src="${esc(embedUrl)}" allowfullscreen></iframe></section>`
      : `<section class="panel connection-box anim-card"><span class="pill">Secure embedding</span><h2>Power BI stays the calculation engine</h2><p>Connect your published Northstar report. This viewer does not duplicate the live semantic model or apply client-side row security. Microsoft handles user permissions.</p><button type="button" class="button primary" id="connectReport">Connect report URL</button></section>`,
  };
}
