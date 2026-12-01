import type { Metadata } from 'next';
import { MissionEditorPage } from '../../../../features/missions/MissionEditorPage';

export const metadata: Metadata = { title: 'Editor de missão' };

export default function Page() {
  return <MissionEditorPage />;
}
