import type { MaterialDrawingKind, StructureGuide, VoltageDiagramKind } from '@energia/knowledge';

const NS = 'http://www.w3.org/2000/svg';

type Attrs = Record<string, string | number | undefined>;

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: (SVGElement | string | null | undefined)[]
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== undefined) node.setAttribute(k, String(v));
  }
  for (const ch of children) {
    if (ch === null || ch === undefined) continue;
    node.append(typeof ch === 'string' ? document.createTextNode(ch) : ch);
  }
  return node;
}

function makeRoot(w: number, h: number, className: string, ariaLabel: string, crisp = false): SVGSVGElement {
  return svgEl('svg', {
    viewBox: `0 0 ${w} ${h}`,
    class: className,
    role: 'img',
    'aria-label': ariaLabel,
    ...(crisp ? { 'shape-rendering': 'crispEdges' } : {}),
  });
}

function txt(
  x: number,
  y: number,
  text: string,
  fill = '#e6f1fb',
  size = 10,
  anchor: 'start' | 'middle' | 'end' = 'start',
  weight = '700',
): SVGTextElement {
  return svgEl(
    'text',
    {
      x,
      y,
      fill,
      'font-size': size,
      'font-family': 'ui-monospace, Consolas, monospace',
      'font-weight': weight,
      'text-anchor': anchor,
    },
    text,
  );
}

function drawBlueprintFrame(svg: SVGSVGElement, w: number, h: number, code: string, subtitle: string, norm: string) {
  svg.append(svgEl('rect', { x: 0, y: 0, width: w, height: h, fill: '#0d2236', rx: 4 }));
  const grid = svgEl('g', { stroke: '#193b5c', 'stroke-width': 0.8 });
  for (let x = 24; x < w; x += 24) grid.append(svgEl('line', { x1: x, y1: 6, x2: x, y2: h - 6 }));
  for (let y = 24; y < h; y += 24) grid.append(svgEl('line', { x1: 6, y1: y, x2: w - 6, y2: y }));
  svg.append(
    grid,
    svgEl('rect', { x: 6, y: 6, width: w - 12, height: h - 12, fill: 'none', stroke: '#4d8bc2', 'stroke-width': 1.4 }),
    svgEl('rect', { x: w - 188, y: h - 54, width: 176, height: 42, fill: '#091827', stroke: '#4d8bc2', 'stroke-width': 1.1 }),
    txt(w - 180, h - 38, `PRANCHA TÉCNICA · ${code}`, '#f7cb4d', 10, 'start', '900'),
    txt(w - 180, h - 25, subtitle.slice(0, 28), '#cde5fa', 9),
    txt(w - 180, h - 14, norm.slice(0, 29), '#88b8e0', 8),
  );
}

function callout(svg: SVGSVGElement, tx: number, ty: number, bx: number, by: number, num: number) {
  svg.append(
    svgEl('line', { x1: tx, y1: ty, x2: bx, y2: by, stroke: '#f7cb4d', 'stroke-width': 1.2, 'stroke-dasharray': '3,2' }),
    svgEl('circle', { cx: tx, cy: ty, r: 2.5, fill: '#f7cb4d' }),
    svgEl('circle', { cx: bx, cy: by, r: 9.5, fill: '#f7cb4d', stroke: '#2b180a', 'stroke-width': 1.6 }),
    txt(bx, by + 3.5, String(num), '#2b180a', 10, 'middle', '900'),
  );
}

function drawPinInsulatorVector(parent: SVGElement, x: number, y: number, scale = 1, poly = false) {
  const c1 = poly ? '#6a8296' : '#d6e8f5';
  const c2 = poly ? '#4a6175' : '#8fb7d4';
  const pinH = 12 * scale;
  // Pino metálico
  parent.append(svgEl('rect', { x: x - 2 * scale, y: y - pinH, width: 4 * scale, height: pinH, fill: '#9aa8b4', stroke: '#10202e', 'stroke-width': 0.8 }));
  // Saias do isolador
  const baseY = y - pinH;
  parent.append(
    svgEl('ellipse', { cx: x, cy: baseY - 2 * scale, rx: 10 * scale, ry: 3.2 * scale, fill: c1, stroke: '#10202e', 'stroke-width': 0.9 }),
    svgEl('ellipse', { cx: x, cy: baseY - 7 * scale, rx: 8 * scale, ry: 2.8 * scale, fill: c2, stroke: '#10202e', 'stroke-width': 0.9 }),
    svgEl('ellipse', { cx: x, cy: baseY - 12 * scale, rx: 5.5 * scale, ry: 2.4 * scale, fill: c1, stroke: '#10202e', 'stroke-width': 0.9 }),
    // Cabo no topo
    svgEl('circle', { cx: x, cy: baseY - 15 * scale, r: 2.8 * scale, fill: '#f7cb4d', stroke: '#2b180a', 'stroke-width': 0.8 }),
  );
}

function drawAnchorChainVector(parent: SVGElement, x0: number, y0: number, dir: 1 | -1, len = 48, poly = false) {
  const x1 = x0 + dir * len;
  const c = poly ? '#5a788f' : '#c8dfef';
  // Olhal na cruzeta
  parent.append(
    svgEl('circle', { cx: x0 + dir * 4, cy: y0, r: 3.5, fill: 'none', stroke: '#d9e3ec', 'stroke-width': 1.8 }),
    svgEl('line', { x1: x0 + dir * 7, y1: y0, x2: x1 - dir * 10, y2: y0, stroke: '#8ea2b3', 'stroke-width': 2.2 }),
  );
  // Saias/discos
  for (let i = 0; i < 4; i++) {
    const sx = x0 + dir * (14 + i * 7);
    parent.append(svgEl('rect', { x: sx - 1.5, y: y0 - 7, width: 3, height: 14, rx: 1, fill: c, stroke: '#142638', 'stroke-width': 0.8 }));
  }
  // Alça + cabo saindo
  parent.append(
    svgEl('path', { d: `M ${x1 - dir * 10} ${y0} L ${x1} ${y0}`, stroke: '#f7cb4d', 'stroke-width': 2.8 }),
    svgEl('line', { x1, y1: y0, x2: x1 + dir * 44, y2: y0 + 2, stroke: '#f2b705', 'stroke-width': 2.2 }),
  );
}

function drawForceArrow(parent: SVGElement, x1: number, y1: number, x2: number, y2: number, label?: string) {
  parent.append(svgEl('line', { x1, y1, x2, y2, stroke: '#ff6b6b', 'stroke-width': 2 }));
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const a1 = ang + Math.PI * 0.82;
  const a2 = ang - Math.PI * 0.82;
  const h = 7;
  parent.append(
    svgEl('polygon', {
      points: `${x2},${y2} ${x2 + Math.cos(a1) * h},${y2 + Math.sin(a1) * h} ${x2 + Math.cos(a2) * h},${y2 + Math.sin(a2) * h}`,
      fill: '#ff6b6b',
    }),
  );
  if (label) {
    parent.append(txt((x1 + x2) / 2, y1 - 6, label, '#ff9f9f', 8.5, 'middle', '800'));
  }
}

