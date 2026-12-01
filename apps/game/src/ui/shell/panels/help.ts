import { CREDITS, SAFETY_DISCLAIMER } from '@energia/shared';
import { Modal, button, el } from '../dom';

const KEYS: [string, string][] = [
  ['W A S D / setas', 'Mover o personagem'],
  ['Shift', 'Correr'],
  ['E', 'Interagir com o que estiver à frente'],
  ['Espaço', 'Abrir o chat'],
  ['M', 'Missões e fases'],
  ['L', 'Biblioteca técnica'],
  ['B', 'Loja de campo'],
  ['P', 'Meu personagem'],
  ['N', 'Ativar ou desativar o áudio'],
  ['Esc', 'Fechar o painel aberto'],
];

/** Ajuda, controles e créditos. Conteúdo estático, seguro para abrir em qualquer cena. */
export function openHelp(root: HTMLElement): Modal {
  const modal = new Modal(root, {
    title: 'Como jogar',
    eyebrow: 'Guia rápido',
    subtitle: 'Um mundo aberto para aprender fazendo — sem pressa e sem atalhos inseguros.',
    wide: true,
    className: 'ew-modal--help',
  });

  const keys = el('div', { class: 'ew-keys' });
  for (const [key, what] of KEYS) {
    const row = el('div', { class: 'ew-key' });
    row.append(el('kbd', { text: key }), el('span', { text: what }));
    keys.append(row);
  }

  modal.body.append(
    el('div', { class: 'ew-card' },
      el('h3', { text: 'Primeiros passos' }),
      el('p', { text: 'Crie uma conta com usuário e senha (não pedimos e-mail), monte seu personagem e escolha um setor. Você começa na Vila Energia com uma missão do seu setor.' }),
      el('p', { text: 'Pode trocar de setor quando quiser: XP, moedas, conquistas e documentos consultados continuam na sua conta.' }),
    ),
    el('h3', { class: 'ew-section-title', text: 'Controles' }),
    keys,
    el('div', { class: 'ew-card' },
      el('h3', { text: 'No mundo' }),
      el('p', { text: 'Siga o marcador da missão, converse com os NPCs e use o botão “?” quando aparecer perto de uma estrutura. A Biblioteca explica materiais, desenhos e procedimentos em linguagem simplificada.' }),
      el('p', { text: 'As missões são validadas pelo servidor. Decisões inseguras interrompem a simulação e não rendem moedas — isso é intencional.' }),
    ),
    el('div', { class: 'ew-card' },
      el('h3', { text: 'Segurança e conteúdo' }),
      el('p', { text: SAFETY_DISCLAIMER }),
      el('p', { class: 'ew-small ew-muted', text: 'Todo o material técnico é demonstrativo e passa por revisão antes de ser publicado. Nada aqui substitui treinamento, norma ou procedimento oficial.' }),
    ),
    el('p', { class: 'ew-small ew-muted', text: `Idealização e desenvolvimento: ${CREDITS.idealizacao} · ${CREDITS.empresa} · ${CREDITS.ano}` }),
  );

  modal.footer.append(button('Entendi', () => modal.close(), { class: 'ew-btn--primary' }));
  return modal;
}
