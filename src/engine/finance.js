export const fmt = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});
export const num = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 1,
});
export const intFmt = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));

export const cr = (v) => v / 1e9;
export const cash = (v) => '₹' + fmt.format(cr(v)) + ' Cr';
export const cval = (v) => fmt.format(cr(v));
export const pct = (v) => (Number.isFinite(v) ? (v * 100).toFixed(1) + '%' : '—');
export const dec = (v) => (Number.isFinite(v) ? num.format(v) : '—');
export const div = (a, b) => (b ? a / b : NaN);

export const ageKeys = ['not_due', '1_30', '31_60', '61_90', '90_plus'];
export const ageLabels = ['Not due', '1–30 days', '31–60 days', '61–90 days', '90+ days'];
export const ageColors = ['#0d9488', '#38bdf8', '#f59e0b', '#f97316', '#e11d48'];

export function fiscal(m) {
  const [y, n] = String(m).split('-').map(Number);
  return String(n >= 4 ? y : y - 1);
}

export function fiscalLabel(fy) {
  const y = Number(fy);
  return Number.isFinite(y) ? `FY ${y}–${String((y + 1) % 100).padStart(2, '0')}` : String(fy);
}

export function monthLabel(m, year = true) {
  if (!m) return '—';
  const d = new Date(m + '-01T00:00:00Z');
  if (Number.isNaN(d.getTime())) return String(m);
  return d.toLocaleString('en-GB', {
    month: 'short',
    ...(year ? { year: '2-digit' } : {}),
    timeZone: 'UTC',
  });
}

function addObj(dst, src) {
  for (const [k, v] of Object.entries(src || {})) {
    dst[k] = (dst[k] || 0) + (Number(v) || 0);
  }
}

export const getVal = (a, k) => a?.[String(k)] || 0;

