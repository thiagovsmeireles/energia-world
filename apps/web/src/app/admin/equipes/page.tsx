import type { Metadata } from 'next';
import { TeamsPage } from '../../../features/teams/TeamsPage';

export const metadata: Metadata = { title: 'Equipes' };

export default function Page() {
  return <TeamsPage />;
}
