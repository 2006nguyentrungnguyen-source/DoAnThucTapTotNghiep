import * as XLSX from 'xlsx';

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** columns: [{ key, label, format? }] */
export function toRows(data, columns) {
  return data.map((r) =>
    Object.fromEntries(columns.map((c) => [c.label, c.format ? c.format(r[c.key], r) : r[c.key]])),
  );
}

export function exportCSV(data, columns, filename = 'bao-cao.csv') {
  const rows = toRows(data, columns);
  const head = columns.map((c) => c.label);
  const esc = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [head.map(esc).join(','), ...rows.map((r) => head.map((h) => esc(r[h])).join(','))].join('\n');
  download(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }), filename);
}

/** sheets: [{ name, data, columns }] */
export function exportXLSX(sheets, filename = 'bao-cao.xlsx') {
  const wb = XLSX.utils.book_new();
  sheets.forEach(({ name, data, columns }) => {
    const ws = XLSX.utils.json_to_sheet(toRows(data, columns));
    ws['!cols'] = columns.map((c) => ({ wch: Math.max(12, c.label.length + 4) }));
    XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31));
  });
  XLSX.writeFile(wb, filename);
}