/** Prancha técnica blueprint vetorial completa para cada uma das 24 estruturas MT/BT. */
export function renderStructureBlueprintSvg(guide: StructureGuide): SVGSVGElement {
  const W = 480;
  const H = 310;
  const svg = makeRoot(W, H, 'ew-codex-svg-blueprint', `Prancha técnica da estrutura ${guide.code}`);
  drawBlueprintFrame(svg, W, H, guide.code, guide.familyLabel, guide.normRef);

  const g = svgEl('g');
  svg.append(g);

  const code = guide.code;
  const typeNum = code.endsWith('1') ? 1 : code.endsWith('2') ? 2 : code.endsWith('3') ? 3 : code.endsWith('4') ? 4 : 0;

  // Posição X do poste conforme família (centrado para N/U/CE/SI/ET, esquerda para B, leve esquerda para M)
  const poleX =
    guide.family === 'B'
      ? 112
      : guide.family === 'M'
        ? 162
        : code === 'ESTAI'
          ? 295
          : 235;
  const poleTop = guide.family === 'U' ? 68 : 44;
  const poleBot = 286;

  // Solo na base
  g.append(
    svgEl('line', { x1: 28, y1: poleBot, x2: 280, y2: poleBot, stroke: '#5d9bd1', 'stroke-width': 1.2, 'stroke-dasharray': '5,3' }),
  );

  // Fuste do poste Duplo T
  g.append(
    svgEl('rect', { x: poleX - 8, y: poleTop, width: 16, height: poleBot - poleTop, fill: '#97a7b5', stroke: '#d6e8fa', 'stroke-width': 1.2 }),
    svgEl('rect', { x: poleX - 2.5, y: poleTop + 10, width: 5, height: poleBot - poleTop - 22, fill: '#718292' }),
  );

  const cNum = (matId: MaterialDrawingKind) =>
    guide.materials.find((m) => m.materialId === matId)?.calloutNum;

  const maybeCallout = (matId: MaterialDrawingKind, tx: number, ty: number, bx: number, by: number) => {
    const n = cNum(matId);
    if (n !== undefined) callout(svg, tx, ty, bx, by, n);
  };

  // ==================== FAMÍLIAS N, B e M (CRUZETA) ====================
  if (guide.family === 'N' || guide.family === 'B' || guide.family === 'M') {
    const crossY = 92;
    const crossW = 204;
    const crossX =
      guide.family === 'N'
        ? poleX - crossW / 2
        : guide.family === 'B'
          ? poleX - 24
          : poleX - 58;

    const isDouble = typeNum >= 2;
    const phasesX = [crossX + 18, crossX + crossW * 0.5, crossX + crossW - 18];

    // Indicação de fachada para Beco / Meio-Beco
    if (guide.family === 'B' || guide.family === 'M') {
      g.append(
        svgEl('rect', { x: 24, y: 80, width: 42, height: 196, fill: '#142f48', stroke: '#4d8bc2', 'stroke-dasharray': '4,3' }),
        txt(45, 73, 'FACHADA', '#88b8e0', 8.5, 'middle'),
        svgEl('line', { x1: 68, y1: 112, x2: phasesX[0]! - 8, y2: 112, stroke: '#5bd695', 'stroke-width': 1, 'stroke-dasharray': '2,2' }),
        txt((68 + phasesX[0]! - 8) / 2, 107, 'AFAST.', '#5bd695', 7.5, 'middle'),
      );
    }

    // Mãos-francesas
    if (guide.family === 'B') {
      g.append(svgEl('line', { x1: poleX, y1: crossY + 46, x2: crossX + crossW - 44, y2: crossY + 8, stroke: '#d6e3ef', 'stroke-width': 3.5 }));
      maybeCallout('mao-francesa', poleX + 54, crossY + 28, poleX + 82, crossY + 52);
    } else {
      const leftAnchor = Math.max(crossX + 20, poleX - 66);
      const rightAnchor = Math.min(crossX + crossW - 20, poleX + 66);
      g.append(
        svgEl('line', { x1: poleX - 4, y1: crossY + 42, x2: leftAnchor, y2: crossY + 8, stroke: '#d6e3ef', 'stroke-width': 3 }),
        svgEl('line', { x1: poleX + 4, y1: crossY + 42, x2: rightAnchor, y2: crossY + 8, stroke: '#d6e3ef', 'stroke-width': 3 }),
      );
      maybeCallout('mao-francesa', poleX + 34, crossY + 26, poleX + 62, crossY + 56);
    }

    // Cruzeta(s)
    if (isDouble) {
      g.append(svgEl('rect', { x: crossX, y: crossY - 7, width: crossW, height: 8, fill: '#b88b5a', stroke: '#fff0d4', 'stroke-width': 0.9 }));
    }
    g.append(svgEl('rect', { x: crossX, y: crossY, width: crossW, height: 10, fill: '#d1a36e', stroke: '#fff0d4', 'stroke-width': 1.1 }));
    // Cinta/Sela central
    g.append(svgEl('rect', { x: poleX - 11, y: crossY - 2, width: 22, height: 14, fill: '#6c8599', stroke: '#e8f1f8', 'stroke-width': 1 }));

    if (typeNum === 1 || typeNum === 2) {
      for (const px of phasesX) {
        drawPinInsulatorVector(g, px, crossY, 1);
        if (typeNum === 2) {
          drawPinInsulatorVector(g, px + 8, crossY - 7, 0.85);
        }
      }
      // Condutores horizontais ligando as fases (ilustrativo)
      g.append(txt(crossX + crossW / 2, 34, typeNum === 1 ? '3 ISOLADORES DE PINO · PASSAGEM' : 'DUPLA CRUZETA · 6 PINOS · ÂNGULO LEVE', '#8ed1fc', 9.5, 'middle'));
      maybeCallout('isolador-pino', phasesX[0]!, crossY - 22, phasesX[0]! - 26, crossY - 38);
      maybeCallout('pino-topo', phasesX[1]!, crossY - 6, phasesX[1]! - 26, crossY - 38);
      maybeCallout('alca-preformada', phasesX[2]!, crossY - 27, phasesX[2]! + 26, crossY - 40);
    } else if (typeNum === 3) {
      for (const px of phasesX) {
        drawAnchorChainVector(g, px, crossY + 5, 1, 52);
      }
      drawForceArrow(g, phasesX[2]! + 72, crossY - 18, phasesX[2]! + 114, crossY - 18, 'TRAÇÃO UNILATERAL');
      g.append(txt(crossX + crossW / 2, 34, 'DUPLA CRUZETA · 3 CADEIAS · FIM DE LINHA', '#ffca6b', 9.5, 'middle'));
      maybeCallout('isolador-disco', phasesX[0]! + 26, crossY + 5, phasesX[0]! + 22, crossY - 26);
      maybeCallout('alca-preformada', phasesX[2]! + 52, crossY + 5, phasesX[2]! + 66, crossY + 32);
    } else if (typeNum === 4) {
      for (const px of phasesX) {
        drawAnchorChainVector(g, px, crossY + 4, 1, 40);
        drawAnchorChainVector(g, px, crossY + 4, -1, 40);
        // Jumper inferior em arco
        g.append(
          svgEl('path', {
            d: `M ${px - 44} ${crossY + 5} Q ${px} ${crossY + 42} ${px + 44} ${crossY + 5}`,
            fill: 'none',
            stroke: '#f2b705',
            'stroke-width': 2.2,
          }),
          svgEl('rect', { x: px - 5, y: crossY + 21, width: 10, height: 6, fill: '#f7cb4d', stroke: '#2b180a', 'stroke-width': 0.8 }),
        );
      }
      g.append(txt(crossX + crossW / 2, 34, 'ANCORAGEM DUPLA · 6 CADEIAS + 3 JUMPERS', '#8ed1fc', 9.5, 'middle'));
      maybeCallout('isolador-disco', phasesX[2]! + 24, crossY + 4, phasesX[2]! + 36, crossY - 26);
      maybeCallout('conector-cunha', phasesX[1]!, crossY + 24, phasesX[1]! + 24, crossY + 56);
    }

    maybeCallout('cruzeta', crossX + 12, crossY + 5, crossX + 6, crossY + 48);
    maybeCallout('ferragem-fixacao', poleX, crossY + 5, poleX - 24, crossY + 48);
    maybeCallout('poste-dt', poleX, 210, poleX - 38, 210);
  }

  // ==================== FAMÍLIA U (MONOFÁSICA NO TOPO, SEM CRUZETA) ====================
  else if (guide.family === 'U') {
    g.append(txt(354, 28, 'MONOFÁSICA NO TOPO · SEM CRUZETA', '#8ed1fc', 9, 'middle'));
    if (typeNum === 1 || typeNum === 2) {
      // Pino de topo aparafusado direto no poste
      g.append(
        svgEl('rect', { x: poleX - 4, y: poleTop - 16, width: 8, height: 24, fill: '#cfdbe6', stroke: '#10202e' }),
        svgEl('circle', { cx: poleX, cy: poleTop + 4, r: 2, fill: '#2b180a' }),
      );
      drawPinInsulatorVector(g, poleX, poleTop - 14, 1.15);
      if (typeNum === 2) {
        drawPinInsulatorVector(g, poleX + 20, poleTop - 10, 0.95);
        g.append(svgEl('line', { x1: poleX, y1: poleTop - 12, x2: poleX + 20, y2: poleTop - 10, stroke: '#cfdbe6', 'stroke-width': 3 }));
      }
      // Cabo único em topo
      g.append(svgEl('line', { x1: 60, y1: poleTop - 30, x2: 420, y2: poleTop - 26, stroke: '#f2b705', 'stroke-width': 2.6 }));
      maybeCallout('isolador-pino', poleX, poleTop - 22, poleX - 48, poleTop - 10);
      maybeCallout('pino-topo', poleX + 2, poleTop - 4, poleX + 54, poleTop + 16);
      maybeCallout('cabo-nu', 345, poleTop - 27, 345, poleTop + 12);
    } else if (typeNum === 3) {
      g.append(svgEl('rect', { x: poleX - 11, y: poleTop + 8, width: 22, height: 10, fill: '#6c8599', stroke: '#e8f1f8' }));
      drawAnchorChainVector(g, poleX + 10, poleTop + 13, 1, 64);
      drawForceArrow(g, poleX + 120, poleTop - 8, poleX + 168, poleTop - 8, 'TRAÇÃO UNILATERAL');
      // Estai oposto ilustrativo tracejado
      g.append(
        svgEl('line', { x1: poleX - 10, y1: poleTop + 18, x2: 96, y2: poleBot, stroke: '#7dd3a8', 'stroke-width': 1.8, 'stroke-dasharray': '5,3' }),
        txt(130, 178, 'ESTAI (SE PREVISTO)', '#7dd3a8', 8, 'middle'),
      );
      maybeCallout('ferragem-fixacao', poleX, poleTop + 13, poleX - 40, poleTop + 12);
      maybeCallout('isolador-disco', poleX + 38, poleTop + 13, poleX + 38, poleTop - 14);
      maybeCallout('alca-preformada', poleX + 68, poleTop + 13, poleX + 94, poleTop + 42);
      maybeCallout('conjunto-estai', 132, 200, 96, 224);
    } else {
      // U4: dupla ancoragem no topo + 1 jumper
      g.append(svgEl('rect', { x: poleX - 11, y: poleTop + 8, width: 22, height: 10, fill: '#6c8599', stroke: '#e8f1f8' }));
      drawAnchorChainVector(g, poleX + 10, poleTop + 13, 1, 56);
      drawAnchorChainVector(g, poleX - 10, poleTop + 13, -1, 56);
      g.append(
        svgEl('path', { d: `M ${poleX - 70} ${poleTop + 14} Q ${poleX} ${poleTop + 56} ${poleX + 70} ${poleTop + 14}`, fill: 'none', stroke: '#f2b705', 'stroke-width': 2.6 }),
        svgEl('rect', { x: poleX - 6, y: poleTop + 31, width: 12, height: 7, fill: '#f7cb4d', stroke: '#2b180a' }),
      );
      maybeCallout('isolador-disco', poleX + 40, poleTop + 13, poleX + 54, poleTop - 14);
      maybeCallout('conector-cunha', poleX, poleTop + 35, poleX + 36, poleTop + 62);
    }

    // Faixa tracejada opcional de neutro/MRT
    g.append(
      svgEl('line', { x1: 68, y1: 146, x2: 410, y2: 146, stroke: '#5d9bd1', 'stroke-width': 1.2, 'stroke-dasharray': '4,3' }),
      txt(340, 140, 'NEUTRO (QUANDO APLICÁVEL)', '#73a9d6', 8, 'middle'),
    );
    maybeCallout('poste-dt', poleX, 220, poleX - 42, 220);
  }

  // ==================== FAMÍLIA CE (REDE COMPACTA PROTEGIDA) ====================
  else if (guide.family === 'CE') {
    g.append(txt(poleX, 26, 'REDE AÉREA COMPACTA PROTEGIDA (XLPE)', '#8ed1fc', 9.5, 'middle'));
    if (typeNum === 1 || typeNum === 2) {
      // Braço tipo C
      g.append(
        svgEl('path', { d: `M ${poleX + 8} 60 L ${poleX + 72} 60 L ${poleX + 72} 70 L ${poleX + 26} 70 L ${poleX + 26} 118 L ${poleX + 70} 118`, fill: 'none', stroke: '#d6e3ef', 'stroke-width': 5 }),
        svgEl('rect', { x: poleX - 10, y: 58, width: 20, height: 10, fill: '#6c8599', stroke: '#e8f1f8' }),
        // Cabo mensageiro no topo do braço C
        svgEl('line', { x1: 60, y1: 56, x2: 430, y2: 56, stroke: '#b8d0e3', 'stroke-width': 2.2 }),
        txt(360, 49, 'CABO MENSAGEIRO (AÇO)', '#b8d0e3', 8, 'middle'),
      );
      if (typeNum === 1) {
        // Espaçador losangular pendurado com 3 fases cobertas
        const ex = poleX + 72;
        g.append(
          svgEl('polygon', { points: `${ex},62 ${ex + 24},96 ${ex},130 ${ex - 24},96`, fill: 'rgba(130,175,210,0.22)', stroke: '#9cd2fc', 'stroke-width': 3 }),
          svgEl('circle', { cx: ex, cy: 76, r: 4.5, fill: '#19222b', stroke: '#f7cb4d', 'stroke-width': 1.5 }),
          svgEl('circle', { cx: ex - 15, cy: 108, r: 4.5, fill: '#19222b', stroke: '#f7cb4d', 'stroke-width': 1.5 }),
          svgEl('circle', { cx: ex + 15, cy: 108, r: 4.5, fill: '#19222b', stroke: '#f7cb4d', 'stroke-width': 1.5 }),
        );
        maybeCallout('espacador-losangular', ex + 20, 96, ex + 52, 92);
        maybeCallout('cabo-coberto', ex + 15, 108, ex + 52, 128);
      } else {
        // CE2: isoladores pilar poliméricos escalonados
        drawPinInsulatorVector(g, poleX + 72, 72, 1, true);
        drawPinInsulatorVector(g, poleX + 48, 108, 1, true);
        drawPinInsulatorVector(g, poleX + 88, 118, 1, true);
        maybeCallout('isolador-pilar', poleX + 88, 98, poleX + 124, 96);
        maybeCallout('cabo-coberto', poleX + 88, 92, poleX + 124, 130);
      }
      maybeCallout('braco-c', poleX + 42, 62, poleX + 46, 36);
      maybeCallout('ferragem-fixacao', poleX, 63, poleX - 42, 63);
    } else {
      // CE3 ou CE4: suporte compacto + mensageiro ancorado + cadeias poliméricas
      g.append(
        svgEl('rect', { x: poleX - 80, y: 84, width: 160, height: 10, fill: '#b8c5d1', stroke: '#fff', 'stroke-width': 1 }),
        svgEl('line', { x1: poleX, y1: 56, x2: typeNum === 4 ? 70 : poleX, y2: 56, stroke: '#b8d0e3', 'stroke-width': 2.2 }),
        svgEl('line', { x1: poleX, y1: 56, x2: 430, y2: 56, stroke: '#b8d0e3', 'stroke-width': 2.2 }),
      );
      for (const px of [poleX - 62, poleX, poleX + 62]) {
        drawAnchorChainVector(g, px, 89, 1, 44, true);
        if (typeNum === 4) {
          drawAnchorChainVector(g, px, 89, -1, 44, true);
          g.append(svgEl('path', { d: `M ${px - 44} 89 Q ${px} 122 ${px + 44} 89`, fill: 'none', stroke: '#6c879d', 'stroke-width': 3 }));
        }
      }
      maybeCallout('cruzeta', poleX - 40, 89, poleX - 78, 122);
      maybeCallout('isolador-disco', poleX + 86, 89, poleX + 108, 60);
      maybeCallout('alca-preformada', poleX + 104, 89, poleX + 128, 118);
      if (typeNum === 4) maybeCallout('conector-cunha', poleX, 108, poleX + 36, 136);
    }
    maybeCallout('poste-dt', poleX, 210, poleX - 44, 210);
  }

  // ==================== FAMÍLIA BT (SI1 / SI3) ====================
  else if (guide.family === 'BT') {
    g.append(
      // MT tracejada no topo apenas como referência de afastamento
      svgEl('rect', { x: poleX - 72, y: 62, width: 144, height: 6, fill: 'none', stroke: '#4d8bc2', 'stroke-dasharray': '3,3' }),
      txt(poleX, 54, 'FAIXA SUPERIOR MT (REFERÊNCIA)', '#6fa7d8', 8, 'middle'),
      svgEl('line', { x1: poleX + 26, y1: 68, x2: poleX + 26, y2: 146, stroke: '#5bd695', 'stroke-dasharray': '2,2' }),
      txt(poleX + 74, 112, 'AFASTAMENTO NORMATIVO', '#5bd695', 8, 'middle'),
      // Cinta BT
      svgEl('rect', { x: poleX - 11, y: 144, width: 22, height: 10, fill: '#7f98ab', stroke: '#e8f1f8' }),
    );
    if (code === 'SI1') {
      g.append(
        svgEl('polygon', { points: `${poleX + 11},149 ${poleX + 28},144 ${poleX + 28},158`, fill: '#cfdbe6' }),
        // Cabo multiplexado contínuo
        svgEl('line', { x1: 60, y1: 152, x2: 430, y2: 152, stroke: '#222b33', 'stroke-width': 6 }),
        svgEl('path', { d: 'M 60 152 Q 85 147 110 152 T 160 152 T 210 152 T 260 152 T 310 152 T 360 152 T 410 152', fill: 'none', stroke: '#f7cb4d', 'stroke-width': 2 }),
        txt(345, 138, 'MULTIPLEXADO BT (PINÇA NO NEUTRO)', '#f7cb4d', 8.5, 'middle'),
      );
      maybeCallout('ferragem-fixacao', poleX, 149, poleX - 44, 148);
      maybeCallout('cabo-multiplexado', 310, 152, 310, 184);
    } else {
      g.append(
        // Ancoragem terminal BT
        svgEl('circle', { cx: poleX + 14, cy: 149, r: 4, fill: 'none', stroke: '#e8f1f8', 'stroke-width': 2 }),
        svgEl('line', { x1: poleX + 18, y1: 149, x2: 425, y2: 151, stroke: '#f7cb4d', 'stroke-width': 3.5 }),
        svgEl('path', { d: `M ${poleX + 40} 150 Q ${poleX + 65} 162 ${poleX + 95} 150 T 155 150 T 215 150`, fill: 'none', stroke: '#34495e', 'stroke-width': 4 }),
        // Descida de aterramento do neutro
        svgEl('line', { x1: poleX + 10, y1: 154, x2: poleX + 10, y2: poleBot, stroke: '#7dd3a8', 'stroke-width': 2 }),
      );
      maybeCallout('ferragem-fixacao', poleX, 149, poleX - 44, 146);
      maybeCallout('alca-preformada', poleX + 34, 149, poleX + 42, 122);
      maybeCallout('cabo-multiplexado', 345, 150, 345, 182);
      maybeCallout('aterramento-haste', poleX + 10, 232, poleX + 54, 232);
    }
    maybeCallout('poste-dt', poleX, 224, poleX - 44, 224);
  }

  // ==================== ET (ESTAÇÃO TRANSFORMADORA) ====================
  else if (code === 'ET') {
    g.append(
      // Cruzeta superior (MT) + cruzeta inferior (Chaves / Para-raios)
      svgEl('rect', { x: poleX - 86, y: 56, width: 172, height: 8, fill: '#d1a36e', stroke: '#fff0d4' }),
      svgEl('rect', { x: poleX - 78, y: 94, width: 156, height: 8, fill: '#d1a36e', stroke: '#fff0d4' }),
    );
    drawPinInsulatorVector(g, poleX - 66, 56, 0.8);
    drawPinInsulatorVector(g, poleX, 56, 0.8);
    drawPinInsulatorVector(g, poleX + 66, 56, 0.8);

    // 3 Chaves fusíveis inclinadas + 3 para-raios
    for (const dx of [-54, -22, 54]) {
      g.append(
        svgEl('line', { x1: poleX + dx, y1: 102, x2: poleX + dx + 8, y2: 128, stroke: '#eef5fb', 'stroke-width': 4 }),
        svgEl('circle', { cx: poleX + dx + 8, cy: 129, r: 2.5, fill: '#d9821f' }),
      );
    }
    // Para-raios ao lado do trafo/cruzeta
    for (const dx of [-70, 68]) {
      g.append(svgEl('rect', { x: poleX + dx - 3, y: 102, width: 6, height: 22, rx: 1, fill: '#6b8e73', stroke: '#d6e8fa', 'stroke-width': 0.8 }));
    }

    // Tanque do Transformador no poste
    g.append(
      svgEl('rect', { x: poleX + 14, y: 146, width: 58, height: 74, rx: 3, fill: '#8899a8', stroke: '#eef5fb', 'stroke-width': 1.4 }),
      svgEl('rect', { x: poleX + 12, y: 144, width: 62, height: 8, fill: '#aebcc9', stroke: '#eef5fb' }),
      // Buchas AT no topo do tanque
      svgEl('rect', { x: poleX + 24, y: 129, width: 5, height: 15, fill: '#b8764f' }),
      svgEl('rect', { x: poleX + 41, y: 129, width: 5, height: 15, fill: '#b8764f' }),
      svgEl('rect', { x: poleX + 57, y: 129, width: 5, height: 15, fill: '#b8764f' }),
      // Placa amarela + conexões
      svgEl('rect', { x: poleX + 34, y: 174, width: 18, height: 9, fill: '#f7cb4d', stroke: '#2b180a' }),
      svgEl('line', { x1: poleX + 43, y1: 128, x2: poleX + 54, y2: 128, stroke: '#f2b705', 'stroke-width': 1.5 }),
      // Descida de aterramento contínua
      svgEl('line', { x1: poleX - 10, y1: 124, x2: poleX - 10, y2: poleBot, stroke: '#5bd695', 'stroke-width': 2.2 }),
      svgEl('line', { x1: poleX - 18, y1: poleBot + 6, x2: poleX - 2, y2: poleBot + 6, stroke: '#5bd695', 'stroke-width': 1.8 }),
      svgEl('line', { x1: poleX - 15, y1: poleBot + 10, x2: poleX - 5, y2: poleBot + 10, stroke: '#5bd695', 'stroke-width': 1.5 }),
    );
    maybeCallout('poste-dt', poleX, 240, poleX - 54, 240);
    maybeCallout('cruzeta', poleX - 72, 59, poleX - 116, 56);
    maybeCallout('chave-fusivel', poleX - 50, 114, poleX - 116, 112);
    maybeCallout('para-raios', poleX - 70, 118, poleX - 116, 146);
    maybeCallout('trafo-distribuicao', poleX + 44, 182, poleX + 106, 178);
    maybeCallout('aterramento-haste', poleX - 10, 206, poleX - 54, 206);
  }

  // ==================== ESTAI ====================
  else {
    // Rede puxando à direita
    g.append(
      svgEl('rect', { x: poleX - 10, y: 66, width: 20, height: 10, fill: '#7f98ab', stroke: '#e8f1f8' }),
      svgEl('line', { x1: poleX + 10, y1: 70, x2: 430, y2: 70, stroke: '#f2b705', 'stroke-width': 2.4 }),
    );
    drawForceArrow(g, poleX + 50, 52, poleX + 120, 52, 'TRAÇÃO DA REDE →');

    // Cabo de estai inclinado para a esquerda + Isolador Castanha + Protetor Amarelo + Âncora
    const ax = 124;
    const ay = poleBot;
    g.append(
      svgEl('line', { x1: poleX - 10, y1: 72, x2: ax, y2: ay, stroke: '#d6e3ef', 'stroke-width': 2.5 }),
      // Isolador castanha no meio do estai
      svgEl('ellipse', { cx: 208, cy: 178, rx: 10, ry: 6, transform: 'rotate(-50 208 178)', fill: '#d87f47', stroke: '#2b180a', 'stroke-width': 1.2 }),
      // Protetor plástico amarelo perto do chão
      svgEl('line', { x1: 158, y1: 244, x2: 126, y2: 284, stroke: '#f7cb4d', 'stroke-width': 7, 'stroke-linecap': 'round' }),
      // Haste e placa âncora enterrada
      svgEl('line', { x1: ax, y1: ay, x2: ax - 14, y2: ay + 16, stroke: '#88a1b5', 'stroke-width': 2.6 }),
      svgEl('rect', { x: ax - 28, y: ay + 12, width: 28, height: 6, transform: 'rotate(-40 96 298)', fill: '#5b7285', stroke: '#d6e3ef' }),
    );
    drawForceArrow(g, 208, 178, 165, 232, 'REAÇÃO À TRAÇÃO');
    maybeCallout('poste-dt', poleX, 170, poleX + 46, 170);
    maybeCallout('ferragem-fixacao', poleX, 71, poleX + 46, 98);
    maybeCallout('conjunto-estai', 208, 178, 162, 130);
    maybeCallout('aterramento-haste', ax, ay, ax - 36, ay - 26);
  }

  return svg;
}

