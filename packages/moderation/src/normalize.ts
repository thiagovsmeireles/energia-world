const LEET: Record<string, string> = {
  '0': 'o', '1': 'i', '2': 'z', '3': 'e', '4': 'a', '5': 's', '6': 'g', '7': 't', '8': 'b', '9': 'g',
  '@': 'a', '$': 's', '!': 'i', '|': 'i', '€': 'e', '£': 'l', '+': 't', 'ª': 'a', 'º': 'o',
};

/** Remove acentos, converte leet-speak e minúsculas. Mantém espaços. */
export function baseNormalize(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split('')
    .map((c) => LEET[c] ?? c)
    .join('')
    .replace(/[kq]/g, 'c') // caralho/karalho, "q" ≈ "c" em evasões comuns
    .replace(/ph/g, 'f')
    .replace(/y/g, 'i')
    .replace(/w/g, 'u');
}

/** Colapsa letras repetidas (porrrraaa → pora). */
export function collapseRepeats(s: string): string {
  return s.replace(/([a-z])\1+/g, '$1');
}

/** Versão "colada": remove tudo que não é letra (p.o.r.r.a, p o r r a → porra). */
export function squash(s: string): string {
  return s.replace(/[^a-z]/g, '');
}

export function tokens(s: string): string[] {
  return s.split(/[^a-z]+/).filter(Boolean);
}
