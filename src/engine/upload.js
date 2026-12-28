import * as XLSX from 'xlsx';

/**
 * Parse an uploaded File (.xlsx, .xls, or .csv) completely client-side.
 * Returns { fileName, sheetNames, sheets: { [name]: { headers, rows } } }
 */
export async function parseSpreadsheetFile(file) {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });

  if (!workbook.SheetNames.length) {
    throw new Error('The uploaded file contains no sheets.');
  }

  const sheets = {};
  for (const name of workbook.SheetNames) {
    const sheet = workbook.Sheets[name];
    const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
    // Trim completely empty rows
    const nonEmpty = matrix.filter((row) =>
      row.some((cell) => String(cell ?? '').trim() !== '')
    );
    if (!nonEmpty.length) {
      sheets[name] = { headers: [], rows: [] };
      continue;
    }
    const headers = nonEmpty[0].map((h, i) => {
      const label = String(h ?? '').trim();
      return label || `Column ${i + 1}`;
    });
    const rows = nonEmpty.slice(1).map((row) =>
      headers.map((_, idx) => formatCellValue(row[idx]))
    );
    sheets[name] = { headers, rows };
  }

  return {
    fileName: file.name,
    sheetNames: workbook.SheetNames,
    sheets,
  };
}

function formatCellValue(v) {
  if (v === null || v === undefined) return '';
  if (v instanceof Date && !Number.isNaN(v.getTime())) {
    const y = v.getFullYear();
    const m = String(v.getMonth() + 1).padStart(2, '0');
    const d = String(v.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return v;
}

function normalizeHeader(h) {
  return String(h || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function findCol(headers, aliases) {
  const norm = headers.map(normalizeHeader);
  for (const alias of aliases) {
    const idx = norm.indexOf(alias);
    if (idx !== -1) return idx;
  }
  return -1;
}

function toNumber(v) {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  const cleaned = String(v ?? '')
    .replace(/[₹$,%\s,]/g, '')
    .replace(/−/g, '-');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function normalizeMonth(raw) {
  const s = String(raw ?? '').trim();
  const ym = s.match(/^(\d{4})[-/](\d{1,2})/);
  if (ym) return `${ym[1]}-${ym[2].padStart(2, '0')}`;
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) {
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  }
  return null;
}

/**
 * Inspect a parsed sheet and determine whether it matches the Northstar Financial Schema
 * (has Month + Branch + Revenue) so we can synthesize a full FINANCE_DATA cube!
 */
export function detectSchemaAndConvert(headers, rows) {
  const colMonth = findCol(headers, ['month', 'period', 'date', 'yearmonth', 'ym']);
  const colBranch = findCol(headers, ['branch', 'branchname', 'location', 'city', 'store', 'unit']);
  const colRegion = findCol(headers, ['region', 'zone', 'territory', 'area']);
  const colRev = findCol(headers, ['revenue', 'sales', 'netsales', 'revenuecr', 'income', 'turnover']);

  if (colMonth === -1 || colBranch === -1 || colRev === -1 || rows.length === 0) {
    return { mode: 'tabular', financeData: null };
  }

  const colCogs = findCol(headers, ['cogs', 'costofgoodssold', 'cost', 'cogscr', 'directcost']);
  const colOpex = findCol(headers, ['opex', 'operatingexpenses', 'expenses', 'opexcr', 'operatingcost']);
  const colDep = findCol(headers, ['depreciation', 'dep', 'depreciationcr']);
  const colInt = findCol(headers, ['interest', 'financecosts', 'interestcr']);
  const colTax = findCol(headers, ['tax', 'incometax', 'taxcr']);
  const colBudRev = findCol(headers, ['budgetrevenue', 'budget', 'targetrevenue', 'planrevenue', 'budgetcr']);
  const colForeRev = findCol(headers, ['forecastrevenue', 'forecast', 'forecastcr']);
  const colCash = findCol(headers, ['cash', 'closingcash', 'cashcr', 'bankcash']);
  const colAr = findCol(headers, ['receivables', 'ar', 'tradereceivables', 'arcr']);
  const colAp = findCol(headers, ['payables', 'ap', 'tradepayables', 'apcr']);
  const colInv = findCol(headers, ['inventory', 'inv', 'stock', 'inventorycr']);
  const colOcf = findCol(headers, ['operatingcashflow', 'ocf', 'ocfcr']);
  const colCapex = findCol(headers, ['capex', 'capexcr', 'investing']);

  // Detect unit scale: if header mentions "Cr" or median revenue < 5000, treat inputs as ₹ Crore (× 1e9 paise),
  // else treat as ₹ INR (× 100 paise).
  const revHeader = String(headers[colRev] || '').toLowerCase();
  const sampleRevs = rows.map((r) => Math.abs(toNumber(r[colRev]))).filter((x) => x > 0);
  const medianRev = sampleRevs.length ? sampleRevs.sort((a, b) => a - b)[Math.floor(sampleRevs.length / 2)] : 0;
  const isCrore = /\bcr\b|crore/i.test(revHeader) || (medianRev > 0 && medianRev < 10000);
  const scale = isCrore ? 1e9 : 100;

  const branchMap = new Map();
  const monthSet = new Set();
  const grouped = new Map();

  for (const row of rows) {
    const m = normalizeMonth(row[colMonth]);
    const bName = String(row[colBranch] ?? '').trim();
    if (!m || !bName) continue;

    if (!branchMap.has(bName)) {
      const region = colRegion !== -1 ? String(row[colRegion] ?? '').trim() || 'National' : 'National';
      branchMap.set(bName, { id: branchMap.size + 1, name: bName, region, state: region });
    }
    const bId = branchMap.get(bName).id;
    monthSet.add(m);

    const rev = Math.round(toNumber(row[colRev]) * scale);
    const cogs = colCogs !== -1 ? Math.round(toNumber(row[colCogs]) * scale) : Math.round(rev * 0.68);
    const opex = colOpex !== -1 ? Math.round(toNumber(row[colOpex]) * scale) : Math.round(rev * 0.14);
    const dep = colDep !== -1 ? Math.round(toNumber(row[colDep]) * scale) : Math.round(rev * 0.015);
    const interest = colInt !== -1 ? Math.round(toNumber(row[colInt]) * scale) : Math.round(rev * 0.008);
    const pbt = rev - cogs - opex - dep - interest;
    const tax = colTax !== -1 ? Math.round(toNumber(row[colTax]) * scale) : Math.max(0, Math.round(pbt * 0.25));
    const budRev = colBudRev !== -1 ? Math.round(toNumber(row[colBudRev]) * scale) : Math.round(rev * 1.02);
    const foreRev = colForeRev !== -1 ? Math.round(toNumber(row[colForeRev]) * scale) : Math.round(rev * 1.01);

    const cashClose = colCash !== -1 ? Math.round(toNumber(row[colCash]) * scale) : Math.round(rev * 0.55);
    const arClose = colAr !== -1 ? Math.round(toNumber(row[colAr]) * scale) : Math.round(rev * 1.15);
    const apClose = colAp !== -1 ? Math.round(toNumber(row[colAp]) * scale) : Math.round(cogs * 1.05);
    const invClose = colInv !== -1 ? Math.round(toNumber(row[colInv]) * scale) : Math.round(cogs * 0.95);
    const ocf = colOcf !== -1 ? Math.round(toNumber(row[colOcf]) * scale) : Math.round((rev - cogs - opex - tax) * 0.85);
    const capex = colCapex !== -1 ? Math.round(Math.abs(toNumber(row[colCapex])) * scale) : Math.round(dep * 1.1);

    const key = `${bId}|${m}`;
    if (!grouped.has(key)) {
      grouped.set(key, {
        b: bId, m, rev, cogs, opex, dep, interest, tax, budRev, foreRev,
        cashClose, arClose, apClose, invClose, ocf, capex,
      });
    } else {
      const g = grouped.get(key);
      g.rev += rev; g.cogs += cogs; g.opex += opex; g.dep += dep;
      g.interest += interest; g.tax += tax; g.budRev += budRev; g.foreRev += foreRev;
      g.cashClose += cashClose; g.arClose += arClose; g.apClose += apClose;
      g.invClose += invClose; g.ocf += ocf; g.capex += capex;
    }
  }

  const months = [...monthSet].sort();
  const branches = [...branchMap.values()];
  if (!months.length || !branches.length) {
    return { mode: 'tabular', financeData: null };
  }

  // Build cumulative balanced records per branch
  const records = [];
  for (const branch of branches) {
    const bItems = [...grouped.values()]
      .filter((x) => x.b === branch.id)
      .sort((a, b) => a.m.localeCompare(b.m));

    let cumRev = 0, cumCogs = 0, cumOpex = 0, cumDep = 0, cumInt = 0, cumTax = 0;
    let prevCash = bItems[0].cashClose;
    let prevAr = bItems[0].arClose;
    let prevAp = bItems[0].apClose;
    let prevInv = bItems[0].invClose;

    for (const item of bItems) {
      const ppe = Math.round(item.rev * 0.45);
      const debt = Math.round(item.rev * 0.25);

      const makeEnd = (cashV, arV, invV, apV, cRev, cCogs, cOpex, cDep, cInt, cTax) => {
        const pat = cRev - cCogs - cOpex - cDep - cInt - cTax;
        const assets = cashV + arV + invV + ppe;
        const liab = apV + debt;
        const capital = assets - liab - pat;
        return {
          '1000': cashV,
          '1100': arV,
          '1200': invV,
          '1300': 0,
          '1500': ppe,
          '1590': 0,
          '2000': -apV,
          '2100': 0,
          '2200': 0,
          '2300': 0,
          '2500': -debt,
          '3000': -capital,
          '4000': -cRev,
          '5000': cCogs,
          '6000': cOpex,
          '7000': cDep,
          '7100': cInt,
          '7200': cTax,
        };
      };

      const begin = makeEnd(prevCash, prevAr, prevInv, prevAp, cumRev, cumCogs, cumOpex, cumDep, cumInt, cumTax);
      cumRev += item.rev;
      cumCogs += item.cogs;
      cumOpex += item.opex;
      cumDep += item.dep;
      cumInt += item.interest;
      cumTax += item.tax;

      const end = makeEnd(
        item.cashClose, item.arClose, item.invClose, item.apClose,
        cumRev, cumCogs, cumOpex, cumDep, cumInt, cumTax
      );

      const budRatio = item.rev ? item.budRev / item.rev : 1;
      const foreRatio = item.rev ? item.foreRev / item.rev : 1;

      const arNotDue = Math.round(item.arClose * 0.72);
      const ar1 = Math.round(item.arClose * 0.14);
      const ar2 = Math.round(item.arClose * 0.08);
      const ar3 = Math.round(item.arClose * 0.04);
      const ar4 = item.arClose - arNotDue - ar1 - ar2 - ar3;

      const apNotDue = Math.round(item.apClose * 0.78);
      const ap1 = Math.round(item.apClose * 0.12);
      const ap2 = Math.round(item.apClose * 0.06);
      const ap3 = Math.round(item.apClose * 0.02);
      const ap4 = item.apClose - apNotDue - ap1 - ap2 - ap3;

      const netCF = item.cashClose - prevCash;
      const icf = -item.capex;
      const fcf = netCF - item.ocf - icf;

      const periodA = {
        '1000': item.cashClose - prevCash,
        '1100': item.arClose - prevAr,
        '1200': item.invClose - prevInv,
        '2000': -(item.apClose - prevAp),
        '4000': -item.rev,
        '5000': item.cogs,
        '6000': item.opex,
        '7000': item.dep,
        '7100': item.interest,
        '7200': item.tax,
      };
      // Ensure period trial balance sums to zero
      const tbDiff = Object.values(periodA).reduce((z, v) => z + v, 0);
      periodA['3100'] = -tbDiff;

      records.push({
        b: branch.id,
        m: item.m,
        a: periodA,
        budget: {
          '4000': -item.budRev,
          '5000': Math.round(item.cogs * budRatio),
          '6000': Math.round(item.opex * budRatio),
          '7000': item.dep,
          '7100': item.interest,
          '7200': Math.round(item.tax * budRatio),
        },
        forecast: {
          '4000': -item.foreRev,
          '5000': Math.round(item.cogs * foreRatio),
          '6000': Math.round(item.opex * foreRatio),
          '7000': item.dep,
          '7100': item.interest,
          '7200': Math.round(item.tax * foreRatio),
        },
        cf: { Operating: item.ocf, Investing: icf, Financing: fcf, Capex: item.capex },
        s: { gross: Math.round(item.rev * 1.18), net: item.rev, cogs: item.cogs },
        p: { gross: Math.round(item.cogs * 1.18), net: item.cogs },
        ar: {
          not_due: arNotDue, '1_30': ar1, '31_60': ar2, '61_90': ar3, '90_plus': ar4,
          open: item.arClose, settled: Math.round(item.rev * 0.92),
        },
        ap: {
          not_due: apNotDue, '1_30': ap1, '31_60': ap2, '61_90': ap3, '90_plus': ap4,
          open: item.apClose, settled: Math.round(item.cogs * 0.9),
        },
        inv: item.invClose - prevInv,
        begin,
        end,
        inventory_snapshot: item.invClose,
      });

      prevCash = item.cashClose;
      prevAr = item.arClose;
      prevAp = item.apClose;
      prevInv = item.invClose;
    }
  }

  return {
    mode: 'financial',
    unitLabel: isCrore ? '₹ Crore' : '₹ INR',
    financeData: { months, branches, records },
  };
}

/**
 * Download a sample Excel (.xlsx) or CSV (.csv) template that triggers full Financial Mode recalculation.
 */
export function downloadTemplate(format = 'xlsx') {
  const sampleRows = [
    ['Month', 'Branch', 'Region', 'Revenue (Cr)', 'COGS (Cr)', 'Opex (Cr)', 'Budget Revenue (Cr)', 'Forecast Revenue (Cr)', 'Closing Cash (Cr)', 'Receivables (Cr)', 'Payables (Cr)', 'Inventory (Cr)', 'Operating Cash Flow (Cr)', 'Capex (Cr)'],
    ['2025-04', 'Delhi', 'North', 2.45, 1.62, 0.34, 2.40, 2.42, 1.35, 2.15, 1.48, 1.82, 0.36, 0.08],
    ['2025-05', 'Delhi', 'North', 2.68, 1.75, 0.36, 2.55, 2.60, 1.52, 2.28, 1.54, 1.88, 0.42, 0.05],
    ['2025-06', 'Delhi', 'North', 2.82, 1.84, 0.37, 2.75, 2.78, 1.78, 2.34, 1.59, 1.91, 0.48, 0.12],
    ['2025-04', 'Mumbai', 'West', 3.10, 2.02, 0.41, 3.00, 3.05, 1.85, 2.68, 1.92, 2.15, 0.51, 0.10],
    ['2025-05', 'Mumbai', 'West', 3.35, 2.18, 0.43, 3.20, 3.28, 2.12, 2.84, 2.01, 2.22, 0.58, 0.09],
    ['2025-06', 'Mumbai', 'West', 3.52, 2.26, 0.45, 3.40, 3.48, 2.44, 2.95, 2.08, 2.30, 0.64, 0.14],
    ['2025-04', 'Bengaluru', 'South', 2.75, 1.78, 0.35, 2.70, 2.72, 1.64, 2.30, 1.66, 1.90, 0.45, 0.07],
    ['2025-05', 'Bengaluru', 'South', 2.94, 1.88, 0.37, 2.85, 2.90, 1.90, 2.42, 1.72, 1.96, 0.52, 0.06],
    ['2025-06', 'Bengaluru', 'South', 3.18, 2.01, 0.39, 3.05, 3.12, 2.18, 2.55, 1.79, 2.04, 0.59, 0.11],
  ];

  const ws = XLSX.utils.aoa_to_sheet(sampleRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'FinancialData');

  if (format === 'csv') {
    const csv = XLSX.utils.sheet_to_csv(ws);
    downloadBlob(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }), 'Northstar_Finance_Template.csv');
  } else {
    const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    downloadBlob(
      new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
      'Northstar_Finance_Template.xlsx'
    );
  }
}

/**
 * Export multiple named tables into a single multi-sheet Excel (.xlsx) workbook.
 */
export function exportWorkbook(sheetsMap, fileName = 'Northstar_Finance360_All_Tables.xlsx') {
  const wb = XLSX.utils.book_new();
  for (const [rawName, aoa] of Object.entries(sheetsMap)) {
    if (!aoa || !aoa.length) continue;
    const safeName = rawName.replace(/[\\/?*[\]:]/g, '').slice(0, 31) || 'Sheet';
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    XLSX.utils.book_append_sheet(wb, ws, safeName);
  }
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  downloadBlob(
    new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    fileName
  );
}

export function exportArrayToCSV(aoa, fileName) {
  if (!aoa || !aoa.length) return;
  const quote = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const txt = aoa.map((r) => r.map(quote).join(',')).join('\n');
  downloadBlob(new Blob(['\uFEFF', txt], { type: 'text/csv;charset=utf-8' }), fileName);
}

function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
