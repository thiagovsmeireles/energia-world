import type { CharacterAppearance, RegionId } from '@energia/shared';

export interface NpcDef {
  id: string;
  name: string;
  role: string;
  region: RegionId;
  tile: [number, number];
  appearance: Pick<CharacterAppearance, 'skin' | 'hair' | 'hairColor' | 'helmet' | 'uniform' | 'boots'>;
  /** Falas gerais (sem instrução técnica operacional — conteúdo técnico vem da Biblioteca). */
  lines: string[];
  missions: string[];
  unlock?: { missions?: string[]; level?: number };
  lockedLine?: string;
  /** NPC patrulha um pequeno raio */
  wander?: number;
  docs?: string[];
  /** Quando definido, o NPC fica dentro do edifício indicado em vez da área externa. */
  interior?: string;
}

export const NPCS: NpcDef[] = [
  {
    id: 'instrutor', name: 'Instrutora Ana', role: 'Instrutora', region: 'vila', tile: [41, 11],
    appearance: { skin: 2, hair: 3, hairColor: 1, helmet: 2, uniform: 0, boots: 0 },
    lines: ['Aprender com segurança é o objetivo deste mundo.', 'Use a Biblioteca (tecla B) sempre que tiver dúvidas.', 'Lembre: o jogo complementa, mas não substitui o treinamento formal.'],
    missions: ['m01-boas-vindas', 'm05-fundamentos'], docs: ['doc-treinamentos-trilhas'],
  },
  {
    id: 'almoxarife', name: 'Seu Jorge', role: 'Almoxarife', region: 'vila', tile: [49, 31],
    appearance: { skin: 4, hair: 1, hairColor: 3, helmet: 0, uniform: 2, boots: 1 },
    lines: ['Material conferido é serviço bem começado.', 'Divergência? Registra que a gente resolve antes de sair.'],
    missions: ['m03-conferencia-materiais'], wander: 2, docs: ['doc-materiais-almox'],
  },
  {
    id: 'tst', name: 'Renata', role: 'Técnica de segurança', region: 'vila', tile: [31, 16],
    appearance: { skin: 1, hair: 2, hairColor: 0, helmet: 3, uniform: 3, boots: 0 },
    lines: ['Na dúvida, pare e pergunte. Sempre.', 'EPI não é acessório: é parte do trabalho.', 'Condutor caído? Trate como energizado e mantenha distância.'],
    missions: ['m04-riscos-campo'], wander: 3, docs: ['doc-seg-epi', 'doc-seg-direito-recusa'],
  },
  {
    id: 'supervisor', name: 'Helena', role: 'Supervisora', region: 'vila', tile: [9, 32],
    appearance: { skin: 3, hair: 4, hairColor: 2, helmet: 1, uniform: 1, boots: 1 },
    lines: ['Planejamento é a melhor ferramenta de uma equipe.', 'Na Sala de Supervisão acompanhamos os indicadores de aprendizagem.'],
    missions: ['m07-planejamento-lm', 'm10-subestacao'], unlock: { missions: ['m01-boas-vindas'] }, lockedLine: 'Conclua a missão de boas-vindas com a Instrutora Ana antes.',
  },
  {
    id: 'motorista', name: 'Bruno', role: 'Motorista', region: 'vila', tile: [45, 34],
    appearance: { skin: 0, hair: 0, hairColor: 3, helmet: 0, uniform: 2, boots: 1 },
    lines: ['Os veículos da garagem são do jogo: direção simplificada, sem substituir habilitação.', 'Pressione E perto de um veículo para entrar e sair.'],
    missions: ['m12-comunicacao-ocorrencia'], wander: 2,
  },
  {
    id: 'eletricista_exp', name: 'Célia', role: 'Eletricista experiente', region: 'rede', tile: [24, 14],
    appearance: { skin: 3, hair: 2, hairColor: 1, helmet: 4, uniform: 0, boots: 0 },
    lines: ['Cada componente tem uma função. Conhecer a estrutura é o primeiro passo.', 'Os códigos que aparecem no visualizador são fictícios, viu?'],
    missions: ['m02-reconhecer-estrutura', 'm08-qualificacao-lv'], docs: ['doc-estrutura-componentes'],
  },
  {
    id: 'encarregado', name: 'Marcos', role: 'Encarregado', region: 'campo', tile: [30, 16],
    appearance: { skin: 2, hair: 1, hairColor: 0, helmet: 1, uniform: 1, boots: 1 },
    lines: ['Equipe boa é equipe que conversa.', 'Se a realidade não bate com a OS, a gente para e replaneja.'],
    missions: ['m06-divergencia-os', 'm11-coop-cidade'], wander: 2,
  },
  {
    id: 'aprendiz', name: 'Lucas', role: 'Eletricista aprendiz', region: 'campo', tile: [23, 31],
    appearance: { skin: 1, hair: 3, hairColor: 2, helmet: 2, uniform: 0, boots: 0 },
    lines: ['Ainda estou aprendendo... às vezes fico sem graça de perguntar.', 'A Célia disse que perguntar é sinal de profissionalismo!'],
    missions: [], wander: 3,
  },
  {
    id: 'engenheiro', name: 'Eng. Paulo', role: 'Engenheiro', region: 'cidade', tile: [27, 21],
    appearance: { skin: 4, hair: 4, hairColor: 3, helmet: 0, uniform: 1, boots: 1 },
    lines: ['Projeto e campo precisam conversar.', 'Toda divergência de locação passa pela engenharia.'],
    missions: ['m09-interpretar-projeto'], docs: ['doc-projetos-leitura'],
  },
  {
    id: 'bel', name: 'Dra. Bel', role: 'Médica do Trabalho', region: 'vila', interior: 'consultorio', tile: [7, 4],
    appearance: { skin: 1, hair: 3, hairColor: 1, helmet: 0, uniform: 4, boots: 0 },
    lines: [
      'Oi! Aqui no Consultório cuidamos da saúde ocupacional, hidratação e pausas.',
      'Sentiu cansaço, tontura ou sofreu algum impacto? Pare o serviço e faça uma avaliação.',
      'Lembre de beber água e se alimentar antes de sair para a rede.',
    ],
    missions: [], docs: ['doc-seg-epi', 'doc-seg-direito-recusa'],
  },
];

export function getNpc(id: string) {
  return NPCS.find((n) => n.id === id);
}
