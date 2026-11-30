import type { KnowledgeDoc } from './types';

function norm(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export interface SearchOptions {
  category?: string;
  tag?: string;
  onlyPublished?: boolean;
}

/** Pesquisa textual com pontuação (título > tags > resumo > corpo). */
export function searchDocs(docs: KnowledgeDoc[], query: string, opts: SearchOptions = {}): KnowledgeDoc[] {
  const terms = norm(query).split(/\s+/).filter(Boolean);
  const scored = docs
    .filter((d) => (opts.onlyPublished ? d.status === 'PUBLICADO' : true))
    .filter((d) => (opts.category ? d.category === opts.category : true))
    .filter((d) => (opts.tag ? d.tags.map(norm).includes(norm(opts.tag)) : true))
    .map((d) => {
      if (!terms.length) return { d, s: 1 };
      const t = norm(d.title), g = norm(d.tags.join(' ')), su = norm(d.summary), b = norm(d.body);
      let s = 0;
      for (const term of terms) {
        const hit = (t.includes(term) ? 5 : 0) + (g.includes(term) ? 3 : 0) + (su.includes(term) ? 2 : 0) + (b.includes(term) ? 1 : 0);
        if (hit === 0) return { d, s: 0 };
        s += hit;
      }
      return { d, s };
    })
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.d.title.localeCompare(b.d.title));
  return scored.map((x) => x.d);
}