export function calc(rows) {
  const a = {}, bud = {}, fore = {}, cf = {}, s = {}, p = {}, begin = {}, end = {}, ar = {}, ap = {};
  let inv = 0;
  let invSnapshot = 0;
  const grouped = {};

  for (const r of rows) {
    addObj(a, r.a);
    addObj(bud, r.budget);
    addObj(fore, r.forecast);
    addObj(cf, r.cf);
    addObj(s, r.s);
    addObj(p, r.p);
    inv += r.inv || 0;
    (grouped[r.b] ??= []).push(r);
  }

  for (const rs of Object.values(grouped)) {
    rs.sort((x, y) => x.m.localeCompare(y.m));
    addObj(begin, rs[0].begin);
    const last = rs.at(-1);
    addObj(end, last.end);
    invSnapshot += last.inventory_snapshot || 0;
    for (const k of ageKeys) {
      ar[k] = (ar[k] || 0) + getVal(last.ar, k);
      ap[k] = (ap[k] || 0) + getVal(last.ap, k);
    }
    ar.open = (ar.open || 0) + getVal(last.ar, 'open');
    ap.open = (ap.open || 0) + getVal(last.ap, 'open');
    ar.settled = (ar.settled || 0) + rs.reduce((sum, r) => sum + getVal(r.ar, 'settled'), 0);
    ap.settled = (ap.settled || 0) + rs.reduce((sum, r) => sum + getVal(r.ap, 'settled'), 0);
  }

  const pnl = (x) => {
    const revenue = -getVal(x, 4000);
    const cost = getVal(x, 5000);
    const opex = [6000, 6100, 6200, 6300, 6400, 6500, 6600].reduce((z, k) => z + getVal(x, k), 0);
    const gp = revenue - cost;
    const ebitda = gp - opex;
    const dep = getVal(x, 7000);
    const ebit = ebitda - dep;
    const interest = getVal(x, 7100);
    const pbt = ebit - interest;
    const tax = getVal(x, 7200);
    const pat = pbt - tax;
    return {
      revenue, cost, gp, opex, ebitda, dep, ebit, interest, pbt, tax, pat,
      gm: div(gp, revenue),
      em: div(ebitda, revenue),
      nm: div(pat, revenue),
      om: div(opex, revenue),
    };
  };

  const bs = (x) => {
    const cashVal = getVal(x, 1000);
    const arVal = getVal(x, 1100);
    const invVal = getVal(x, 1200);
    const gst = getVal(x, 1300);
    const ca = cashVal + arVal + invVal + gst;
    const ppe = getVal(x, 1500) + getVal(x, 1590);
    const assets = ca + ppe;
    const apVal = -getVal(x, 2000);
    const cl = -(getVal(x, 2000) + getVal(x, 2100) + getVal(x, 2200) + getVal(x, 2300));
    const ncl = -getVal(x, 2500);
    const liab = cl + ncl;
    const debt = -(getVal(x, 2200) + getVal(x, 2500));
    const capital = -(getVal(x, 3000) + getVal(x, 3100));
    const earned = pnl(x).pat;
    const equity = capital + earned;
    return {
      cash: cashVal, ar: arVal, inv: invVal, gst, ca, ppe, assets,
      ap: apVal, cl, ncl, liab, debt, capital, earned, equity,
      wc: ca - cl,
      current: div(ca, cl),
      quick: div(ca - invVal, cl),
      de: div(debt, equity),
      gstPay: -getVal(x, 2100),
    };
  };

  const pl = pnl(a);
  const budget = pnl(bud);
  const forecast = pnl(fore);
  const b = bs(end);
  const o = bs(begin);
  const monthset = [...new Set(rows.map((r) => r.m))].sort();
  const start = new Date((monthset[0] || '2023-04') + '-01T00:00Z');
  const final = new Date((monthset.at(-1) || '2023-04') + '-01T00:00Z');
  final.setUTCMonth(final.getUTCMonth() + 1);
  const days = Math.max(1, (final - start) / 86400000);

  const dso = div((o.ar + b.ar) / 2, getVal(s, 'gross')) * days;
  const dpo = div((o.ap + b.ap) / 2, getVal(p, 'gross')) * days;
  const dio = div((o.inv + b.inv) / 2, pl.cost) * days;

  const ocf = getVal(cf, 'Operating');
  const icf = getVal(cf, 'Investing');
  const fcf = getVal(cf, 'Financing');
  const netCF = ocf + icf + fcf;
  const capex = getVal(cf, 'Capex');
  const free = ocf - capex;
  const aro = (ar.open || 0) - getVal(ar, 'not_due');
  const apo = (ap.open || 0) - getVal(ap, 'not_due');

  return {
    a, bud, fore, cf, s, p, pl, budget, forecast, b, o, ar, ap, aro, apo,
    aroPct: div(aro, ar.open),
    apoPct: div(apo, ap.open),
    dso, dpo, dio,
    ccc: dso + dio - dpo,
    days, ocf, icf, fcf, netCF, capex, free,
    roa: div((pl.pat * 365) / days, (o.assets + b.assets) / 2),
    roe: div((pl.pat * 365) / days, (o.equity + b.equity) / 2),
    turn: div((pl.cost * 365) / days, (o.inv + b.inv) / 2),
    interestCover: div(pl.ebit, pl.interest),
    achievement: div(pl.revenue, budget.revenue),
    checks: [
      ['Trial balance', Object.values(a).reduce((z, v) => z + v, 0)],
      ['Balance sheet', b.assets - b.liab - b.equity],
      ['Receivables', b.ar - (ar.open || 0)],
      ['Payables', b.ap - (ap.open || 0)],
      ['Cash flow', b.cash - o.cash - netCF],
      ['Inventory', b.inv - invSnapshot],
      ['Revenue', pl.revenue - getVal(s, 'net')],
      ['COGS', pl.cost - getVal(s, 'cogs')],
    ],
    monthset,
  };
}

export function scopedMonths(rows) {
  return [...new Set(rows.map((r) => r.m))].sort();
}

export function getPrevious(rows, allRecords) {
  const keys = new Set(
    rows.map((r) => r.b + '|' + (Number(r.m.slice(0, 4)) - 1) + r.m.slice(4))
  );
  return allRecords.filter((r) => keys.has(r.b + '|' + r.m));
}

export function monthly(rows) {
  return scopedMonths(rows).map((m) => ({
    m,
    ...calc(rows.filter((r) => r.m === m)),
  }));
}

export function branked(rows, branches) {
  return branches
    .map((b) => ({
      name: b.name,
      id: b.id,
      region: b.region,
      state: b.state || '',
      m: calc(rows.filter((r) => r.b === b.id)),
      has: rows.some((r) => r.b === b.id),
    }))
    .filter((b) => b.has);
}

