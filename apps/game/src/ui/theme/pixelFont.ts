import { FONT_ACCENT_ROWS, FONT_CAP, FONT_CELL_H, FONT_SPACING, glyphFor } from '../../art/font';

/**
 * Fonte pixel "Energia Pixel" para a interface em DOM.
 *
 * Gera, em tempo de execução e sem nenhum arquivo externo, um TrueType com os mesmos glifos 5x7 do atlas
 * do mundo (art/font.ts). Cada pixel aceso vira um retângulo vetorial; assim o texto continua sendo texto
 * real (selecionável, lido por leitores de tela, com busca) e fica nítido em qualquer zoom.
 *
 * Métrica: 1 pixel de arte = 100 unidades (UPM 1000). Com `font-size` múltiplo de 10px o pixel de arte cai em
 * número inteiro de pixels de tela (20px = 2px por pixel de arte). Só maiúsculas existem; minúsculas
 * usam as mesmas formas.
 */

export const PIXEL_FONT_FAMILY = 'Energia Pixel';
export const PIXEL_FONT_STACK = `'${PIXEL_FONT_FAMILY}', ui-monospace, Consolas, 'Courier New', monospace`;

const UNIT = 100;
const UPM = 1000;
const ASCENT = (FONT_ACCENT_ROWS + FONT_CAP) * UNIT; // topo dos acentos
const DESCENT = -2 * UNIT;

interface GlyphOutline {
  /** contornos retangulares [x0, y0, x1, y1] em unidades da fonte */
  rects: [number, number, number, number][];
  advance: number;
  codes: number[];
}

/** Converte o glifo bitmap em retângulos: pixels contíguos na linha viram um bloco; blocos iguais empilham na vertical. */
function outlineOf(ch: string): { rects: GlyphOutline['rects']; advance: number } | null {
  const g = glyphFor(ch);
  if (!g) return null;
  type Run = { x0: number; x1: number; y0: number; y1: number };
  const done: Run[] = [];
  let open: Run[] = [];
  for (let j = 0; j < FONT_CELL_H; j++) {
    const runs: { x0: number; x1: number }[] = [];
    let i = 0;
    while (i < g.width) {
      if (!g.bits[j]![i]) { i++; continue; }
      let k = i;
      while (k < g.width && g.bits[j]![k]) k++;
      runs.push({ x0: i, x1: k });
      i = k;
    }
    const next: Run[] = [];
    for (const r of runs) {
      const match = open.find((o) => o.x0 === r.x0 && o.x1 === r.x1 && o.y1 === j);
      if (match) { match.y1 = j + 1; next.push(match); open = open.filter((o) => o !== match); } else next.push({ x0: r.x0, x1: r.x1, y0: j, y1: j + 1 });
    }
    done.push(...open);
    open = next;
  }
  done.push(...open);
  const baselineRow = FONT_ACCENT_ROWS + FONT_CAP; // linha imediatamente abaixo das maiúsculas
  const rects = done.map((r) => [r.x0 * UNIT, (baselineRow - r.y1) * UNIT, r.x1 * UNIT, (baselineRow - r.y0) * UNIT] as [number, number, number, number]);
  return { rects, advance: (g.width + FONT_SPACING) * UNIT };
}

// ── escrita binária ─────────────────────────────────────────────────────────
class Writer {
  private bytes: number[] = [];
  get length() { return this.bytes.length; }
  u8(v: number) { this.bytes.push(v & 255); return this; }
  u16(v: number) { this.bytes.push((v >> 8) & 255, v & 255); return this; }
  i16(v: number) { return this.u16(v < 0 ? v + 65536 : v); }
  u32(v: number) { this.bytes.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255); return this; }
  tag(s: string) { for (let i = 0; i < 4; i++) this.u8(s.charCodeAt(i)); return this; }
  raw(b: ArrayLike<number>) { for (let i = 0; i < b.length; i++) this.bytes.push(b[i]! & 255); return this; }
  pad4() { while (this.bytes.length % 4) this.bytes.push(0); return this; }
  toArray() { return Uint8Array.from(this.bytes); }
}

function checksum(data: Uint8Array): number {
  let sum = 0;
  const n = Math.ceil(data.length / 4) * 4;
  for (let i = 0; i < n; i += 4) {
    const w = ((data[i] ?? 0) << 24) | ((data[i + 1] ?? 0) << 16) | ((data[i + 2] ?? 0) << 8) | (data[i + 3] ?? 0);
    sum = (sum + (w >>> 0)) >>> 0;
  }
  return sum >>> 0;
}

/** Conjunto de pontos de código cobertos (ASCII, Latim-1 e Latim estendido-A, mais símbolos do atlas). */
function candidateCodes(): number[] {
  const codes: number[] = [];
  for (let c = 0x20; c <= 0x7e; c++) codes.push(c);
  for (let c = 0xa0; c <= 0x17f; c++) codes.push(c);
  for (const s of '—→←↑↓·') codes.push(s.codePointAt(0)!);
  return codes;
}

