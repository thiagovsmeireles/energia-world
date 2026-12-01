import type { Metadata } from 'next';
import { DocEditorPage } from '../../../../features/library/DocEditorPage';

export const metadata: Metadata = { title: 'Novo documento' };

export default function Page() {
  return <DocEditorPage />;
}