export function delta(a, b) {
  if (!Number.isFinite(b) || b === 0) return { text: 'No prior period', cls: 'neutral' };
  const d = (a - b) / Math.abs(b);
  return {
    text: (d >= 0 ? '↑ ' : '↓ ') + Math.abs(d * 100).toFixed(1) + '%',
    cls: d >= 0 ? 'good' : 'bad',
  };
}

export function score(m) {
  const r = [];
  function add(name, owner, v, target, dir, format, action) {
    const f =
      format === 'pct'
        ? pct
        : format === 'cash'
          ? cash
          : format === 'days'
            ? (x) => dec(x) + 'd'
            : dec;
    let status = 'Monitor';
    if (!Number.isFinite(v)) status = 'Unavailable';
    else if (dir === 'eq') status = Math.abs(v - target) <= 1 ? 'On track' : 'Action needed';
    else if (dir === 'up') status = v >= target ? 'On track' : target > 0 && v >= 0.95 * target ? 'Watch' : 'Action needed';
    else if (dir === 'down') status = v <= target ? 'On track' : target > 0 && v <= 1.1 * target ? 'Watch' : 'Action needed';

    r.push({
      name,
      owner,
      v,
      target,
      actual: f(v),
      targetLabel: dir === 'monitor' ? 'Monitor' : f(target),
      status,
      action,
    });
  }

  add('Revenue achievement', 'Sales Head', m.achievement, 1, 'up', 'pct', 'Review shortfalls by branch');
  add('Gross margin', 'CFO', m.pl.gm, 0.25, 'up', 'pct', 'Review price and product mix');
  add('EBITDA margin', 'CFO', m.pl.em, 0.15, 'up', 'pct', 'Review operating leverage');
  add('Net margin', 'CFO', m.pl.nm, 0.10, 'up', 'pct', 'Review costs and tax drivers');
  add('Operating expense ratio', 'COO', m.pl.om, 0.18, 'down', 'pct', 'Review cost center spending');
  add('Revenue variance', 'FP&A', div(m.pl.revenue - m.budget.revenue, m.budget.revenue), 0, 'up', 'pct', 'Investigate revenue shortfall');
  add('Opex favourable variance', 'Controller', m.budget.opex - m.pl.opex, 0, 'up', 'cash', 'Review budget exceptions');
  add('Current ratio', 'Treasury', m.b.current, 1.5, 'up', 'ratio', 'Review short-term assets');
  add('Quick ratio', 'Treasury', m.b.quick, 1, 'up', 'ratio', 'Accelerate collections');
  add('Debt/equity', 'CFO', m.b.de, 1, 'down', 'ratio', 'Review leverage');
  add('Interest coverage', 'Treasury', m.interestCover, 3, 'up', 'ratio', 'Review interest costs');
  add('DSO', 'AR Manager', m.dso, 60, 'down', 'days', 'Prioritize collections');
  add('AR overdue', 'AR Manager', m.aroPct, 0.10, 'down', 'pct', 'Escalate overdue accounts');
  add('DPO', 'AP Manager', m.dpo, 45, 'monitor', 'days', 'Align cash and terms');
  add('AP overdue', 'AP Manager', m.apoPct, 0.05, 'down', 'pct', 'Resolve overdue obligations');
  add('DIO', 'Operations', m.dio, 60, 'down', 'days', 'Optimize inventory levels');
  add('Cash conversion cycle', 'CFO', m.ccc, 75, 'down', 'days', 'Optimize cash cycle');
  add('Free cash flow', 'Treasury', m.free, 0, 'up', 'cash', 'Review cash movement');
  add('ROA annualized', 'CFO', m.roa, 0.08, 'up', 'pct', 'Review asset utilization');
  add('ROE annualized', 'CFO', m.roe, 0.15, 'up', 'pct', 'Review profit and leverage');
  add('GST output closing', 'Tax Lead', m.b.gstPay, 0, 'monitor', 'cash', 'Review tax settlement');
  for (const [name, val] of m.checks.slice(0, 6)) {
    add(name + ' check', 'Controller', val, 0, 'eq', 'cash', 'Investigate differences');
  }
  return r;
}
