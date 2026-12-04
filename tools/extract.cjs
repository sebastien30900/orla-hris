// Extrait les chaînes visibles (FR) du code source pour le dictionnaire de traduction.
const ts = require('typescript'); const fs = require('fs'); const path = require('path');
const files = [];
(function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) { if (!p.includes('i18n')) walk(p); } else if (/\.(ts|tsx)$/.test(f)) files.push(p); } })(path.join(__dirname, '../src'));
const out = new Map();
const SKIP_ATTR = new Set(['className', 'key', 'style', 'id', 'type', 'role', 'href', 'src', 'htmlFor', 'name', 'autoComplete', 'inputMode', 'd', 'fill', 'stroke', 'viewBox', 'transform', 'textAnchor', 'dominantBaseline']);
const looksText = s => /[A-Za-zÀ-ÿ]/.test(s) && !/^[a-z0-9_\-.:\/#]+$/.test(s) && !/^(var\(|hsl|rgb|#|\d)/.test(s) && !/^[a-z]+[A-Z]\w*$/.test(s);
function add(s, f) { s = s.replace(/\s+/g, ' ').trim(); if (!s || !looksText(s)) return; if (!out.has(s)) out.set(s, f); }
for (const f of files) {
  const src = ts.createSourceFile(f, fs.readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true, f.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const rel = path.relative(path.join(__dirname, '..'), f);
  (function visit(n) {
    if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) return;
    if (ts.isJsxAttribute(n) && SKIP_ATTR.has(n.name.getText())) return;
    if (ts.isPropertyAccessExpression(n)) { visit(n.expression); return; }
    if (ts.isElementAccessExpression(n)) { visit(n.expression); return; }
    if (ts.isLiteralTypeNode(n)) return;
    if (ts.isCallExpression(n) && /^(classList|querySelector|getElementById|document\.)/.test(n.expression.getText())) return;
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
      if (ts.isPropertyAssignment(n.parent) && n.parent.name === n) return;
      add(n.text, rel);
    } else if (ts.isJsxText(n)) add(n.text, rel);
    else if (ts.isTemplateExpression(n)) {
      let s = n.head.text; n.templateSpans.forEach((sp, i) => { s += '{' + i + '}' + sp.literal.text; });
      add(s, rel);
    }
    ts.forEachChild(n, visit);
  })(src);
}
const arr = [...out.entries()].map(([s, f]) => ({ s, f }));
fs.writeFileSync(process.argv[2] || '/dev/stdout', JSON.stringify(arr, null, 0));
console.error(arr.length, 'chaines', arr.reduce((a, x) => a + x.s.length, 0), 'caracteres');
