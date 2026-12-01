import type { Metadata } from 'next';
import { DocDetailPage } from '../../../../features/library/DocDetailPage';

export const metadata: Metadata = { title: 'Documento da biblioteca' };

export default function Page() {
  return <DocDetailPage />;
}
