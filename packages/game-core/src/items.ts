export interface ItemDef {
  id: string;
  name: string;
  description: string;
  icon: string; // chave de ícone gerado
  category: 'ferramenta' | 'documento' | 'epi' | 'material';
}

export const ITEMS: ItemDef[] = [
  { id: 'prancheta', name: 'Prancheta de inspeção', description: 'Registro de observações nas missões.', icon: 'it_prancheta', category: 'ferramenta' },
  { id: 'radio', name: 'Rádio de comunicação', description: 'Comunicação com a equipe (ilustrativo).', icon: 'it_radio', category: 'ferramenta' },
  { id: 'lanterna', name: 'Lanterna', description: 'Iluminação em ambientes escuros.', icon: 'it_lanterna', category: 'ferramenta' },
  { id: 'kit_sinalizacao', name: 'Kit de sinalização', description: 'Cones e fitas para isolar áreas no jogo.', icon: 'it_cone', category: 'ferramenta' },
  { id: 'cracha', name: 'Crachá Construtora Energia', description: 'Identificação do colaborador no jogo.', icon: 'it_cracha', category: 'documento' },
  { id: 'luvas', name: 'Luvas (ilustrativas)', description: 'EPI ilustrativo. Especificação real conforme SESMT.', icon: 'it_luva', category: 'epi' },
  { id: 'oculos', name: 'Óculos de proteção (ilustrativos)', description: 'EPI ilustrativo.', icon: 'it_oculos', category: 'epi' },
  { id: 'os_demo', name: 'OS-DEMO-027', description: 'Ordem de serviço fictícia da missão de divergência.', icon: 'it_doc', category: 'documento' },
];

export const STARTER_INVENTORY = [
  { itemId: 'cracha', qty: 1 },
  { itemId: 'prancheta', qty: 1 },
];

/** Itens entregues pelo almoxarifado (uma vez). */
export const ALMOX_KIT = [
  { itemId: 'radio', qty: 1 },
  { itemId: 'lanterna', qty: 1 },
  { itemId: 'kit_sinalizacao', qty: 1 },
  { itemId: 'luvas', qty: 1 },
  { itemId: 'oculos', qty: 1 },
];

export function addItems(inv: { itemId: string; qty: number }[], items: { itemId: string; qty: number }[]) {
  const out = inv.map((i) => ({ ...i }));
  for (const it of items) {
    if (!ITEMS.some((d) => d.id === it.itemId)) throw new Error(`Item desconhecido: ${it.itemId}`);
    const ex = out.find((i) => i.itemId === it.itemId);
    if (ex) ex.qty += it.qty; else out.push({ ...it });
  }
  return out;
}

export function getItem(id: string) {
  return ITEMS.find((i) => i.id === id);
}
