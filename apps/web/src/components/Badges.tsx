import { STATUS_LABELS } from '@energia/knowledge';
import { ROLE_LABELS, type ContentStatus, type Role } from '@energia/shared';
import { ROLE_COLORS, STATUS_COLORS } from '@energia/ui';
import type { CSSProperties, ReactNode } from 'react';

export function ColorBadge({ color, children, title }: { color: string; children: ReactNode; title?: string }) {
  return (
    <span className="status-badge" style={{ color } as CSSProperties} title={title}>
      {children}
    </span>
  );
}

/** Status de conteúdo (missões e documentos) com STATUS_COLORS de @energia/ui. */
export function StatusBadge({ status }: { status: ContentStatus }) {
  return <ColorBadge color={STATUS_COLORS[status]}>{STATUS_LABELS[status]}</ColorBadge>;
}

export function RoleBadge({ role }: { role: Role }) {
  return <ColorBadge color={ROLE_COLORS[role]}>{ROLE_LABELS[role]}</ColorBadge>;
}

export function ActiveBadge({ active }: { active: boolean }) {
  return <ColorBadge color={active ? '#2BB673' : '#6B7A86'}>{active ? 'Ativo' : 'Inativo'}</ColorBadge>;
}
