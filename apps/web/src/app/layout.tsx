import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@energia/ui/energia.css';
import '../styles/base.css';
import '../styles/components.css';
import '../styles/shell.css';
import '../styles/portal.css';
import '../styles/editor.css';

export const metadata: Metadata = {
  title: { default: 'ENERGIA WORLD — Construtora Energia', template: '%s · ENERGIA WORLD' },
  description: 'Plataforma 2D multiplayer de aprendizagem técnica e simulação operacional da Construtora Energia.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: '#0B3C5D',
  colorScheme: 'dark',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
