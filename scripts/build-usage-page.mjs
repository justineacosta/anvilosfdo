#!/usr/bin/env node
// Builds the shareable usage-guide web page from docs/anvilos/USAGE-GUIDE.md.
//   node scripts/build-usage-page.mjs [--out <dir>] [--force]     (default --out build/usage-page)
// The output is one self-contained index.html (fonts from Google Fonts only), ready to publish as the
// claude.ai artifact. Relative links are rewritten to GitHub so they work outside the repository.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const GH = 'https://github.com/justineacosta/anvilosfdo/blob/main/';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slug = (t) => t.toLowerCase().replace(/<[^>]+>/g, '').replace(/[^\p{L}\p{N}\s-]/gu, '').trim().replace(/\s/g, '-');
const FENCE = /^\s*```/;
const ITEM = /^(\s*)([-*]|\d+\.)\s+/;

function link(url) {
  if (/^(https?:|#)/.test(url)) return url;
  return GH + path.posix.normalize(path.posix.join('docs/anvilos', url)); // the guide lives in docs/anvilos/
}

function inline(text) {
  const codes = [];
  let s = text.replace(/`([^`]+)`/g, (_m, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
  s = esc(s);
  s = s.replace(/\\\|/g, '|');
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, t, u) => { const h = link(u); return `<a href="${esc(h)}"${/^https?:/.test(h) ? ' rel="noopener"' : ''}>${t}</a>`; });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[\s(])\*([^*\s][^*]*?)\*(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>');
  s = s.replace(/\u0000(\d+)\u0000/g, (_m, i) => `<code>${esc(codes[Number(i)].replace(/\\\|/g, '|'))}</code>`);
  return s;
}

function splitRow(line) {
  const cells = [];
  let cur = '', inCode = false;
  const body = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch === '`') inCode = !inCode;
    if (ch === '\\' && body[i + 1] === '|') { cur += '\\|'; i++; continue; }
    if (ch === '|' && !inCode) { cells.push(cur.trim()); cur = ''; continue; }
    cur += ch;
  }
  cells.push(cur.trim());
  return cells;
}

export function renderMarkdown(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  const toc = [];
  let i = 0;
  let skippedTitle = false;
  while (i < lines.length) {
    const line = lines[i];
    if (FENCE.test(line)) {
      const indent = /^\s*/.exec(line)[0].length;
      const lang = line.trim().slice(3).trim();
      const buf = [];
      i++;
      while (i < lines.length && !FENCE.test(lines[i])) {
        const l = lines[i++];
        buf.push(l.slice(Math.min(indent, /^\s*/.exec(l)[0].length))); // drop the fence's own indentation
      }
      i++;
      out.push(`<div class="code"><div class="codebar"><span>${esc(lang || 'text')}</span><button type="button" class="copy">Copy</button></div><pre><code>${esc(buf.join('\n'))}</code></pre></div>`);
      continue;
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) {
      const level = h[1].length;
      i++;
      if (level === 1 && !skippedTitle) { skippedTitle = true; continue; } // the template carries the title
      const id = slug(h[2]);
      if (level === 2) toc.push({ id, text: h[2].replace(/^\d+\.\s*/, '') });
      out.push(`<h${level} id="${id}">${inline(h[2])}</h${level}>`);
      continue;
    }
    if (/^\|/.test(line)) {
      const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++]);
      const head = splitRow(rows[0]);
      const bodyRows = rows.slice(2).map(splitRow);
      const wide = head.length > 3 || bodyRows.some(r => r.join('').length > 160);
      out.push(`<div class="scroll"><table${wide ? ' class="wide"' : ''}><thead><tr>${head.map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${bodyRows.map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    if (/^<!--.*-->\s*$/.test(line)) { i++; continue; } // generator markers stay out of the page
    if (/^---\s*$/.test(line)) { out.push('<hr>'); i++; continue; }
    if (/^>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      out.push(`<blockquote>${inline(buf.join(' '))}</blockquote>`);
      continue;
    }
    if (ITEM.test(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const items = [];
      while (i < lines.length && ITEM.test(lines[i])) {
        let item = lines[i++].replace(ITEM, '');
        // continuation lines join the item; an indented code fence ends the list so it renders as a code block
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !ITEM.test(lines[i]) && !FENCE.test(lines[i])) item += ' ' + lines[i++].trim();
        items.push(item);
        if (i < lines.length && FENCE.test(lines[i])) break;
      }
      out.push(`<${ordered ? 'ol' : 'ul'}>${items.map(t => `<li>${inline(t)}</li>`).join('')}</${ordered ? 'ol' : 'ul'}>`);
      continue;
    }
    if (!line.trim()) { i++; continue; }
    const buf = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|\s*```|\||>|<!--|---\s*$|(\s*)([-*]|\d+\.)\s+)/.test(lines[i])) buf.push(lines[i++].trim());
    out.push(`<p>${inline(buf.join(' '))}</p>`);
  }
  return { body: out.join('\n'), toc };
}

export function buildUsagePage({ root = ROOT } = {}) {
  const md = readFileSync(path.join(root, 'docs/anvilos/USAGE-GUIDE.md'), 'utf8');
  const template = readFileSync(path.join(HERE, 'usage-page', 'template.html'), 'utf8');
  const version = JSON.parse(readFileSync(path.join(root, '.claude-plugin/marketplace.json'), 'utf8')).metadata.version;
  const date = /\*\*was actually run\*\* on (\d{4}-\d{2}-\d{2})/.exec(md)?.[1];
  if (!date) throw new Error('USAGE-GUIDE.md: walkthrough date not found ("**was actually run** on YYYY-MM-DD")');
  const { body, toc } = renderMarkdown(md);
  const nav = toc.map(t => `<a href="#${t.id}">${esc(t.text)}</a>`).join('');
  const html = template
    .replace('{{VERSION}}', esc(version))
    .replace('{{WALKTHROUGH_DATE}}', date)
    .replace('<!--NAV-->', () => nav)
    .replace('<!--CONTENT-->', () => body);
  return { html, sections: toc.length, version, date };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--out');
  const outDir = path.resolve(at >= 0 && args[at + 1] ? args[at + 1] : path.join(ROOT, 'build', 'usage-page'));
  const file = path.join(outDir, 'index.html');
  if (existsSync(file) && !args.includes('--force')) {
    process.stderr.write(`${file} exists; pass --force to replace it\n`);
    process.exit(1);
  }
  const { html, sections, version, date } = buildUsagePage();
  mkdirSync(outDir, { recursive: true });
  writeFileSync(file, html);
  process.stdout.write(`Wrote ${file} (${(html.length / 1024).toFixed(0)} KB, ${sections} sections, version ${version}, walkthrough ${date})\n`);
}
