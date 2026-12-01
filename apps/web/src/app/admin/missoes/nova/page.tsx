import type { Metadata } from 'next';
import { MissionEditorPage } from '../../../../features/missions/MissionEditorPage';

export const metadata: Metadata = { title: 'Nova missão' };

export default function Page() {
  return <MissionEditorPage />;
}