/** Modelo realista exato em campo de cada estrutura (NBR 15688 / Equatorial). */
export function renderGameStructurePreviewSvg(guide: StructureGuide): SVGSVGElement {
  const W = 240;
  const H = 240;
  const svg = makeRoot(W, H, 'ew-codex-svg-game', `Modelo exato em campo da estrutura ${guide.code}`);
  const defs = svgEl('defs');
  const skyGrad = svgEl('linearGradient', { id: `ewSky_${guide.code}`, x1: '0%', y1: '0%', x2: '0%', y2: '100%' },
    svgEl('stop', { offset: '0%', 'stop-color': '#183f62' }),
    svgEl('stop', { offset: '65%', 'stop-color': '#3b79a8' }),
    svgEl('stop', { offset: '100%', 'stop-color': '#88b9dc' }),
  );
  const concreteGrad = svgEl('linearGradient', { id: `ewConc_${guide.code}`, x1: '0%', y1: '0%', x2: '100%', y2: '0%' },
    svgEl('stop', { offset: '0%', 'stop-color': '#cfd8e0' }),
    svgEl('stop', { offset: '45%', 'stop-color': '#9aa7b3' }),
    svgEl('stop', { offset: '100%', 'stop-color': '#6e7c89' }),
  );
  defs.append(skyGrad, concreteGrad);
  svg.append(defs);

  // Fundo: céu graduado, nuvens sutis, calçada, meio-fio e gramado
  svg.append(
    svgEl('rect', { x: 0, y: 0, width: W, height: 170, fill: `url(#ewSky_${guide.code})` }),
    svgEl('ellipse', { cx: 54, cy: 36, rx: 28, ry: 9, fill: 'rgba(255,255,255,0.22)' }),
    svgEl('ellipse', { cx: 192, cy: 52, rx: 34, ry: 10, fill: 'rgba(255,255,255,0.18)' }),
    svgEl('rect', { x: 0, y: 170, width: W, height: 70, fill: '#4f8545' }),
    svgEl('rect', { x: 0, y: 176, width: W, height: 34, fill: '#b8b2a4' }),
    svgEl('rect', { x: 0, y: 176, width: W, height: 3, fill: '#8e887a' }),
    svgEl('rect', { x: 0, y: 208, width: W, height: 4, fill: '#878172' }),
  );

  // Fachada realista de edificação para estruturas Beco (B) e Meio-Beco (M)
  if (guide.family === 'B' || guide.family === 'M') {
    const fw = guide.family === 'B' ? 46 : 32;
    svg.append(
      svgEl('rect', { x: 0, y: 42, width: fw, height: 152, fill: '#c8b496', stroke: '#4d3a27', 'stroke-width': 1.5 }),
      svgEl('rect', { x: 0, y: 42, width: fw + 4, height: 7, fill: '#8c3c2e', stroke: '#4d2018', 'stroke-width': 1.2 }),
    );
    for (const wy of [64, 102, 140]) {
      svg.append(
        svgEl('rect', { x: 8, y: wy, width: fw - 16, height: 22, rx: 1, fill: '#5d93b8', stroke: '#3c2b1a', 'stroke-width': 1.2 }),
        svgEl('line', { x1: 8, y1: wy + 11, x2: fw - 8, y2: wy + 11, stroke: '#e8e0cf', 'stroke-width': 1 }),
      );
    }
  }

  const code = guide.code;
  const typeNum = code.endsWith('1') ? 1 : code.endsWith('2') ? 2 : code.endsWith('3') ? 3 : code.endsWith('4') ? 4 : 0;
  const px = guide.family === 'B' ? 78 : guide.family === 'M' ? 96 : code === 'ESTAI' ? 168 : 120;
  const poleTop = guide.family === 'U' ? 54 : 38;
  const poleBot = 196;

  // Sombra projetada realista no chão e sapata
  svg.append(
    svgEl('ellipse', { cx: px + 14, cy: poleBot, rx: 22, ry: 6, fill: 'rgba(12,20,28,0.34)' }),
    svgEl('rect', { x: px - 10, y: poleBot - 5, width: 20, height: 6, rx: 1, fill: '#8d877a', stroke: '#47433c', 'stroke-width': 1 }),
  );

  // Fuste cônico Duplo T de concreto armado + janelas estruturais + placa da placa DT + faixa de identificação
  const topHalfW = 5.5;
  const botHalfW = 9;
  svg.append(
    svgEl('polygon', {
      points: `${px - topHalfW},${poleTop} ${px + topHalfW},${poleTop} ${px + botHalfW},${poleBot} ${px - botHalfW},${poleBot}`,
      fill: `url(#ewConc_${guide.code})`,
      stroke: '#303c47',
      'stroke-width': 1.2,
    }),
    // Rebaixo interno do perfil Duplo T
    svgEl('polygon', {
      points: `${px - 2},${poleTop + 10} ${px + 2},${poleTop + 10} ${px + 3.5},${poleBot - 10} ${px - 3.5},${poleBot - 10}`,
      fill: '#758492',
    }),
  );
  // Furos característicos do poste Duplo T
  for (let fy = poleTop + 18; fy < poleBot - 26; fy += 18) {
    svg.append(svgEl('rect', { x: px - 1.8, y: fy, width: 3.6, height: 6, rx: 1, fill: '#354b5e', opacity: 0.7 }));
  }
  // Placa de identificação amarela + etiqueta do padrão
  svg.append(
    svgEl('rect', { x: px - 6, y: 146, width: 12, height: 15, rx: 1, fill: '#f7cb4d', stroke: '#2b180a', 'stroke-width': 1 }),
    txt(px, 156, code.slice(0, 4), '#2b180a', 5.2, 'middle', '900'),
  );

  const drawConductor = (x0: number, y0: number, x1: number, y1: number, sag = 7, color = '#222b33', w = 2.1) => {
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2 + sag;
    svg.append(svgEl('path', { d: `M ${x0} ${y0} Q ${mx} ${my} ${x1} ${y1}`, fill: 'none', stroke: color, 'stroke-width': w }));
  };

  // ================= FAMÍLIAS N, B, M =================
  if (guide.family === 'N' || guide.family === 'B' || guide.family === 'M') {
    const crossY = 64;
    const crossW = 112;
    const crossX = guide.family === 'N' ? px - crossW / 2 : guide.family === 'B' ? px - 12 : px - 32;
    const phasesX = [crossX + 12, crossX + crossW * 0.5, crossX + crossW - 12];
    const isDouble = typeNum >= 2;

    // Mãos-francesas metálicas
    if (guide.family === 'B') {
      svg.append(svgEl('line', { x1: px + 2, y1: crossY + 26, x2: crossX + crossW - 26, y2: crossY + 5, stroke: '#cfdbe6', 'stroke-width': 2.6 }));
    } else {
      svg.append(
        svgEl('line', { x1: px - 2, y1: crossY + 26, x2: Math.max(crossX + 14, px - 38), y2: crossY + 5, stroke: '#cfdbe6', 'stroke-width': 2.4 }),
        svgEl('line', { x1: px + 2, y1: crossY + 26, x2: Math.min(crossX + crossW - 14, px + 38), y2: crossY + 5, stroke: '#cfdbe6', 'stroke-width': 2.4 }),
      );
    }

    // Cruzeta(s) aço galvanizado ou madeira tratada + sela
    if (isDouble) {
      svg.append(svgEl('rect', { x: crossX + 2, y: crossY - 5, width: crossW, height: 6, rx: 1, fill: '#8e6239', stroke: '#2b180a', 'stroke-width': 0.9 }));
    }
    svg.append(
      svgEl('rect', { x: crossX, y: crossY, width: crossW, height: 7, rx: 1, fill: '#b37d4a', stroke: '#2b180a', 'stroke-width': 1 }),
      svgEl('rect', { x: px - 8, y: crossY - 1, width: 16, height: 9, rx: 1, fill: '#7f91a0', stroke: '#233240', 'stroke-width': 0.9 }),
    );

    if (typeNum === 1 || typeNum === 2) {
      for (const x of phasesX) {
        drawPinInsulatorVector(svg, x, crossY, 0.72);
        if (typeNum === 2) drawPinInsulatorVector(svg, x + 5, crossY - 5, 0.62);
        drawConductor(0, crossY - 16, x, crossY - 19, 4, '#24303a', 1.9);
        drawConductor(x, crossY - 19, W, crossY - 15, 4, '#24303a', 1.9);
      }
    } else if (typeNum === 3) {
      for (const x of phasesX) {
        drawAnchorChainVector(svg, x, crossY + 3, 1, 28, false);
        drawConductor(x + 28, crossY + 3, W, crossY + 8, 5, '#24303a', 1.9);
      }
    } else {
      for (const x of phasesX) {
        drawAnchorChainVector(svg, x, crossY + 3, 1, 24, true);
        drawAnchorChainVector(svg, x, crossY + 3, -1, 24, true);
        svg.append(svgEl('path', { d: `M ${x - 24} ${crossY + 5} Q ${x} ${crossY + 21} ${x + 24} ${crossY + 5}`, fill: 'none', stroke: '#f2b705', 'stroke-width': 1.8 }));
      }
    }
  }
  // ================= MONOFÁSICA RURAL (U1/U2/U3) =================
  else if (guide.family === 'U') {
    if (code === 'U3') {
      svg.append(
        svgEl('rect', { x: px - 9, y: poleTop + 10, width: 18, height: 7, fill: '#7f91a0', stroke: '#233240', 'stroke-width': 0.9 }),
      );
      drawAnchorChainVector(svg, px + 8, poleTop + 13, 1, 34, true);
      drawConductor(px + 42, poleTop + 13, W, poleTop + 20, 6, '#24303a', 2.2);
    } else {
      drawPinInsulatorVector(svg, px, poleTop + 2, 0.95, code === 'U2');
      if (code === 'U2') drawPinInsulatorVector(svg, px + 9, poleTop + 7, 0.72, true);
      drawConductor(0, poleTop - 16, px, poleTop - 22, 6, '#24303a', 2.1);
      drawConductor(px, poleTop - 22, W, poleTop - 16, 6, '#24303a', 2.1);
    }
  }
  // ================= REDE COMPACTA (CE1–CE4) =================
  else if (guide.family === 'CE') {
    const armY = 58;
    const spX = px + 26;
    const spY = armY + 20;
    svg.append(
      // Braço L/C + cinta no poste
      svgEl('rect', { x: px - 8, y: armY - 4, width: 16, height: 10, fill: '#7f91a0', stroke: '#233240', 'stroke-width': 0.9 }),
      svgEl('path', { d: `M ${px + 6} ${armY} L ${spX} ${armY} L ${spX} ${spY - 12}`, fill: 'none', stroke: '#c5d2dd', 'stroke-width': 4, 'stroke-linejoin': 'round' }),
      // Cabo mensageiro (aço acima do braço)
      svgEl('circle', { cx: spX, cy: armY - 3, r: 3, fill: '#d6e3ef', stroke: '#233240' }),
    );
    drawConductor(0, armY - 2, spX, armY - 3, 2, '#9eb0be', 2);
    drawConductor(spX, armY - 3, W, armY - 1, 2, '#9eb0be', 2);

    if (typeNum === 3 || typeNum === 4) {
      svg.append(
        svgEl('rect', { x: px + 6, y: spY - 6, width: 42, height: 6, fill: '#b8c6d2', stroke: '#233240', 'stroke-width': 0.9 }),
      );
      for (const dy of [-2, 6, 14]) {
        drawAnchorChainVector(svg, px + 24, spY + dy, 1, 24, true);
        if (typeNum === 4) drawAnchorChainVector(svg, px + 14, spY + dy, -1, 24, true);
      }
    } else {
      // Espaçador losangular polimérico + 3 fases protegidas XLPE
      svg.append(
        svgEl('polygon', { points: `${spX},${spY - 14} ${spX + 16},${spY + 8} ${spX},${spY + 26} ${spX - 16},${spY + 8}`, fill: 'rgba(190,214,232,0.22)', stroke: '#d6e5f2', 'stroke-width': 2.6, 'stroke-linejoin': 'round' }),
      );
      const pts: [number, number][] = [[spX - 10, spY + 8], [spX + 10, spY + 8], [spX, spY + 22]];
      for (const [fx, fy] of pts) {
        svg.append(svgEl('circle', { cx: fx, cy: fy, r: 3.2, fill: '#1b242c', stroke: '#d6e5f2', 'stroke-width': 0.9 }));
        drawConductor(0, fy + 2, fx, fy, 4, '#141c24', 2.4);
        drawConductor(fx, fy, W, fy + 3, 4, '#141c24', 2.4);
      }
    }
  }
  // ================= BAIXA TENSÃO MULTIPLEXADA (SI1/SI3/SI4) =================
  else if (guide.family === 'BT') {
    const btY = 92;
    svg.append(
      svgEl('rect', { x: px - 10, y: btY - 5, width: 20, height: 10, rx: 1, fill: '#7f91a0', stroke: '#233240', 'stroke-width': 1 }),
      svgEl('rect', { x: px - 3, y: btY - 8, width: 6, height: 16, rx: 1, fill: '#4e6070', stroke: '#101820', 'stroke-width': 0.9 }),
    );
    drawConductor(0, btY + 2, px, btY, 5, '#19222b', 3.4);
    if (code !== 'SI3') drawConductor(px, btY, W, btY + 3, 5, '#19222b', 3.4);
    if (code === 'SI3') {
      // Aterramento visível do neutro no fim de linha BT
      svg.append(svgEl('line', { x1: px - 9, y1: btY + 5, x2: px - 9, y2: poleBot, stroke: '#5bd695', 'stroke-width': 2 }));
    }
  }
  // ================= ESTAÇÃO TRANSFORMADORA (ET) =================
  else if (code === 'ET') {
    // Cruzeta superior de MT (3 isoladores de pino) + Cruzeta inferior de proteção (chaves fusíveis e para-raios)
    svg.append(
      svgEl('rect', { x: px - 56, y: 52, width: 112, height: 7, rx: 1, fill: '#b37d4a', stroke: '#2b180a', 'stroke-width': 1 }),
      svgEl('rect', { x: px - 50, y: 76, width: 100, height: 6, rx: 1, fill: '#b37d4a', stroke: '#2b180a', 'stroke-width': 1 }),
    );
    for (const dx of [-42, 0, 42]) {
      drawPinInsulatorVector(svg, px + dx, 52, 0.72);
      drawConductor(0, 35, px + dx, 33, 3, '#24303a', 1.8);
      drawConductor(px + dx, 33, W, 36, 3, '#24303a', 1.8);
    }
    // 3 Chaves fusíveis Base C inclinadas + 2 Para-raios laterais
    for (const dx of [-34, -14, 34]) {
      svg.append(
        svgEl('line', { x1: px + dx, y1: 82, x2: px + dx + 5, y2: 100, stroke: '#eef5fb', 'stroke-width': 2.8 }),
        svgEl('circle', { cx: px + dx + 5, cy: 100, r: 2, fill: '#d9821f' }),
      );
    }
    for (const dx of [-46, 46]) {
      svg.append(svgEl('rect', { x: px + dx - 2.5, y: 82, width: 5, height: 14, rx: 1, fill: '#5f8769', stroke: '#1d2f22', 'stroke-width': 0.8 }));
    }
    // Transformador trifásico no poste (tanque, radiadores, buchas AT/BT, placa e aterramento)
    svg.append(
      svgEl('rect', { x: px + 10, y: 110, width: 40, height: 48, rx: 2, fill: '#8899a8', stroke: '#23303d', 'stroke-width': 1.2 }),
      svgEl('rect', { x: px + 8, y: 108, width: 44, height: 6, fill: '#b3c2cf', stroke: '#23303d', 'stroke-width': 1 }),
      // Radiadores laterais
      svgEl('rect', { x: px + 50, y: 118, width: 4, height: 32, fill: '#6c7c8a', stroke: '#23303d', 'stroke-width': 0.8 }),
      // 3 buchas MT no topo
      svgEl('rect', { x: px + 16, y: 98, width: 4, height: 10, fill: '#b86b42', stroke: '#2b180a', 'stroke-width': 0.7 }),
      svgEl('rect', { x: px + 28, y: 98, width: 4, height: 10, fill: '#b86b42', stroke: '#2b180a', 'stroke-width': 0.7 }),
      svgEl('rect', { x: px + 40, y: 98, width: 4, height: 10, fill: '#b86b42', stroke: '#2b180a', 'stroke-width': 0.7 }),
      // Descida de aterramento verde/cobre
      svgEl('line', { x1: px - 10, y1: 96, x2: px - 10, y2: poleBot, stroke: '#4ad087', 'stroke-width': 2.2 }),
    );
  }
  // ================= ESTAI =================
  else {
    svg.append(
      svgEl('rect', { x: px - 9, y: 58, width: 18, height: 8, fill: '#7f91a0', stroke: '#233240' }),
      svgEl('line', { x1: px + 9, y1: 62, x2: W, y2: 66, stroke: '#24303a', 'stroke-width': 2.4 }),
      // Cabo de aço do estai inclinado + isolador castanha + protetor amarelo refletivo + haste
      svgEl('line', { x1: px - 8, y1: 62, x2: 64, y2: poleBot, stroke: '#dde6ee', 'stroke-width': 2.3 }),
      svgEl('ellipse', { cx: 112, cy: 129, rx: 8, ry: 5, transform: 'rotate(-52 112 129)', fill: '#d87f47', stroke: '#2b180a', 'stroke-width': 1 }),
      svgEl('line', { x1: 84, y1: 168, x2: 64, y2: poleBot, stroke: '#f7cb4d', 'stroke-width': 6.5, 'stroke-linecap': 'round' }),
      svgEl('circle', { cx: 64, cy: poleBot, r: 4, fill: '#5b7285', stroke: '#233240' }),
    );
  }

  // Rótulo nítido na base sem "demo"
  svg.append(
    svgEl('rect', { x: 10, y: H - 26, width: W - 20, height: 19, rx: 3, fill: 'rgba(13,26,38,0.9)', stroke: '#f7cb4d', 'stroke-width': 1.2 }),
    txt(W / 2, H - 13, `MODELO EXATO EM CAMPO · ${guide.code}`, '#ffe580', 8.8, 'middle', '900'),
  );
  return svg;
}