export function buildPixelFontTtf(): Uint8Array {
  // glifo 0 = .notdef (vazio); depois um glifo por forma distinta
  const glyphs: GlyphOutline[] = [{ rects: [], advance: 6 * UNIT, codes: [] }];
  const byKey = new Map<string, number>();
  for (const code of candidateCodes()) {
    const ch = String.fromCodePoint(code);
    const key = ch.toUpperCase();
    const known = byKey.get(key);
    if (known !== undefined) { glyphs[known]!.codes.push(code); continue; }
    const o = outlineOf(ch);
    if (!o) continue;
    byKey.set(key, glyphs.length);
    glyphs.push({ rects: o.rects, advance: o.advance, codes: [code] });
  }
  const numGlyphs = glyphs.length;

  // glyf + loca
  const glyf = new Writer();
  const loca: number[] = [];
  let maxPoints = 0, maxContours = 0;
  const bbox = { x0: 0, y0: 0, x1: 0, y1: 0 };
  const lsbs: number[] = [];
  let minLsb = 0, advMax = 0, xMax = 0;
  for (const g of glyphs) {
    loca.push(glyf.length);
    advMax = Math.max(advMax, g.advance);
    if (g.rects.length === 0) { lsbs.push(0); continue; }
    const xMin = Math.min(...g.rects.map((r) => r[0]));
    const yMin = Math.min(...g.rects.map((r) => r[1]));
    const xMx = Math.max(...g.rects.map((r) => r[2]));
    const yMx = Math.max(...g.rects.map((r) => r[3]));
    lsbs.push(xMin);
    minLsb = Math.min(minLsb, xMin);
    xMax = Math.max(xMax, xMx);
    bbox.x0 = Math.min(bbox.x0, xMin); bbox.y0 = Math.min(bbox.y0, yMin);
    bbox.x1 = Math.max(bbox.x1, xMx); bbox.y1 = Math.max(bbox.y1, yMx);
    const points: [number, number][] = [];
    const ends: number[] = [];
    for (const [x0, y0, x1, y1] of g.rects) {
      // sentido horário (contorno externo em TrueType)
      points.push([x0, y0], [x0, y1], [x1, y1], [x1, y0]);
      ends.push(points.length - 1);
    }
    maxPoints = Math.max(maxPoints, points.length);
    maxContours = Math.max(maxContours, ends.length);
    glyf.i16(ends.length).i16(xMin).i16(yMin).i16(xMx).i16(yMx);
    for (const e of ends) glyf.u16(e);
    glyf.u16(0); // sem instruções
    for (let i = 0; i < points.length; i++) glyf.u8(0x01); // pontos sobre a curva, deltas de 16 bits
    let prev = 0;
    for (const p of points) { glyf.i16(p[0] - prev); prev = p[0]; }
    prev = 0;
    for (const p of points) { glyf.i16(p[1] - prev); prev = p[1]; }
    glyf.pad4();
  }
  loca.push(glyf.length);
  const locaW = new Writer();
  for (const o of loca) locaW.u32(o);

  // hmtx
  const hmtx = new Writer();
  glyphs.forEach((g, i) => hmtx.u16(g.advance).i16(lsbs[i]!));

  // cmap (formato 4, um segmento por ponto de código)
  const pairs: [number, number][] = [];
  glyphs.forEach((g, gid) => { for (const c of g.codes) if (c <= 0xffff) pairs.push([c, gid]); });
  pairs.sort((a, b) => a[0] - b[0]);
  const segCount = pairs.length + 1;
  const cmap = new Writer();
  cmap.u16(0).u16(1); // versão, 1 subtabela
  cmap.u16(3).u16(1).u32(12); // plataforma Windows, codificação Unicode BMP, deslocamento
  const subLen = 16 + segCount * 8;
  cmap.u16(4).u16(subLen).u16(0).u16(segCount * 2);
  let sr = 1, es = 0;
  while (sr * 2 <= segCount) { sr *= 2; es++; }
  cmap.u16(sr * 2).u16(es).u16(segCount * 2 - sr * 2);
  for (const [c] of pairs) cmap.u16(c);
  cmap.u16(0xffff);
  cmap.u16(0); // reservedPad
  for (const [c] of pairs) cmap.u16(c);
  cmap.u16(0xffff);
  for (const [c, gid] of pairs) cmap.u16((gid - c + 65536) & 0xffff);
  cmap.u16(1);
  for (let i = 0; i < segCount; i++) cmap.u16(0);

  // head
  const head = new Writer();
  head.u32(0x00010000).u32(0x00010000).u32(0).u32(0x5f0f3cf5).u16(0x0001).u16(UPM);
  head.u32(0).u32(0xd0000000).u32(0).u32(0xd0000000); // datas fixas (reprodutível)
  head.i16(bbox.x0).i16(bbox.y0).i16(bbox.x1).i16(bbox.y1).u16(0).u16(8).i16(2).i16(1).i16(0);

  // hhea
  const hhea = new Writer();
  hhea.u32(0x00010000).i16(ASCENT).i16(DESCENT).i16(0).u16(advMax).i16(minLsb).i16(0).i16(xMax);
  hhea.i16(1).i16(0).i16(0).i16(0).i16(0).i16(0).i16(0).i16(0).u16(numGlyphs);

  // maxp 1.0
  const maxp = new Writer();
  maxp.u32(0x00010000).u16(numGlyphs).u16(maxPoints).u16(maxContours).u16(0).u16(0).u16(2).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0);

  // OS/2 v4
  const os2 = new Writer();
  os2.u16(4).i16(600).u16(400).u16(5).u16(0);
  os2.i16(650).i16(600).i16(0).i16(75).i16(650).i16(600).i16(0).i16(350).i16(50).i16(300).i16(0);
  for (let i = 0; i < 10; i++) os2.u8(i === 0 ? 2 : i === 3 ? 9 : 0); // panose (monoespaçada/bitmap)
  os2.u32(0x00000003).u32(0).u32(0).u32(0); // Latim básico + Latim-1
  os2.tag('ENRG').u16(0x0040).u16(0x20).u16(0xffff);
  os2.i16(ASCENT).i16(DESCENT).i16(0).u16(ASCENT).u16(-DESCENT).u32(1).u32(0);
  os2.i16(7 * UNIT).i16(7 * UNIT).u16(0).u16(0x20).u16(1);

  // name
  const strings: [number, string][] = [[1, PIXEL_FONT_FAMILY], [2, 'Regular'], [4, PIXEL_FONT_FAMILY], [6, PIXEL_FONT_FAMILY.replace(/\s+/g, '-')]];
  const nameBlob = new Writer();
  const records = new Writer();
  for (const [id, text] of strings) {
    records.u16(3).u16(1).u16(0x409).u16(id).u16(text.length * 2).u16(nameBlob.length);
    for (const ch of text) nameBlob.u16(ch.charCodeAt(0));
  }
  const name = new Writer();
  name.u16(0).u16(strings.length).u16(6 + strings.length * 12).raw(records.toArray()).raw(nameBlob.toArray());

  // post 3.0
  const post = new Writer();
  post.u32(0x00030000).u32(0).i16(-100).i16(50).u32(0).u32(0).u32(0).u32(0).u32(0);

  const tables: [string, Uint8Array][] = [
    ['OS/2', os2.toArray()], ['cmap', cmap.toArray()], ['glyf', glyf.toArray()], ['head', head.toArray()],
    ['hhea', hhea.toArray()], ['hmtx', hmtx.toArray()], ['loca', locaW.toArray()], ['maxp', maxp.toArray()],
    ['name', name.toArray()], ['post', post.toArray()],
  ];

  const numTables = tables.length;
  let sel = 1, log = 0;
  while (sel * 2 <= numTables) { sel *= 2; log++; }
  const out = new Writer();
  out.u32(0x00010000).u16(numTables).u16(sel * 16).u16(log).u16(numTables * 16 - sel * 16);
  let offset = 12 + numTables * 16;
  const placed: { tag: string; data: Uint8Array; offset: number }[] = [];
  for (const [tag, data] of tables) {
    placed.push({ tag, data, offset });
    offset += Math.ceil(data.length / 4) * 4;
  }
  for (const t of placed) out.tag(t.tag).u32(checksum(t.data)).u32(t.offset).u32(t.data.length);
  for (const t of placed) out.raw(t.data).pad4();
  const bytes = out.toArray();

  // checkSumAdjustment da tabela head
  const headEntry = placed.find((t) => t.tag === 'head')!;
  const total = checksum(bytes);
  const adj = (0xb1b0afba - total) >>> 0;
  const at = headEntry.offset + 8;
  bytes[at] = (adj >>> 24) & 255; bytes[at + 1] = (adj >>> 16) & 255; bytes[at + 2] = (adj >>> 8) & 255; bytes[at + 3] = adj & 255;
  return bytes;
}

let installed: Promise<boolean> | null = null;

/** Registra a fonte no documento. Resolve false se o navegador recusar (a pilha de fallback cobre). */
export function installPixelFont(): Promise<boolean> {
  if (installed) return installed;
  installed = (async () => {
    try {
      if (typeof FontFace === 'undefined' || typeof document === 'undefined') return false;
      const bytes = buildPixelFontTtf();
      const face = new FontFace(PIXEL_FONT_FAMILY, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, { display: 'swap' });
      await face.load();
      document.fonts.add(face);
      return true;
    } catch {
      return false;
    }
  })();
  return installed;
}
