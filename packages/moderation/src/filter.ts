import { baseNormalize, collapseRepeats, squash, tokens } from './normalize';

/**
 * Raízes ofensivas (já normalizadas: sem acento, k/q→c, repetições colapsadas).
 * A lista é propositalmente compacta e extensível pelo painel (settings.extraBlockedTerms).
 */
export const DEFAULT_BLOCKED_ROOTS = [
  'porra', 'caralho', 'buceta', 'boceta', 'cacete', 'merda', 'bosta', 'foder', 'foda', 'fodase', 'fdp',
  'puta', 'putaria', 'puto', 'arombado', 'viado', 'veado', 'bicha', 'otario', 'babaca', 'idiota', 'imbecil',
  'cuzao', 'arrombado', 'vagabundo', 'vagabunda', 'desgracado', 'piranha', 'corno', 'retardado', 'mongoloide',
  'vsf', 'tnc', 'pqp', 'cu', 'krl', 'crl', 'prr', 'macaco', 'safado', 'escroto',
].map((w) => collapseRepeats(baseNormalize(w)));

/** Palavras legítimas que contêm raízes (evita falso positivo — contexto técnico/cotidiano). */
export const ALLOWLIST = new Set(
  [
    'computador', 'cumprimento', 'cuidado', 'cuidar', 'curto', 'curtocircuito', 'cubiculo', 'cumprir', 'acumulador',
    'circuito', 'disputa', 'computacao', 'reputacao', 'deputado', 'imputar', 'escuta', 'cubo', 'culpa', 'curso',
    'cume', 'secundario', 'documento', 'vacuo', 'macacao', 'bichano', 'puxador', 'fodder', 'cacetete', 'bosque',
    'bicharada', 'cura', 'cucurbita', 'cumbuca', 'arcu', 'cupom', 'cusco', 'macaco hidraulico', 'macacohidraulico',
  ].map((w) => collapseRepeats(baseNormalize(w))),
);

/** Contextos técnicos onde certas raízes são legítimas (ex.: "macaco hidráulico" no almoxarifado). */
const CONTEXT_SAFE: Array<{ root: string; next: RegExp }> = [
  { root: 'macaco', next: /^(hidraulic|mecanic|de|jacare|garrafa)/ },
  { root: 'bicha', next: /^(de|do)$/ },
];

/** Raízes curtas demais que só contam como token inteiro (nunca como substring). */
const TOKEN_ONLY = new Set(['cu', 'vsf', 'tnc', 'pqp', 'fdp', 'krl', 'crl', 'prr', 'puto', 'foda', 'puta', 'bicha', 'veado', 'macaco', 'corno']);

export interface FilterResult {
  clean: boolean;
  matches: string[];
  masked: string;
}

export function checkProfanity(text: string, extraRoots: string[] = []): FilterResult {
  const roots = [...DEFAULT_BLOCKED_ROOTS, ...extraRoots.map((w) => collapseRepeats(baseNormalize(w)))];
  const norm = baseNormalize(text);
  const toks = tokens(norm).map(collapseRepeats);
  const matches = new Set<string>();

  toks.forEach((tok, i) => {
    if (ALLOWLIST.has(tok)) return;
    for (const root of roots) {
      if (tok === root) {
        const ctx = CONTEXT_SAFE.find((c) => c.root === root);
        if (ctx && toks[i + 1] && ctx.next.test(toks[i + 1])) continue;
        matches.add(root);
      } else if (!TOKEN_ONLY.has(root) && root.length >= 4 && tok.includes(root)) {
        matches.add(root);
      }
    }
  });

  // Evasão por separação: "p o r r a", "p.o.r.r.a", "f-o-d-a"
  const singleLetters = norm.split(/[^a-z]+/).filter(Boolean);
  if (singleLetters.length >= 3 && singleLetters.filter((t) => t.length === 1).length >= 3) {
    const glued = collapseRepeats(squash(norm));
    for (const root of roots) if (root.length >= 4 && glued.includes(root)) matches.add(root);
  }

  let masked = text;
  if (matches.size > 0) {
    masked = text
      .split(/(\s+)/)
      .map((w) => {
        const t = collapseRepeats(squash(baseNormalize(w)));
        if (!t || ALLOWLIST.has(t)) return w;
        const hit = [...matches].some((m) => t === m || (!TOKEN_ONLY.has(m) && t.includes(m)));
        return hit ? '*'.repeat(Math.max(3, w.length)) : w;
      })
      .join('');
    if (masked === text) masked = '*** mensagem filtrada ***';
  }
  return { clean: matches.size === 0, matches: [...matches], masked };
}

const URL_RE = /\b((?:https?:\/\/|www\.)[^\s]+|[a-z0-9-]+\.(?:com|net|org|io|xyz|ru|tk|gg|ly|me|br|info|top|click|link)(?:\/[^\s]*)?)/gi;
const SHORTENER_DOMAINS = ['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'is.gd', 'cutt.ly', 'ow.ly', 'rebrand.ly', 'shorturl.at', 'tiny.cc', 'rb.gy'];

/** Compara pelo domínio completo (igual ou subdomínio) — nunca por substring ("intranet.co..." não é "t.co"). */
function isShortener(host: string): boolean {
  return SHORTENER_DOMAINS.some((d) => host === d || host.endsWith('.' + d));
}

export interface LinkCheck { hasLinks: boolean; suspicious: string[]; allowed: string[] }

/**
 * Extrai o hostname com o parser WHATWG (mesmo do navegador), evitando diferenças de
 * interpretação como "evil.com?x=.dominio-permitido" ou "permitido@evil.com".
 * Retorna null para URLs com credenciais embutidas ou não interpretáveis.
 */
function safeHostname(raw: string): string | null {
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `http://${raw}`);
    if (url.username || url.password) return null;
    return url.hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function checkLinks(text: string, allowedDomains: string[] = []): LinkCheck {
  const found = text.match(URL_RE) ?? [];
  const suspicious: string[] = [];
  const allowed: string[] = [];
  const domains = allowedDomains.map((d) => d.trim().toLowerCase()).filter(Boolean);
  for (const raw of found) {
    const host = safeHostname(raw);
    const ok =
      host !== null &&
      domains.some((d) => host === d || host.endsWith('.' + d)) &&
      !isShortener(host) &&
      !/^\d+\.\d+\.\d+\.\d+$/.test(host) &&
      !host.startsWith('[');
    if (ok) allowed.push(raw);
    else suspicious.push(raw);
  }
  return { hasLinks: found.length > 0, suspicious, allowed };
}
