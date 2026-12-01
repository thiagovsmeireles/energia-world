import type { Metadata } from 'next';
import { MissionListPage } from '../../../features/missions/MissionListPage';

export const metadata: Metadata = { title: 'Missões' };

export default function Page() {
  return <MissionListPage />;
}
