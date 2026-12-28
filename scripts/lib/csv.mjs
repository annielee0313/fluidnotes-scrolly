// Small CSV reader: quoted fields, doubled quotes, CRLF. Returns one object per row,
// keyed by the header row.
export function parseCsv(text) {
  text = text.replace(/^\uFEFF/, ''); // Excel adds a byte-order mark
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') q = false;
      else field += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
    } else field += ch;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  if (!rows.length) return [];
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

// Streaming variant for large files: calls onRow(object) for each data row
// without keeping every row in memory. Columns not in `keep` (if given) are skipped.
export function eachCsvRow(text, onRow, keep = null) {
  text = text.replace(/^﻿/, '');
  let head = null, idx = null;
  let row = [], field = '', q = false, start = 0;
  const emit = () => {
    if (!head) { head = row; idx = head.map((h, i) => (!keep || keep.includes(h) ? i : -1)).filter((i) => i >= 0); }
    else if (row.some((c) => c !== '')) { const o = {}; for (const i of idx) o[head[i]] = row[i] ?? ''; onRow(o); }
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    if (q) {
      if (ch === 34) {
        if (text.charCodeAt(i + 1) === 34) { field += text.slice(start, i + 1); i++; start = i + 1; }
        else { field += text.slice(start, i); q = false; start = i + 1; }
      }
    } else if (ch === 34) { field += text.slice(start, i); q = true; start = i + 1; }
    else if (ch === 44) { row.push(field + text.slice(start, i)); field = ''; start = i + 1; }
    else if (ch === 10 || ch === 13) {
      row.push(field + text.slice(start, i)); field = '';
      if (ch === 13 && text.charCodeAt(i + 1) === 10) i++;
      start = i + 1;
      emit();
    }
  }
  if (start < text.length || field || row.length) { row.push(field + text.slice(start)); emit(); }
}
