import type { RegionId, Track } from '@energia/shared';
import { REGION_LABELS } from './labels';

/**
 * Textos de apresentação do portal, extraídos dos requisitos do produto
 * (docs/product/MASTER_PROMPT.md §5 e §7 e docs/game-design/GDD.md §3).
 * Sem parâmetros elétricos ou procedimentos operacionais.
 */
export const REGION_SUMMARIES: { id: RegionId; name: string; order: number; summary: string; accent: string }[] = [
  { id: 'vila', name: REGION_LABELS.vila, order: 1, accent: '#5fa35a', summary: 'Área inicial: base operacional, garagem, almoxarifado, centro de treinamento, central de missões e biblioteca técnica.' },
  { id: 'rede', name: REGION_LABELS.rede, order: 2, accent: '#4d8f55', summary: 'Postes, cruzetas, isoladores, condutores, transformadores e diferentes configurações de rede para reconhecer.' },
  { id: 'campo', name: REGION_LABELS.campo, order: 3, accent: '#3e7a4a', summary: 'Estradas, frota da Construtora Energia, equipes de trabalho e ocorrências simuladas.' },
  { id: 'subestacao', name: REGION_LABELS.subestacao, order: 4, accent: '#6b6f6a', summary: 'Equipamentos, diagramas, painéis e sistemas de proteção — ambiente demonstrativo.' },
  { id: 'cidade', name: REGION_LABELS.cidade, order: 5, accent: '#7d8a7a', summary: 'Obras, novas redes e infraestrutura urbana, com missões cooperativas.' },
];

export const TRACK_SUMMARIES: { id: Track; name: string; summary: string }[] = [
  { id: 'LINHA_VIVA', name: 'Linha Viva', summary: 'Conceitos educacionais sobre sistemas energizados, isolamento, requisitos de qualificação e barreiras de controle.' },
  { id: 'LINHA_MORTA', name: 'Linha Morta', summary: 'Planejamento operacional, fluxo conceitual de desenergização segura, sinalização, bloqueio e verificação.' },
];

export const TRACK_NOTE =
  'A escolha de trilha e o nível de XP representam exclusivamente evolução educacional dentro da plataforma e jamais substituem habilitação, qualificação, capacitação formal ou autorização profissional.';

export const PILLARS: { title: string; text: string }[] = [
  { title: 'Missões com decisões', text: 'Missões ramificadas em que cada escolha tem justificativa educativa. Decisões inseguras interrompem a simulação e explicam o risco.' },
  { title: 'Biblioteca técnica', text: 'Central de Conhecimento com fonte identificada, versionamento e fluxo de aprovação antes da publicação.' },
  { title: 'Mundo compartilhado', text: 'Equipes, chat moderado e missões cooperativas em um mundo 2D multiplayer validado pelo servidor.' },
  { title: 'Progresso sem pressa', text: 'XP, níveis e competências dependem da qualidade das decisões — nunca da velocidade.' },
];
