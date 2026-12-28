import { esc } from './finance.js';

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/**
 * Render an accessible, responsive, optionally sortable semantic table.
 * Each header can be a string or { label, type: 'text'|'number', align: 'left'|'right', sortable: true }
 * Each row is { cells: (string | { html, value })[], total?: boolean, searchText?: string }
 */
export function renderTable({
  id,
  caption = 'Financial data table',
  headers = [],
  rows = [],
  sortable = true,
  extra = '',
}) {
  const tableId = id || 'tbl_' + Math.random().toString(36).slice(2, 9);
  const captionId = `${tableId}_caption`;

  const normalizedHeaders = headers.map((h, i) =>
    typeof h === 'string'
      ? { label: h, type: i === 0 ? 'text' : 'number', align: i === 0 ? 'left' : 'right', sortable }
      : { align: i === 0 ? 'left' : 'right', type: i === 0 ? 'text' : 'number', sortable, ...h }
  );

  const thead = normalizedHeaders
    .map((h) => {
      const cls = h.align === 'left' ? ' class="left"' : '';
      if (h.sortable) {
        return `<th scope="col"${cls} data-type="${h.type}"><button type="button" data-sort-btn aria-description="Sortable"><span>${esc(h.label)}</span><span class="sort-indicator" aria-hidden="true">▲</span></button></th>`;
      }
      return `<th scope="col"${cls}>${esc(h.label)}</th>`;
    })
    .join('');

  const tbody = rows
    .map((r) => {
      const trAttrs = [
        r.total ? 'class="total" data-total="true"' : '',
        r.searchText ? `data-search="${esc(r.searchText.toLowerCase())}"` : '',
      ]
        .filter(Boolean)
        .join(' ');

      const tds = r.cells
        .map((cell, i) => {
          const isObj = cell && typeof cell === 'object';
          const html = isObj ? cell.html : cell;
          const valAttr =
            isObj && cell.value !== undefined && cell.value !== null
              ? ` data-value="${esc(cell.value)}"`
              : '';
          const alignCls = normalizedHeaders[i]?.align === 'left' ? ' class="left"' : '';
          return `<td${alignCls}${valAttr}>${html}</td>`;
        })
        .join('');

      return `<tr ${trAttrs}>${tds}</tr>`;
    })
    .join('');

  return `<div class="table-wrap" tabindex="0" role="region" aria-labelledby="${captionId}">
    <table class="data-table" id="${tableId}">
      <caption id="${captionId}">${esc(caption)}</caption>
      <thead><tr>${thead}</tr></thead>
      <tbody>${tbody}</tbody>
    </table>
  </div>${extra}`;
}

function parseSortableNumber(text) {
  const cleaned = String(text)
    .replace(/[₹,%×d,\s]/g, '')
    .replace(/Cr$/i, '')
    .replace(/−/g, '-');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : Number.NEGATIVE_INFINITY;
}

function reorderRows(tbody, orderedRows) {
  for (const row of orderedRows) {
    if (typeof tbody.moveBefore === 'function') {
      tbody.moveBefore(row, null);
    } else {
      tbody.appendChild(row);
    }
  }
}

export function wireSortableTables(root = document) {
  const statusEl = document.getElementById('sortStatus');

  for (const table of root.querySelectorAll('table.data-table')) {
    if (table.dataset.sortWired) continue;
    table.dataset.sortWired = '1';

    table.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-sort-btn]');
      if (!btn) return;

      const th = btn.closest('th');
      const tbody = table.tBodies[0];
      if (!th || !tbody) return;

      const direction = th.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';
      for (const header of table.tHead.rows[0].cells) {
        header.removeAttribute('aria-sort');
      }
      th.setAttribute('aria-sort', direction);

      const index = th.cellIndex;
      const type = th.dataset.type || 'text';
      const factor = direction === 'ascending' ? 1 : -1;

      const allRows = [...tbody.rows];
      const regularRows = allRows.filter((r) => r.dataset.total !== 'true');
      const totalRows = allRows.filter((r) => r.dataset.total === 'true');

      const keyed = regularRows.map((row) => {
        const cell = row.cells[index];
        const raw = cell?.dataset.value ?? cell?.textContent.trim() ?? '';
        const val = type === 'number' ? parseSortableNumber(raw) : raw;
        return { row, val };
      });

      keyed.sort((a, b) =>
        type === 'number'
          ? factor * (a.val - b.val)
          : factor * collator.compare(String(a.val), String(b.val))
      );

      reorderRows(tbody, [...keyed.map((k) => k.row), ...totalRows]);

      if (statusEl) {
        statusEl.textContent = `Sorted by ${btn.textContent.trim()}, ${direction}, ${regularRows.length} rows`;
      }
    });
  }
}