/** Desenho técnico vetorial individual de cada um dos 20 materiais do catálogo. */
export function renderMaterialSvg(kind: MaterialDrawingKind, size: 'thumb' | 'large' = 'large'): SVGSVGElement {
  const isThumb = size === 'thumb';
  const W = isThumb ? 64 : 240;
  const H = isThumb ? 64 : 168;
  const svg = makeRoot(W, H, isThumb ? 'ew-codex-svg-mat-thumb' : 'ew-codex-svg-mat-large', `Desenho técnico de ${kind}`);
  svg.append(
    svgEl('rect', { x: 0, y: 0, width: W, height: H, rx: isThumb ? 4 : 6, fill: isThumb ? '#0f273d' : '#0c2033', stroke: '#3c71a1', 'stroke-width': 1.2 }),
  );

  // Tudo desenhado no sistema lógico 120×84 e escalado via <g>
  const scale = isThumb ? 64 / 120 : 2;
  const g = svgEl('g', { transform: `scale(${scale}) translate(0, ${isThumb ? 18 : 0})` });
  svg.append(g);

  const label = (x: number, y: number, t: string) => {
    if (!isThumb) g.append(txt(x, y, t, '#9cd2fc', 4.8, 'middle'));
  };

  switch (kind) {
    case 'poste-dt':
      g.append(
        svgEl('polygon', { points: '54,10 66,10 70,74 50,74', fill: '#a9b6c2', stroke: '#eef5fb', 'stroke-width': 0.9 }),
        svgEl('rect', { x: 57, y: 15, width: 6, height: 52, fill: '#6c7c8a' }),
        svgEl('rect', { x: 56, y: 42, width: 8, height: 4, fill: '#f7cb4d' }),
      );
      label(60, 81, 'SEÇÃO DUPLO T · PLACA kN/daN');
      break;
    case 'cruzeta':
      g.append(
        svgEl('rect', { x: 14, y: 34, width: 92, height: 12, rx: 1, fill: '#c89b68', stroke: '#fff0d4', 'stroke-width': 1 }),
        svgEl('circle', { cx: 24, cy: 40, r: 2, fill: '#10202e' }),
        svgEl('circle', { cx: 60, cy: 40, r: 2.5, fill: '#10202e' }),
        svgEl('circle', { cx: 96, cy: 40, r: 2, fill: '#10202e' }),
      );
      label(60, 62, 'FUROS DE PINO E CENTRO (L/T)');
      break;
    case 'mao-francesa':
      g.append(
        svgEl('line', { x1: 22, y1: 60, x2: 96, y2: 24, stroke: '#dce7f0', 'stroke-width': 6, 'stroke-linecap': 'round' }),
        svgEl('circle', { cx: 25, cy: 58, r: 1.8, fill: '#10202e' }),
        svgEl('circle', { cx: 93, cy: 25, r: 1.8, fill: '#10202e' }),
      );
      label(60, 74, 'PERFIL L / CHATA GALVANIZADA');
      break;
    case 'braco-c':
      g.append(
        svgEl('path', { d: 'M 36 18 L 86 18 L 86 28 L 48 28 L 48 56 L 84 56 L 84 64 L 36 64 Z', fill: '#a9bccb', stroke: '#eef5fb', 'stroke-width': 0.9 }),
      );
      label(60, 76, 'SUPORTE C · REDE COMPACTA');
      break;
    case 'isolador-pino':
      drawPinInsulatorVector(g, 60, 62, 1.7);
      label(60, 76, 'SAIAS DE ESCOAMENTO + CANALETA');
      break;
    case 'isolador-disco':
      g.append(
        svgEl('circle', { cx: 20, cy: 42, r: 4, fill: 'none', stroke: '#dce7f0', 'stroke-width': 2 }),
        svgEl('line', { x1: 24, y1: 42, x2: 96, y2: 42, stroke: '#8ea2b3', 'stroke-width': 3 }),
      );
      for (const sx of [36, 48, 60, 72, 84]) {
        g.append(svgEl('rect', { x: sx - 2, y: 29, width: 4, height: 26, rx: 1.5, fill: '#8fb7d4', stroke: '#eef5fb', 'stroke-width': 0.8 }));
      }
      g.append(svgEl('circle', { cx: 100, cy: 42, r: 4, fill: 'none', stroke: '#dce7f0', 'stroke-width': 2 }));
      label(60, 70, 'BASTÃO / DISCOS À TRAÇÃO');
      break;
    case 'isolador-pilar':
      g.append(
        svgEl('rect', { x: 52, y: 58, width: 16, height: 6, fill: '#8ea2b3' }),
        svgEl('rect', { x: 55, y: 20, width: 10, height: 38, fill: '#6c879d', stroke: '#eef5fb', 'stroke-width': 0.8 }),
      );
      for (const yy of [26, 34, 42, 50]) {
        g.append(svgEl('ellipse', { cx: 60, cy: yy, rx: 11, ry: 2.4, fill: '#9bc0db' }));
      }
      label(60, 76, 'NÚCLEO RÍGIDO · FLEXÃO');
      break;
    case 'espacador-losangular':
      g.append(
        svgEl('polygon', { points: '60,12 88,42 60,70 32,42', fill: 'none', stroke: '#b4d6ee', 'stroke-width': 4 }),
        svgEl('circle', { cx: 60, cy: 20, r: 3.5, fill: '#f7cb4d' }),
        svgEl('circle', { cx: 43, cy: 48, r: 3.5, fill: '#19222b', stroke: '#f7cb4d' }),
        svgEl('circle', { cx: 77, cy: 48, r: 3.5, fill: '#19222b', stroke: '#f7cb4d' }),
      );
      label(60, 80, 'BERÇOS MENSAGEIRO + 3 FASES');
      break;
    case 'pino-topo':
      g.append(
        svgEl('rect', { x: 56, y: 18, width: 8, height: 22, rx: 1, fill: '#dce7f0' }),
        svgEl('rect', { x: 52, y: 38, width: 16, height: 28, fill: '#97a7b5', stroke: '#eef5fb', 'stroke-width': 0.8 }),
        svgEl('circle', { cx: 60, cy: 46, r: 2, fill: '#10202e' }),
        svgEl('circle', { cx: 60, cy: 58, r: 2, fill: '#10202e' }),
      );
      label(60, 78, 'CABEÇA ROSCADA + SUPORTE TOPO');
      break;
    case 'alca-preformada':
      g.append(
        svgEl('path', { d: 'M 22 42 C 22 30, 42 30, 46 42 L 96 42', fill: 'none', stroke: '#cfdbe6', 'stroke-width': 3 }),
        svgEl('path', { d: 'M 46 39 L 54 45 L 62 39 L 70 45 L 78 39 L 86 45 L 94 39', fill: 'none', stroke: '#f7cb4d', 'stroke-width': 2 }),
      );
      label(60, 68, 'HÉLICE DUPLA + MARCA DE BITOLA');
      break;
    case 'conector-cunha':
      g.append(
        svgEl('path', { d: 'M 36 28 L 80 28 L 72 54 L 44 54 Z', fill: '#d98b3f', stroke: '#fff0d4', 'stroke-width': 1 }),
        svgEl('line', { x1: 22, y1: 35, x2: 98, y2: 35, stroke: '#dce7f0', 'stroke-width': 3 }),
        svgEl('line', { x1: 22, y1: 47, x2: 98, y2: 47, stroke: '#f7cb4d', 'stroke-width': 2.6 }),
      );
      label(60, 69, 'CORPO EM C + CUNHA DE PRESSÃO');
      break;
    case 'ferragem-fixacao':
      g.append(
        svgEl('circle', { cx: 40, cy: 40, r: 15, fill: 'none', stroke: '#b8c9d6', 'stroke-width': 4 }),
        svgEl('rect', { x: 66, y: 36, width: 32, height: 7, fill: '#dce7f0' }),
        svgEl('rect', { x: 64, y: 33, width: 6, height: 13, fill: '#97a7b5' }),
        svgEl('circle', { cx: 100, cy: 39.5, r: 6, fill: 'none', stroke: '#f7cb4d', 'stroke-width': 2.5 }),
      );
      label(60, 70, 'CINTA CIRCULAR · PARAFUSO OLHAL');
      break;
    case 'conjunto-estai':
      g.append(
        svgEl('line', { x1: 24, y1: 16, x2: 92, y2: 64, stroke: '#dce7f0', 'stroke-width': 2.8 }),
        svgEl('ellipse', { cx: 52, cy: 36, rx: 7, ry: 4.5, transform: 'rotate(35 52 36)', fill: '#d87f47', stroke: '#eef5fb' }),
        svgEl('line', { x1: 68, y1: 47, x2: 90, y2: 63, stroke: '#f7cb4d', 'stroke-width': 6 }),
      );
      label(60, 78, 'CORDOALHA + CASTANHA + PROTETOR');
      break;
    case 'cabo-nu':
      g.append(
        svgEl('rect', { x: 18, y: 34, width: 84, height: 14, rx: 3, fill: '#aebcc9' }),
        svgEl('line', { x1: 18, y1: 41, x2: 102, y2: 41, stroke: '#6c8599', 'stroke-width': 4 }),
        svgEl('line', { x1: 26, y1: 34, x2: 42, y2: 48, stroke: '#eef5fb', 'stroke-width': 1.2 }),
        svgEl('line', { x1: 48, y1: 34, x2: 64, y2: 48, stroke: '#eef5fb', 'stroke-width': 1.2 }),
        svgEl('line', { x1: 70, y1: 34, x2: 86, y2: 48, stroke: '#eef5fb', 'stroke-width': 1.2 }),
      );
      label(60, 68, 'COROA ALUMÍNIO + ALMA DE AÇO (CAA)');
      break;
    case 'cabo-coberto':
      g.append(
        svgEl('rect', { x: 18, y: 33, width: 58, height: 16, rx: 2, fill: '#1b2631', stroke: '#9cd2fc', 'stroke-width': 1 }),
        svgEl('rect', { x: 76, y: 35, width: 12, height: 12, fill: '#4c5c6b' }),
        svgEl('rect', { x: 88, y: 37, width: 14, height: 8, fill: '#cfdbe6' }),
      );
      label(60, 68, 'ALUMÍNIO BLOQUEADO + XLPE');
      break;
    case 'cabo-multiplexado':
      g.append(
        svgEl('line', { x1: 18, y1: 42, x2: 102, y2: 42, stroke: '#b8c9d6', 'stroke-width': 3 }),
        svgEl('path', { d: 'M 18 42 Q 30 31 42 42 T 66 42 T 90 42', fill: 'none', stroke: '#f7cb4d', 'stroke-width': 2.6 }),
        svgEl('path', { d: 'M 22 42 Q 34 53 46 42 T 70 42 T 94 42', fill: 'none', stroke: '#5bd695', 'stroke-width': 2.6 }),
      );
      label(60, 68, 'NEUTRO MENSAGEIRO + FASES XLPE');
      break;
    case 'chave-fusivel':
      g.append(
        svgEl('rect', { x: 40, y: 18, width: 12, height: 42, rx: 2, fill: '#8fb7d4', stroke: '#eef5fb', 'stroke-width': 0.9 }),
        svgEl('line', { x1: 52, y1: 20, x2: 76, y2: 58, stroke: '#f5f8fa', 'stroke-width': 4.5 }),
        svgEl('circle', { cx: 77, cy: 60, r: 3, fill: '#d9821f' }),
      );
      label(60, 76, 'BASE C + PORTA-FUSÍVEL BASCULANTE');
      break;
    case 'para-raios':
      g.append(
        svgEl('rect', { x: 54, y: 16, width: 12, height: 42, rx: 2, fill: '#5f7a62', stroke: '#eef5fb', 'stroke-width': 0.9 }),
      );
      for (const yy of [22, 30, 38, 46, 54]) {
        g.append(svgEl('rect', { x: 50, y: yy, width: 20, height: 2.5, fill: '#85a689' }));
      }
      g.append(svgEl('line', { x1: 60, y1: 58, x2: 60, y2: 69, stroke: '#5bd695', 'stroke-width': 2 }));
      label(60, 79, 'VARISTOR ZnO + DESLIGADOR TERRA');
      break;
    case 'trafo-distribuicao':
      g.append(
        svgEl('rect', { x: 46, y: 14, width: 5, height: 14, fill: '#b8764f' }),
        svgEl('rect', { x: 58, y: 14, width: 5, height: 14, fill: '#b8764f' }),
        svgEl('rect', { x: 70, y: 14, width: 5, height: 14, fill: '#b8764f' }),
        svgEl('rect', { x: 38, y: 28, width: 44, height: 38, rx: 2, fill: '#8899a8', stroke: '#eef5fb', 'stroke-width': 1 }),
        svgEl('rect', { x: 52, y: 42, width: 16, height: 8, fill: '#f7cb4d', stroke: '#2b180a', 'stroke-width': 0.6 }),
      );
      label(60, 77, 'BUCHAS AT/BT · TANQUE C/ ÓLEO');
      break;
    case 'aterramento-haste':
      g.append(
        svgEl('line', { x1: 20, y1: 26, x2: 100, y2: 26, stroke: '#5bd695', 'stroke-width': 1.2, 'stroke-dasharray': '3,2' }),
        svgEl('rect', { x: 57, y: 16, width: 6, height: 52, fill: '#d9821f', stroke: '#ffe580', 'stroke-width': 0.8 }),
        svgEl('rect', { x: 54, y: 20, width: 12, height: 6, fill: '#b8764f' }),
      );
      label(60, 78, 'HASTE COBRE-AÇO + CONECTOR');
      break;
  }

  return svg;
}

