import { findPoleDefect, type PoleDefectSpec } from '@energia/game-core';
import { findMaterialGuide, findStructureGuide, type MaterialDrawingKind } from '@energia/knowledge';
import type { RegionId } from '@energia/shared';
import { audio } from '../../../audio/AudioService';
import { gameApi } from '../../../core/gameApi';
import {
  isPoleInspected,
  isPoleRepaired,
  maintenanceSummary,
  markPoleInspected,
  markPoleRepaired,
} from '../../../core/poleMaintenance';
import { vitals } from '../../../core/vitals';
import { Modal, button, clearNode, el, toast } from '../dom';
import {
  renderGameStructurePreviewSvg,
  renderMaterialSvg,
  renderStructureBlueprintSvg,
} from '../technicalDrawings';
import { openLibrary } from './library';

export interface PoleInspectPayload {
  poleId: string;
  poleCode: string;
  structureCode: string;
  region: RegionId;
  voltage: string;
  circuit: string;
  poleSpec: string;
  defectId?: string;
  notes?: string;
  label: string;
}

type PoleTab = 'ficha' | 'manutencao';

/** Modal técnico e jogável para inspecionar qualquer poste do mapa e executar manutenção corretiva em 4 etapas. */
export function openPoleMaintenanceModal(root: HTMLElement, info: PoleInspectPayload): Modal {
  const strGuide = findStructureGuide(info.structureCode);
  const defect = findPoleDefect(info.defectId);
  const initialDefectActive = Boolean(defect && !isPoleRepaired(info.poleId));

  const modal = new Modal(root, {
    title: `Poste ${info.poleCode} · Estrutura ${info.structureCode}`,
    eyebrow: initialDefectActive ? 'Ocorrência ativa · Manutenção em campo' : 'Cadastro Técnico & Inspeção de Poste',
    subtitle: `${info.voltage} · ${info.circuit} · ${info.poleSpec}`,
    wide: true,
    className: 'ew-modal--pole',
  });

  let activeTab: PoleTab = initialDefectActive ? 'manutencao' : 'ficha';
  let safetyOk = false;
  let safetyMsg: { ok: boolean; text: string } | null = null;
  let diagOk = false;
  let diagMsg: { ok: boolean; text: string } | null = null;
  let materialOk = false;
  let materialMsg: { ok: boolean; text: string } | null = null;
  const checkedItems = new Set<number>();

  const tabs = el('div', { class: 'ew-codex-tabs', role: 'tablist', ariaLabel: 'Seções do poste' });
  const stage = el('div', { class: 'ew-pole-stage', role: 'tabpanel' });

  const renderFicha = () => {
    clearNode(stage);
    const repaired = isPoleRepaired(info.poleId);
    const inspected = isPoleInspected(info.poleId);

    const statusBar = el(
      'div',
      { class: 'ew-pole-status-row' },
      el('span', { class: 'ew-codex-code', text: `POSTE ${info.poleCode}` }),
      el('span', { class: 'ew-codex-region-chip', text: `${info.structureCode} · ${info.voltage}` }),
      el('span', {
        class: `ew-pill ${defect && !repaired ? 'ew-pill--warn' : 'ew-pill--ok'}`,
        text: defect && !repaired ? `Ocorrência: ${defect.severity}` : repaired ? 'Normalizado ✓' : inspected ? 'Inspecionado ✓' : 'Operação normal',
      }),
    );

    const specs = el(
      'div',
      { class: 'ew-codex-specs' },
      el('div', { class: 'ew-codex-spec' }, el('span', { text: 'Estrutura Padrão' }), el('strong', { text: strGuide?.title ?? info.structureCode })),
      el('div', { class: 'ew-codex-spec' }, el('span', { text: 'Tensão / Circuito' }), el('strong', { text: `${info.voltage} · ${info.circuit}` })),
      el('div', { class: 'ew-codex-spec' }, el('span', { text: 'Poste DT / Esforço' }), el('strong', { text: info.poleSpec })),
      el('div', { class: 'ew-codex-spec' }, el('span', { text: 'Observação' }), el('strong', { text: info.notes ?? strGuide?.whenToUse ?? 'Estrutura padrão da rede aérea.' })),
    );

    stage.append(statusBar, specs);

    if (strGuide) {
      const visualGrid = el('div', { class: 'ew-codex-visual-grid' });
      visualGrid.append(
        el('div', { class: 'ew-codex-blueprint' }, renderStructureBlueprintSvg(strGuide)),
        el(
          'div',
          { class: 'ew-codex-game-preview' },
          renderGameStructurePreviewSvg(strGuide),
          el('div', { class: 'ew-codex-game-caption' }, el('strong', { text: `Modelo Exato em Campo · ${strGuide.code}` }), el('p', { text: strGuide.gameVisual })),
        ),
      );
      stage.append(visualGrid);

      const matStrip = el('div', { class: 'ew-pole-mat-strip' });
      for (const item of strGuide.materials.slice(0, 6)) {
        const mat = findMaterialGuide(item.materialId);
        if (!mat) continue;
        matStrip.append(
          el(
            'div',
            { class: 'ew-pole-mat-pill' },
            renderMaterialSvg(mat.drawingKind, 'thumb'),
            el('div', {}, el('strong', { text: mat.shortName }), el('span', { text: `${item.qtyHint} · ${mat.code}` })),
          ),
        );
      }
      stage.append(matStrip);
    }
  };

  const renderDefectWorkflow = (d: PoleDefectSpec) => {
    const doneSteps = (safetyOk ? 1 : 0) + (diagOk ? 1 : 0) + (materialOk ? 1 : 0) + (checkedItems.size >= d.verificationChecklist.length ? 1 : 0);

    stage.append(
      el(
        'div',
        { class: 'ew-pole-defect-banner' },
        el('div', { class: 'ew-codex-hero-label', text: `Ocorrência ${d.severity} · Progresso ${doneSteps}/4 etapas` }),
        el('h4', { text: d.title }),
        el('p', { text: d.symptom }),
      ),
    );

    // Etapa 1: Segurança & APR
    const s1 = el('div', { class: `ew-pole-step ${safetyOk ? 'ew-pole-step--done' : ''}` });
    s1.append(
      el('div', { class: 'ew-pole-step-head' }, el('span', { class: 'ew-codex-num', text: '01' }), el('strong', { text: `Segurança & APR: ${d.safetyQuestion}` })),
    );
    const s1Choices = el('div', { class: 'ew-choice-list' });
    d.safetyOptions.forEach((opt) => {
      const b = el('button', { class: 'ew-choice', type: 'button', text: opt.text });
      b.disabled = safetyOk;
      b.addEventListener('click', () => {
        if (opt.correct) {
          safetyOk = true;
          safetyMsg = { ok: true, text: opt.feedback };
          audio.play('interact');
        } else {
          safetyMsg = { ok: false, text: opt.feedback };
          audio.play('error');
          vitals.damage(6, `Conduta insegura no poste ${info.poleCode}`, performance.now());
        }
        render();
      });
      s1Choices.append(b);
    });
    s1.append(s1Choices);
    if (safetyMsg) {
      s1.append(el('div', { class: safetyMsg.ok ? 'ew-feedback' : 'ew-feedback ew-feedback--bad' }, el('p', { text: safetyMsg.text })));
    }
    stage.append(s1);

    // Etapa 2: Diagnóstico Técnico
    const s2 = el('div', { class: `ew-pole-step ${diagOk ? 'ew-pole-step--done' : ''}` });
    s2.append(
      el('div', { class: 'ew-pole-step-head' }, el('span', { class: 'ew-codex-num', text: '02' }), el('strong', { text: `Diagnóstico: ${d.diagnosisQuestion}` })),
    );
    const s2Choices = el('div', { class: 'ew-choice-list' });
    d.diagnosisOptions.forEach((opt) => {
      const b = el('button', { class: 'ew-choice', type: 'button', text: opt.text });
      b.disabled = !safetyOk || diagOk;
      b.addEventListener('click', () => {
        if (opt.correct) {
          diagOk = true;
          diagMsg = { ok: true, text: opt.feedback };
          audio.play('interact');
        } else {
          diagMsg = { ok: false, text: opt.feedback };
          audio.play('error');
        }
        render();
      });
      s2Choices.append(b);
    });
    s2.append(s2Choices);
    if (diagMsg) {
      s2.append(el('div', { class: diagMsg.ok ? 'ew-feedback' : 'ew-feedback ew-feedback--bad' }, el('p', { text: diagMsg.text })));
    }
    stage.append(s2);

    // Etapa 3: Seleção de Material (com desenho técnico SVG)
    const s3 = el('div', { class: `ew-pole-step ${materialOk ? 'ew-pole-step--done' : ''}` });
    s3.append(
      el('div', { class: 'ew-pole-step-head' }, el('span', { class: 'ew-codex-num', text: '03' }), el('strong', { text: 'Retirada no caminhão/almoxarifado: escolha a peça correta para o reparo' })),
    );
    const pickGrid = el('div', { class: 'ew-pole-material-picks' });
    d.materialChoices.forEach((matId) => {
      const mat = findMaterialGuide(matId);
      if (!mat) return;
      const btn = el(
        'button',
        { class: 'ew-pole-pick-btn', type: 'button', dataset: { materialPick: matId } },
        renderMaterialSvg(mat.drawingKind as MaterialDrawingKind, 'thumb'),
        el('div', {}, el('strong', { text: mat.shortName }), el('span', { text: mat.code })),
      );
      btn.disabled = !diagOk || materialOk;
      if (materialOk && matId === d.requiredMaterialId) btn.setAttribute('aria-pressed', 'true');
      btn.addEventListener('click', () => {
        if (matId === d.requiredMaterialId) {
          materialOk = true;
          materialMsg = { ok: true, text: `Peça correta selecionada: ${mat.name}!` };
          audio.play('interact');
        } else {
          materialMsg = { ok: false, text: `${mat.shortName} não corrige esta ocorrência. Observe o sintoma e a estrutura ${info.structureCode}.` };
          audio.play('error');
        }
        render();
      });
      pickGrid.append(btn);
    });
    s3.append(pickGrid);
    if (materialMsg) {
      s3.append(el('div', { class: materialMsg.ok ? 'ew-feedback' : 'ew-feedback ew-feedback--bad' }, el('p', { text: materialMsg.text })));
    }
    stage.append(s3);

    // Etapa 4: Conferência e liberação
    const s4 = el('div', { class: 'ew-pole-step' });
    s4.append(
      el('div', { class: 'ew-pole-step-head' }, el('span', { class: 'ew-codex-num', text: '04' }), el('strong', { text: 'Conferência técnica antes de normalizar o circuito' })),
    );
    const checkGrid = el('div', { class: 'ew-codex-field-grid' });
    d.verificationChecklist.forEach((item, idx) => {
      const done = checkedItems.has(idx);
      const card = el(
        'button',
        { class: 'ew-codex-field-card', type: 'button', dataset: { poleCheck: String(idx) } },
        el('span', { class: 'ew-codex-checkbox', text: done ? '✓' : '' }),
        el('div', {}, el('h4', { text: item.title }), el('p', { text: item.detail })),
      );
      card.disabled = !materialOk;
      card.setAttribute('aria-pressed', String(done));
      card.addEventListener('click', () => {
        if (checkedItems.has(idx)) checkedItems.delete(idx);
        else checkedItems.add(idx);
        render();
      });
      checkGrid.append(card);
    });

    const readyToFinish = safetyOk && diagOk && materialOk && checkedItems.size >= d.verificationChecklist.length;
    const finishBtn = button(
      '✓ Concluir Manutenção e Normalizar Poste',
      () => {
        markPoleRepaired(info.poleId, info.poleCode, d.id);
        audio.play('success');
        gameApi.getWorld()?.playAnim('celebrate', 1200);
        const sum = maintenanceSummary();
        toast(`Manutenção concluída no poste ${info.poleCode}! (${sum.repaired} reparo(s) registrado(s))`, 'success');
        render();
      },
      { class: 'ew-btn--green', disabled: !readyToFinish },
    );
    finishBtn.dataset.poleComplete = '1';
    s4.append(checkGrid, el('div', { class: 'ew-pole-finish-row' }, finishBtn));
    stage.append(s4);
  };

  const renderManutencao = () => {
    clearNode(stage);
    const repaired = isPoleRepaired(info.poleId);
    const inspected = isPoleInspected(info.poleId);

    if (defect && !repaired) {
      renderDefectWorkflow(defect);
      return;
    }

    const doneBanner = el(
      'div',
      { class: 'ew-feedback' },
      el('strong', { text: repaired ? `Poste ${info.poleCode} normalizado!` : `Poste ${info.poleCode} sem ocorrências críticas` }),
      el('p', {
        text: repaired
          ? 'A manutenção corretiva foi concluída e verificada. Você pode revisar a inspeção preventiva abaixo.'
          : 'Estrutura operando normalmente. Realize o checklist preventivo para registrar a inspeção em campo.',
      }),
    );
    stage.append(doneBanner);

    const inspectItems = strGuide?.fieldInspection ?? [
      { title: 'Integridade do poste e ferragens', detail: 'Conferir verticalidade, sela, cintas e ausência de corrosão.' },
      { title: 'Isoladores e conexões', detail: 'Verificar ausência de trincas, descargas e aquecimento.' },
    ];
    const checkGrid = el('div', { class: 'ew-codex-field-grid' });
    inspectItems.forEach((fp, idx) => {
      const done = checkedItems.has(idx);
      const card = el(
        'button',
        { class: 'ew-codex-field-card', type: 'button' },
        el('span', { class: 'ew-codex-checkbox', text: done ? '✓' : '' }),
        el('div', {}, el('h4', { text: fp.title }), el('p', { text: fp.detail })),
      );
      card.setAttribute('aria-pressed', String(done));
      card.addEventListener('click', () => {
        if (checkedItems.has(idx)) checkedItems.delete(idx);
        else checkedItems.add(idx);
        render();
      });
      checkGrid.append(card);
    });

    const saveInspectBtn = button(
      inspected ? '✓ Inspeção Registrada' : 'Registrar Inspeção Preventiva ✓',
      () => {
        markPoleInspected(info.poleId);
        audio.play('success');
        toast(`Inspeção do poste ${info.poleCode} registrada!`, 'success');
        render();
      },
      { class: inspected ? 'ew-btn--green ew-btn--small' : 'ew-btn--primary ew-btn--small' },
    );

    stage.append(checkGrid, el('div', { class: 'ew-pole-finish-row' }, saveInspectBtn));
  };

  const render = () => {
    clearNode(tabs);
    const repaired = isPoleRepaired(info.poleId);
    const defs: { id: PoleTab; label: string }[] = [
      { id: 'ficha', label: `Ficha & Prancha (${info.structureCode})` },
      {
        id: 'manutencao',
        label: defect && !repaired ? '⚠ Executar Manutenção' : '✓ Inspeção & Status',
      },
    ];
    for (const def of defs) {
      const btn = el('button', {
        class: 'ew-codex-tab',
        type: 'button',
        role: 'tab',
        text: def.label,
        dataset: { poleTab: def.id },
      });
      btn.setAttribute('aria-selected', String(activeTab === def.id));
      btn.addEventListener('click', () => {
        activeTab = def.id;
        render();
      });
      tabs.append(btn);
    }

    if (activeTab === 'ficha') renderFicha();
    else renderManutencao();
  };

  modal.body.append(tabs, stage);
  modal.footer.append(
    button(`📚 Estudar ${info.structureCode} na Biblioteca`, () => {
      modal.close();
      openLibrary(root, { initialDocId: strGuide?.docId });
    }, { class: 'ew-btn--ghost ew-btn--small' }),
    button('Fechar', () => modal.close(), { class: 'ew-btn--primary ew-btn--small' }),
  );

  render();
  return modal;
}
