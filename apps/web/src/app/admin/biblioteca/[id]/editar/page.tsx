import type { Metadata } from 'next';
import { DocEditorPage } from '../../../../../features/library/DocEditorPage';

export const metadata: Metadata = { title: 'Editar documento' };

export default function Page() {
  return <DocEditorPage />;
}