/** Diagramas vetoriais didáticos do módulo de Tensão & Eletrotécnica Aplicada. */
export function renderVoltageDiagramSvg(kind: VoltageDiagramKind): SVGSVGElement {
  const W = 480;
  const H = 220;
  const svg = makeRoot(W, H, 'ew-codex-svg-voltage', `Diagrama didático ${kind}`);
  svg.append(
    svgEl('rect', { x: 0, y: 0, width: W, height: H, rx: 6, fill: '#0c2033', stroke: '#4d8bc2', 'stroke-width': 1.4 }),
  );
  const g = svgEl('g');
  svg.append(g);

  switch (kind) {
    case 'ohm-power':
      g.append(
        svgEl('polygon', { points: '125,36 52,172 198,172', fill: '#14334f', stroke: '#f7cb4d', 'stroke-width': 2.5 }),
        svgEl('line', { x1: 88, y1: 104, x2: 162, y2: 104, stroke: '#f7cb4d', 'stroke-width': 2 }),
        svgEl('line', { x1: 125, y1: 104, x2: 125, y2: 172, stroke: '#f7cb4d', 'stroke-width': 2 }),
        txt(125, 84, 'V (Volts)', '#ffe580', 14, 'middle', '900'),
        txt(96, 148, 'R (Ω)', '#8ed1fc', 13, 'middle', '900'),
        txt(154, 148, 'I (A)', '#7dd3a8', 13, 'middle', '900'),
        svgEl('rect', { x: 230, y: 36, width: 224, height: 136, rx: 5, fill: '#102940', stroke: '#4d8bc2' }),
        txt(342, 62, 'RELAÇÕES FUNDAMENTAIS', '#f7cb4d', 11, 'middle', '900'),
        txt(248, 92, 'V = R × I   (Tensão / DDP)', '#eef5fb', 11),
        txt(248, 118, 'I = V / R   (Corrente em A)', '#7dd3a8', 11),
        txt(248, 144, 'P = V × I = R × I² (Calor)', '#ff9f9f', 11),
      );
      break;

    case 'voltage-levels': {
      const stages = [
        { x: 20, w: 96, h: 126, label: 'AT 69–138 kV', sub: 'Subestação', col: '#e5484d' },
        { x: 134, w: 96, h: 98, label: 'MT 13,8–34,5 kV', sub: 'Redes N/B/M/U/CE', col: '#f7cb4d' },
        { x: 248, w: 96, h: 72, label: 'TRAFO ET', sub: 'Rebaixamento', col: '#5b9bd5' },
        { x: 362, w: 96, h: 48, label: 'BT 127/220 V', sub: 'SI1 / Cliente', col: '#40c47a' },
      ];
      stages.forEach((st, idx) => {
        const y = 178 - st.h;
        g.append(
          svgEl('rect', { x: st.x, y, width: st.w, height: st.h, rx: 4, fill: '#132f49', stroke: st.col, 'stroke-width': 2.2 }),
          txt(st.x + st.w / 2, y + 22, st.label, st.col, 10, 'middle', '900'),
          txt(st.x + st.w / 2, y + 38, st.sub, '#dceaf6', 8.5, 'middle'),
        );
        if (idx < stages.length - 1) {
          g.append(svgEl('line', { x1: st.x + st.w, y1: 144, x2: st.x + st.w + 18, y2: 144, stroke: '#f7cb4d', 'stroke-width': 2 }));
        }
      });
      g.append(txt(240, 200, 'Tensão maior na linha = menor corrente = muito menos perda R×I²', '#9cd2fc', 10, 'middle'));
      break;
    }

    case 'three-phase':
      // Estrela Y à esquerda + Fasores 120° à direita
      g.append(
        // Estrela Y
        svgEl('circle', { cx: 120, cy: 112, r: 5, fill: '#5bd695' }),
        svgEl('line', { x1: 120, y1: 112, x2: 120, y2: 36, stroke: '#ff7b7b', 'stroke-width': 3 }),
        svgEl('line', { x1: 120, y1: 112, x2: 52, y2: 156, stroke: '#f7cb4d', 'stroke-width': 3 }),
        svgEl('line', { x1: 120, y1: 112, x2: 188, y2: 156, stroke: '#6ab8ff', 'stroke-width': 3 }),
        svgEl('line', { x1: 120, y1: 112, x2: 120, y2: 188, stroke: '#5bd695', 'stroke-width': 2, 'stroke-dasharray': '3,2' }),
        txt(120, 26, 'FASE A (0°)', '#ff9f9f', 9.5, 'middle'),
        txt(44, 174, 'FASE B (-120°)', '#ffe580', 9.5, 'middle'),
        txt(196, 174, 'FASE C (+120°)', '#8ed1fc', 9.5, 'middle'),
        txt(120, 204, 'NEUTRO (N)', '#7dd3a8', 9.5, 'middle'),
        // Quadro explicativo
        svgEl('rect', { x: 242, y: 34, width: 214, height: 152, rx: 5, fill: '#102940', stroke: '#4d8bc2' }),
        txt(349, 60, 'ESTRELA (Y) · DEFASAGEM 120°', '#f7cb4d', 10.5, 'middle', '900'),
        txt(258, 90, 'Vl = √3 × Vf ≈ 1,732 × Vf', '#eef5fb', 11, 'start', '900'),
        txt(258, 118, '• 127 V (F-N) → 220 V (F-F)', '#7dd3a8', 10),
        txt(258, 140, '• 220 V (F-N) → 380 V (F-F)', '#8ed1fc', 10),
        txt(258, 162, '• MT 7,96 kV → 13,8 kV (F-F)', '#ffe580', 10),
      );
      break;

    case 'power-triangle':
      g.append(
        svgEl('polygon', { points: '54,168 232,168 232,56', fill: '#14334f', stroke: '#f7cb4d', 'stroke-width': 2.5 }),
        txt(144, 188, 'P = Potência Ativa (kW) — Trabalho Útil', '#7dd3a8', 10, 'middle'),
        txt(244, 116, 'Q (kVAr)', '#ff9f9f', 10),
        txt(126, 98, 'S (kVA)', '#ffe580', 12, 'end', '900'),
        txt(92, 160, 'φ', '#eef5fb', 11),
        svgEl('rect', { x: 300, y: 40, width: 158, height: 132, rx: 5, fill: '#102940', stroke: '#4d8bc2' }),
        txt(379, 64, 'TRIÂNGULO', '#f7cb4d', 10.5, 'middle', '900'),
        txt(312, 94, 'S = √(P² + Q²)', '#ffe580', 11),
        txt(312, 120, 'FP = P / S = cos φ', '#7dd3a8', 11),
        txt(312, 148, 'Trafos dimensionados em kVA!', '#eef5fb', 9.5),
      );
      break;

    case 'voltage-drop':
      g.append(
        txt(240, 30, 'QUEDA DE TENSÃO AO LONGO DO ALIMENTADOR (ΔV = I · Z)', '#f7cb4d', 10.5, 'middle', '900'),
        svgEl('line', { x1: 52, y1: 168, x2: 432, y2: 168, stroke: '#6fa7d8', 'stroke-width': 1.5 }),
        svgEl('polyline', { points: '64,66 184,96 304,126 420,150', fill: 'none', stroke: '#ff8a65', 'stroke-width': 3.5 }),
        svgEl('polyline', { points: '64,66 184,82 304,96 420,108', fill: 'none', stroke: '#5bd695', 'stroke-width': 2.5, 'stroke-dasharray': '5,3' }),
        txt(64, 54, 'TRAFO (100%)', '#eef5fb', 9, 'middle'),
        txt(412, 162, 'FIM DE REDE (Cabo Fino)', '#ff9f9f', 8.5, 'end'),
        txt(418, 96, 'Com bitola maior / MT estendida', '#7dd3a8', 8.5, 'end'),
      );
      break;

    case 'insulation-nbi':
      g.append(
        txt(240, 28, 'CLASSE DE TENSÃO × TAMANHO DA ISOLAÇÃO E AFASTAMENTO', '#f7cb4d', 10, 'middle', '900'),
        txt(110, 178, 'Classe 15 kV (13,8 kV)', '#8ed1fc', 9.5, 'middle'),
        txt(250, 186, 'Classe 25–36,2 kV (34,5 kV)', '#ffe580', 9.5, 'middle'),
        svgEl('rect', { x: 328, y: 50, width: 132, height: 112, rx: 4, fill: '#102940', stroke: '#4d8bc2' }),
        txt(394, 74, 'MAIS TENSÃO =', '#f7cb4d', 9.5, 'middle', '900'),
        txt(338, 98, '• Maior NBI (kV pico)', '#eef5fb', 9),
        txt(338, 120, '• Mais saias (escoam.)', '#eef5fb', 9),
        txt(338, 142, '• Maior afastamento', '#eef5fb', 9),
      );
      drawPinInsulatorVector(g, 110, 152, 1.4);
      drawPinInsulatorVector(g, 250, 164, 2.0, true);
      break;

    case 'step-touch':
      g.append(
        txt(240, 26, 'FUNIL DE POTENCIAL NO SOLO · TENSÃO DE PASSO E TOQUE', '#ff9f9f', 10, 'middle', '900'),
        // Cabo caído à esquerda gerando anéis
        svgEl('ellipse', { cx: 138, cy: 142, rx: 106, ry: 28, fill: 'none', stroke: '#6fa7d8', 'stroke-width': 1.3, 'stroke-dasharray': '4,3' }),
        svgEl('ellipse', { cx: 138, cy: 142, rx: 70, ry: 18, fill: 'none', stroke: '#f7cb4d', 'stroke-width': 1.6 }),
        svgEl('ellipse', { cx: 138, cy: 142, rx: 34, ry: 9, fill: 'rgba(229,72,77,0.3)', stroke: '#ff6b6b', 'stroke-width': 2 }),
        svgEl('path', { d: 'M 74 36 Q 110 88 138 142', fill: 'none', stroke: '#ff6b6b', 'stroke-width': 3 }),
        txt(138, 188, 'Pés separados cruzam anéis = TENSÃO DE PASSO!', '#ffe580', 9.5, 'middle'),
        svgEl('rect', { x: 274, y: 50, width: 184, height: 122, rx: 4, fill: '#102940', stroke: '#ff6b6b' }),
        txt(366, 74, 'CONDUTA DE SEGURANÇA', '#ff9f9f', 9.5, 'middle', '900'),
        txt(284, 98, '1. Isolar área com distância', '#eef5fb', 9),
        txt(284, 120, '2. Não tocar ferragem/cerca', '#eef5fb', 9),
        txt(284, 142, '3. Evacuar: pés juntos!', '#7dd3a8', 9),
      );
      break;

    case 'nr10-zones':
      g.append(
        svgEl('circle', { cx: 128, cy: 112, r: 84, fill: 'rgba(64,196,122,0.14)', stroke: '#40c47a', 'stroke-width': 2 }),
        svgEl('circle', { cx: 128, cy: 112, r: 56, fill: 'rgba(247,203,77,0.2)', stroke: '#f7cb4d', 'stroke-width': 2 }),
        svgEl('circle', { cx: 128, cy: 112, r: 28, fill: 'rgba(229,72,77,0.34)', stroke: '#ff6b6b', 'stroke-width': 2.2 }),
        svgEl('circle', { cx: 128, cy: 112, r: 5, fill: '#ffffff' }),
        txt(128, 115, 'kV', '#ffffff', 8.5, 'middle', '900'),
        txt(128, 72, 'Z. RISCO', '#ff9f9f', 8, 'middle', '900'),
        txt(128, 44, 'Z. CONTROLADA', '#ffe580', 8, 'middle', '900'),
        txt(128, 22, 'ZONA LIVRE', '#7dd3a8', 8, 'middle', '900'),
        svgEl('rect', { x: 244, y: 34, width: 214, height: 156, rx: 5, fill: '#102940', stroke: '#4d8bc2' }),
        txt(351, 58, 'DESENERGIZAÇÃO (NR-10)', '#f7cb4d', 10, 'middle', '900'),
        txt(256, 84, '1. Seccionamento', '#eef5fb', 9.5),
        txt(256, 106, '2. Impedimento de religamento', '#eef5fb', 9.5),
        txt(256, 128, '3. Constatação ausência tensão', '#eef5fb', 9.5),
        txt(256, 150, '4. Aterramento temporário', '#7dd3a8', 9.5),
        txt(256, 172, '5. Proteção e sinalização', '#eef5fb', 9.5),
      );
      break;
  }

  return svg;
}
