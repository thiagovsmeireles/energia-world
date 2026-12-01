import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AdminApp } from '../../components/shell/AdminApp';

export const metadata: Metadata = { title: 'Painel administrativo' };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminApp>{children}</AdminApp>;
}
