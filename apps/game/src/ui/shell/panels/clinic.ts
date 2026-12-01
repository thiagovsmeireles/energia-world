import { getNpc } from '@energia/game-core';
import { generateCharacterFrame } from '../../../art/character/draw';
import { npcAppearance } from '../../../art/npcs';
import { audio } from '../../../audio/AudioService';
import { vitals } from '../../../core/vitals';
import { Modal, button, clearNode, el, toast } from '../dom';
import { pixelIcon } from '../pixelIcons';
import { openSnacksModal } from './snacks';

const HEALTH_TIPS = [
  'Hidratação em campo: beba água regularmente ao longo do turno, mesmo antes de sentir sede.',
  'Pausas ativas e alongamento reduzem fadiga muscular ao trabalhar em altura ou movimentar materiais.',
  'PCMSO e ASO em dia garantem que você está apto para as atividades previstas na sua função.',
  'Dor de cabeça, tontura ou cansaço intenso? Comunique a equipe e faça avaliação médica imediatamente.',
  'Ergonomia no pátio: divida peso com colegas ou use o guindauto para peças pesadas.',
];

/** Atendimento ocupacional no Consultório Médico com a Dra. Bel (NPC em pixel art). */
export function openClinicBelModal(root: HTMLElement): Modal {
  const modal = new Modal(root, {
    title: 'Consultório Médico — Dra. Bel',
    eyebrow: 'Saúde Ocupacional · Vila Energia',
    subtitle: 'Médica do Trabalho responsável pelo bem-estar, curativos e prevenção da equipe.',
    autoFocus: 'close',
  });

  let tipIndex = 0;
  const stage = el('div', { class: 'ew-form' });
  modal.body.append(stage);

  const makePortrait = (): HTMLCanvasElement => {
    const bel = getNpc('bel');
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 48;
    if (!bel) return c;
    const raster = generateCharacterFrame(npcAppearance(bel), 'down', 'idle', 0);
    const ctx = c.getContext('2d');
    if (ctx) {
      const img = ctx.createImageData(raster.width, raster.height);
      img.data.set(raster.data);
      ctx.putImageData(img, 0, 0);
    }
    return c;
  };

  const render = () => {
    clearNode(stage);
    const snap = vitals.snapshot();

    const hero = el('div', { class: 'ew-clinic-hero' });
    const portraitBox = el('div', { class: 'ew-clinic-portrait' }, makePortrait());
    const right = el('div', { class: 'ew-form' });
    right.append(
      el('div', { class: 'ew-clinic-quote', text: HEALTH_TIPS[tipIndex]! }),
      el('p', {
        class: 'ew-small ew-muted',
        text: 'Conteúdo educativo de apoio — em emergências reais acione imediatamente os serviços médicos e o SESMT.',
      }),
    );
    hero.append(portraitBox, right);

    const bars = el('div', { class: 'ew-clinic-bars' });
    const hpBarFill = el('i');
    hpBarFill.style.width = `${snap.hp}%`;
    hpBarFill.style.background = 'linear-gradient(90deg, #d93c3c, #ff6f6f)';
    const hungerBarFill = el('i');
    hungerBarFill.style.width = `${snap.hunger}%`;
    hungerBarFill.style.background = 'linear-gradient(90deg, #d9821f, #f5c74e)';

    bars.append(
      el(
        'div',
        { class: 'ew-clinic-stat' },
        el(
          'div',
          { class: 'ew-clinic-stat-head' },
          el('span', {}, pixelIcon('heart', 14), document.createTextNode(' Vida (HP)')),
          el('span', { text: `${snap.hp}/${snap.maxHp}` }),
        ),
        el('div', { class: 'ew-clinic-bar' }, hpBarFill),
      ),
      el(
        'div',
        { class: 'ew-clinic-stat' },
        el(
          'div',
          { class: 'ew-clinic-stat-head' },
          el('span', {}, pixelIcon('food', 14), document.createTextNode(' Alimentação')),
          el('span', { text: `${snap.hunger}/${snap.maxHunger}` }),
        ),
        el('div', { class: 'ew-clinic-bar' }, hungerBarFill),
      ),
    );

    const actions = el('div', { class: 'ew-clinic-actions' });

    const healBtn = button(
      snap.hp < snap.maxHp ? 'Consulta e Curativo (Vida 100%)' : 'Check-up concluído (Vida 100%)',
      () => {
        vitals.heal(100, 'Atendimento da Dra. Bel');
        audio.play('heal');
        toast('Dra. Bel concluiu o curativo: Vida em 100%!', 'success');
        render();
      },
      { class: 'ew-btn--green' },
    );

    const kitBtn = button('Hidratar + Repor Kit de Lanches', () => {
      vitals.eatFree('agua');
      vitals.eatFree('fruta');
      vitals.restockStarterSnacks();
      audio.play('eat');
      toast('Hidratação feita e lanches reabastecidos na mochila!', 'success');
      render();
    }, { class: 'ew-btn--primary' });

    const tipBtn = button('Próxima dica de Medicina do Trabalho', () => {
      tipIndex = (tipIndex + 1) % HEALTH_TIPS.length;
      audio.play('ui');
      render();
    }, { class: 'ew-btn--ghost' });

    actions.append(healBtn, kitBtn, tipBtn);
    stage.append(hero, bars, actions);
  };

  render();
  modal.footer.append(
    button('Abrir mochila de lanches', () => {
      modal.close();
      openSnacksModal(root);
    }, { class: 'ew-btn--ghost' }),
    button('Fechar', () => modal.close(), { class: 'ew-btn--primary' }),
  );
  return modal;
}
