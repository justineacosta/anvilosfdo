// CSV submission check against a sample submission (challenge mode).

/** RFC 4180 parser: quoted fields, doubled quotes, CRLF/LF, BOM stripped, trailing newline ignored. */
export function parseCsv(text) {
  const src = text.charCodeAt(0) === 0xFEFF ? text.slice(1) : text;
  const rows = [];
  let row = [], field = '', quoted = false, i = 0, touched = false;
  while (i < src.length) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { field += '"'; i += 2; continue; }
      if (c === '"') { quoted = false; i++; continue; }
      field += c; i++; continue;
    }
    if (c === '"') { quoted = true; touched = true; i++; }
    else if (c === ',') { row.push(field); field = ''; touched = true; i++; }
    else if (c === '\r' || c === '\n') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      i++;
      row.push(field); rows.push(row); row = []; field = ''; touched = false;
    } else { field += c; touched = true; i++; }
  }
  if (touched || field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}

const isNumber = (v) => v.trim() !== '' && Number.isFinite(Number(v));

function decode(input, label, problems) {
  if (typeof input === 'string') return input;
  try { return new TextDecoder('utf-8', { fatal: true }).decode(input); }
  catch { problems.push(`${label} is not valid UTF-8 text`); return null; }
}

function sample(list, n = 5) {
  return `${list.slice(0, n).join(', ')}${list.length > n ? ', …' : ''}`;
}

/** Inputs are text (or Buffers, decoded strictly as UTF-8). Returns { ok, problems }. */
export function checkSubmission(input, sampleInput, { idColumn } = {}) {
  const problems = [];
  const text = decode(input, 'submission', problems);
  const sampleText = decode(sampleInput, 'sample submission', problems);
  if (text === null || sampleText === null) return { ok: false, problems };
  const sub = parseCsv(text), ref = parseCsv(sampleText);
  if (!ref.length) return { ok: false, problems: ['sample submission is empty'] };
  if (!sub.length) return { ok: false, problems: ['submission is empty'] };
  const [refHead, ...refRows] = ref, [subHead, ...subRows] = sub;

  const headerOk = refHead.length === subHead.length && refHead.every((h, i) => h === subHead[i]);
  if (!headerOk) problems.push(`header mismatch: expected [${refHead.join(', ')}], found [${subHead.join(', ')}]`);
  if (subRows.length !== refRows.length) problems.push(`row count: expected ${refRows.length}, found ${subRows.length}`);

  const col = idColumn ?? refHead[0];
  const refId = refHead.indexOf(col), subId = subHead.indexOf(col);
  if (refId < 0) problems.push(`id column '${col}' is not in the sample header`);
  else if (subId < 0) problems.push(`id column '${col}' is not in the submission header`);
  else {
    const have = new Set(subRows.map(r => r[subId] ?? ''));
    const want = new Set(refRows.map(r => r[refId] ?? ''));
    const missing = [...want].filter(v => !have.has(v)), extra = [...have].filter(v => !want.has(v));
    if (missing.length) problems.push(`missing ${missing.length} id(s): ${sample(missing)}`);
    if (extra.length) problems.push(`extra ${extra.length} id(s): ${sample(extra)}`);
    if (have.size !== subRows.length) problems.push(`duplicate ids: ${subRows.length - have.size} repeated value(s) in '${col}'`);
  }

  // One problem per type, with a count and the first few rows, so a large file can't flood the output or the state.
  const wrongCells = [];
  subRows.forEach((r, i) => { if (r.length !== subHead.length) wrongCells.push(`row ${i + 2}: expected ${subHead.length} cells, found ${r.length}`); });
  if (wrongCells.length) problems.push(`wrong number of cells in ${wrongCells.length} row${wrongCells.length === 1 ? '' : 's'}, e.g. ${wrongCells.slice(0, 3).join('; ')}`);

  const emptyRows = [], emptyCols = new Set();
  subRows.forEach((r, i) => {
    const empties = subHead.filter((_, c) => (r[c] ?? '').trim() === '');
    if (empties.length) { emptyRows.push(i + 2); for (const e of empties) emptyCols.add(e); }
  });
  if (emptyRows.length) {
    const cols = [...emptyCols];
    problems.push(`empty cells in ${emptyRows.length} row${emptyRows.length === 1 ? '' : 's'}, e.g. row${emptyRows.length === 1 ? '' : 's'} ${emptyRows.slice(0, 3).join(', ')} (column${cols.length === 1 ? '' : 's'}: ${sample(cols)})`);
  }

  if (headerOk) {
    refHead.forEach((name, c) => {
      const values = refRows.map(r => r[c] ?? '').filter(v => v.trim() !== '');
      if (!values.length || !values.every(isNumber)) return;
      const bad = [];
      subRows.forEach((r, i) => { const v = r[c] ?? ''; if (v.trim() !== '' && !isNumber(v)) bad.push(`row ${i + 2}: '${v}'`); });
      if (bad.length) problems.push(`column '${name}' must be numeric; ${bad.length} bad value(s), e.g. ${sample(bad, 3)}`);
    });
  }
  return { ok: problems.length === 0, problems: capProblems(problems) };
}

const MAX_PROBLEMS = 20, MAX_PROBLEM_CHARS = 300;

/** At most 20 problems of at most 300 characters each. */
function capProblems(problems) {
  const cut = problems.map(p => (p.length > MAX_PROBLEM_CHARS ? `${p.slice(0, MAX_PROBLEM_CHARS - 1)}…` : p));
  return cut.length > MAX_PROBLEMS ? [...cut.slice(0, MAX_PROBLEMS - 1), `… and ${cut.length - MAX_PROBLEMS + 1} more problem(s)`] : cut;
}
