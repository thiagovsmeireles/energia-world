/** Só aceita caminhos internos do painel como destino pós-login (evita redirecionamento aberto). */
export function safeNext(next: string | null | undefined): string {
  if (next && next.startsWith('/admin') && !next.startsWith('//') && !next.includes('\\') && !/^\/admin[^/?#]/.test(next)) return next;
  return '/admin';
}
