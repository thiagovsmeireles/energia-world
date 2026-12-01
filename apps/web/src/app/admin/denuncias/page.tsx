import type { Metadata } from 'next';
import { ReportsPage } from '../../../features/reports/ReportsPage';

export const metadata: Metadata = { title: 'Denúncias' };

export default function Page() {
  return <ReportsPage />;
}
