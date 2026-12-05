// Exports bureautiques générés dans le navigateur : classeur Excel (.xlsx) et organigramme PowerPoint (.pptx).
// Écriture d'une archive zip sans compression, suffisante pour ces fichiers.
import { cap } from './claude';
import { t, LANG } from './i18n';

const enc = new TextEncoder();
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b: Uint8Array) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

function zip(files: [string, string][]): Uint8Array {
  const parts: Uint8Array[] = []; const central: Uint8Array[] = []; let off = 0;
  for (const [name, text] of files) {
    const nb = enc.encode(name), data = enc.encode(text), crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint16(10, 0, true); h.setUint16(12, 0x21, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true);
    h.setUint16(26, nb.length, true); h.setUint16(28, 0, true);
    parts.push(new Uint8Array(h.buffer), nb, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
    c.setUint16(12, 0, true); c.setUint16(14, 0x21, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
    c.setUint16(28, nb.length, true); c.setUint32(42, off, true);
    central.push(new Uint8Array(c.buffer), nb);
    off += 30 + nb.length + data.length;
  }
  const size = central.reduce((a, b) => a + b.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, off, true);
  const all = [...parts, ...central, new Uint8Array(e.buffer)];
  const out = new Uint8Array(all.reduce((a, b) => a + b.length, 0)); let p = 0; for (const a of all) { out.set(a, p); p += a.length; }
  return out;
}

// Les textes sont traduits au moment de l'export quand l'interface est en anglais.
const x = (v: unknown) => (typeof v === 'string' ? t(v) : String(v ?? '')).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const HDR = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

export type Cell = string | number | null | undefined;
export type Sheet = { name: string; rows: Cell[][] };

const colName = (i: number) => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };

/** Classeur Excel : première ligne en gras, largeurs de colonnes ajustées, volet figé. */
export function xlsx(sheets: Sheet[]): Uint8Array {
  const files: [string, string][] = [];
  files.push(['[Content_Types].xml', HDR + `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`]);
  files.push(['_rels/.rels', HDR + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>']);
  files.push(['xl/workbook.xml', HDR + `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${x(t(s.name).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`]);
  files.push(['xl/_rels/workbook.xml.rels', HDR + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`]);
  files.push(['xl/styles.xml', HDR + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F5F5B"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>']);
  sheets.forEach((s, si) => {
    const w = (s.rows[0] ?? []).map((_, c) => Math.min(60, Math.max(8, ...s.rows.map(r => String(r[c] ?? '').length + 2))));
    const rows = s.rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => {
      const ref = colName(ci) + (ri + 1);
      if (v === null || v === undefined || v === '') return '';
      if (typeof v === 'number' && isFinite(v)) return `<c r="${ref}"${ri === 0 ? ' s="1"' : Number.isInteger(v) && Math.abs(v) >= 1000 ? ' s="2"' : ''}><v>${v}</v></c>`;
      return `<c r="${ref}" t="inlineStr"${ri === 0 ? ' s="1"' : ''}><is><t xml:space="preserve">${x(v)}</t></is></c>`;
    }).join('')}</row>`).join('');
    files.push([`xl/worksheets/sheet${si + 1}.xml`, HDR + `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${w.map((v, i) => `<col min="${i + 1}" max="${i + 1}" width="${v}" customWidth="1"/>`).join('')}</cols><sheetData>${rows}</sheetData>${s.rows.length > 1 ? `<autoFilter ref="A1:${colName(Math.max(0, (s.rows[0]?.length ?? 1) - 1))}${s.rows.length}"/>` : ''}</worksheet>`]);
  });
  return zip(files);
}

/** Propose le fichier au viewer (capacité de téléchargement de l'artifact, sinon lien local). */
export async function saveFile(filename: string, data: Uint8Array, mime: string) {
  const d = await cap('downloads');
  if (d) { try { await d.save({ filename, data }); return true; } catch { return false; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: mime })); a.download = filename; a.click();
  return true;
}
export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export const PPTX_MIME = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';

export const exportXlsx = (filename: string, sheets: Sheet[]) => saveFile(filename.endsWith('.xlsx') ? filename : filename + '.xlsx', xlsx(sheets), XLSX_MIME);

// ---------- PowerPoint ----------
export type OrgBox = { name: string; title: string; vacant?: boolean };
export type OrgSlide = { title: string; head: OrgBox; reports: OrgBox[] };

const EMU = 12700; // 1 point
const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const THEME = HDR + `<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Orla"><a:themeElements><a:clrScheme name="Orla"><a:dk1><a:srgbClr val="1B2B2A"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="1F5F5B"/></a:dk2><a:lt2><a:srgbClr val="F3F1EC"/></a:lt2><a:accent1><a:srgbClr val="1F7A73"/></a:accent1><a:accent2><a:srgbClr val="D9A441"/></a:accent2><a:accent3><a:srgbClr val="6C8EBF"/></a:accent3><a:accent4><a:srgbClr val="B5651D"/></a:accent4><a:accent5><a:srgbClr val="7A9E7E"/></a:accent5><a:accent6><a:srgbClr val="8C6BB1"/></a:accent6><a:hlink><a:srgbClr val="1F7A73"/></a:hlink><a:folHlink><a:srgbClr val="5B6B6A"/></a:folHlink></a:clrScheme><a:fontScheme name="Orla"><a:majorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme><a:fmtScheme name="Orla"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="6350"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="12700"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="19050"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;
const GRP = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';

function box(id: number, b: OrgBox, X: number, Y: number, W: number, H: number, head: boolean) {
  const fill = b.vacant ? 'FFFFFF' : head ? '1F5F5B' : 'EEF4F3';
  const col = head && !b.vacant ? 'FFFFFF' : '1B2B2A';
  const ln = b.vacant ? '<a:ln w="12700"><a:solidFill><a:srgbClr val="D9A441"/></a:solidFill><a:prstDash val="dash"/></a:ln>' : '<a:ln w="9525"><a:solidFill><a:srgbClr val="C9D6D4"/></a:solidFill></a:ln>';
  const run = (t: string, sz: number, bold: boolean, c: string) => `<a:p><a:pPr algn="ctr"/><a:r><a:rPr lang="${LANG === 'en' ? 'en-GB' : 'fr-FR'}" sz="${sz}" b="${bold ? 1 : 0}" dirty="0"><a:solidFill><a:srgbClr val="${c}"/></a:solidFill></a:rPr><a:t>${x(t)}</a:t></a:r></a:p>`;
  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Box ${id}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${X * EMU}" y="${Y * EMU}"/><a:ext cx="${W * EMU}" cy="${H * EMU}"/></a:xfrm><a:prstGeom prst="roundRect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="${fill}"/></a:solidFill>${ln}</p:spPr><p:txBody><a:bodyPr wrap="square" lIns="45720" rIns="45720" tIns="45720" bIns="45720" anchor="ctr"><a:normAutofit/></a:bodyPr><a:lstStyle/>${run(b.name, 1200, true, col)}${run(b.title, 1000, false, head && !b.vacant ? 'DCEBE9' : '5B6B6A')}</p:txBody></p:sp>`;
}
function line(id: number, x1: number, y1: number, x2: number, y2: number) {
  const fx = x2 < x1, fy = y2 < y1;
  return `<p:cxnSp><p:nvCxnSpPr><p:cNvPr id="${id}" name="Line ${id}"/><p:cNvCxnSpPr/><p:nvPr/></p:nvCxnSpPr><p:spPr><a:xfrm${fx ? ' flipH="1"' : ''}${fy ? ' flipV="1"' : ''}><a:off x="${Math.min(x1, x2) * EMU}" y="${Math.min(y1, y2) * EMU}"/><a:ext cx="${Math.abs(x2 - x1) * EMU}" cy="${Math.abs(y2 - y1) * EMU}"/></a:xfrm><a:prstGeom prst="line"><a:avLst/></a:prstGeom><a:ln w="12700"><a:solidFill><a:srgbClr val="9FB4B1"/></a:solidFill></a:ln></p:spPr></p:cxnSp>`;
}
function text(id: number, t: string, X: number, Y: number, W: number, H: number, sz: number, bold: boolean, c = '1B2B2A') {
  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Text ${id}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${X * EMU}" y="${Y * EMU}"/><a:ext cx="${W * EMU}" cy="${H * EMU}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="square"/><a:lstStyle/><a:p><a:r><a:rPr lang="${LANG === 'en' ? 'en-GB' : 'fr-FR'}" sz="${sz}" b="${bold ? 1 : 0}" dirty="0"><a:solidFill><a:srgbClr val="${c}"/></a:solidFill></a:rPr><a:t>${x(t)}</a:t></a:r></a:p></p:txBody></p:sp>`;
}

/** Organigramme PowerPoint : une diapositive par équipe (manager et rattachements directs), en 16:9. */
export function orgPptx(deck: string, sub: string, slides: OrgSlide[]): Uint8Array {
  const SW = 960, SH = 540; // points
  const body = (inner: string) => HDR + `<p:sld ${NS}><p:cSld><p:spTree>${GRP}${inner}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
  const out: string[] = [];
  out.push(body(text(2, deck, 60, 200, 840, 60, 3600, true, '1F5F5B') + text(3, sub, 60, 270, 840, 40, 1600, false, '5B6B6A')));
  for (const sl of slides) {
    let id = 2; const parts: string[] = [];
    parts.push(text(id++, sl.title, 36, 20, 888, 36, 2200, true, '1F5F5B'));
    const HW = 200, HH = 56; const hx = (SW - HW) / 2, hy = 80;
    parts.push(box(id++, sl.head, hx, hy, HW, HH, true));
    const n = sl.reports.length; const perRow = Math.min(6, Math.max(1, n)); const rows = Math.ceil(n / perRow);
    const W = Math.min(140, (SW - 72 - (perRow - 1) * 12) / perRow), H = 52, gap = 12;
    const busY = hy + HH + 24;
    if (n) parts.push(line(id++, SW / 2, hy + HH, SW / 2, busY));
    for (let r = 0; r < rows; r++) {
      const row = sl.reports.slice(r * perRow, (r + 1) * perRow); const tw = row.length * W + (row.length - 1) * gap; const x0 = (SW - tw) / 2;
      const y = busY + 20 + r * (H + 40);
      const by = y - 20;
      if (row.length > 1) parts.push(line(id++, x0 + W / 2, by, x0 + tw - W / 2, by));
      if (r > 0) parts.push(line(id++, SW / 2, busY, SW / 2, by));
      row.forEach((b, i) => { const bx = x0 + i * (W + gap); parts.push(line(id++, bx + W / 2, by, bx + W / 2, y)); parts.push(box(id++, b, bx, y, W, H, false)); });
    }
    parts.push(text(id++, 'Généré par Orla · Orféo · confidentiel', 36, SH - 34, 600, 22, 900, false, '8A9796'));
    out.push(body(parts.join('')));
  }
  const files: [string, string][] = [];
  files.push(['[Content_Types].xml', HDR + `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>${out.map((_, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`).join('')}</Types>`]);
  files.push(['_rels/.rels', HDR + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/></Relationships>']);
  files.push(['ppt/presentation.xml', HDR + `<p:presentation ${NS} saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${out.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 3}"/>`).join('')}</p:sldIdLst><p:sldSz cx="${SW * EMU}" cy="${SH * EMU}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`]);
  files.push(['ppt/_rels/presentation.xml.rels', HDR + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>${out.map((_, i) => `<Relationship Id="rId${i + 3}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`).join('')}</Relationships>`]);
  files.push(['ppt/slideMasters/slideMaster1.xml', HDR + `<p:sldMaster ${NS}><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>${GRP}</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`]);
  files.push(['ppt/slideMasters/_rels/slideMaster1.xml.rels', HDR + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/></Relationships>']);
  files.push(['ppt/slideLayouts/slideLayout1.xml', HDR + `<p:sldLayout ${NS} type="blank" preserve="1"><p:cSld name="Vide"><p:spTree>${GRP}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`]);
  files.push(['ppt/slideLayouts/_rels/slideLayout1.xml.rels', HDR + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/></Relationships>']);
  files.push(['ppt/theme/theme1.xml', THEME]);
  out.forEach((sl, i) => {
    files.push([`ppt/slides/slide${i + 1}.xml`, sl]);
    files.push([`ppt/slides/_rels/slide${i + 1}.xml.rels`, HDR + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/></Relationships>']);
  });
  return zip(files);
}
