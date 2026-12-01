import type { Metadata } from 'next';
import { AssessmentsPage } from '../../../features/assessments/AssessmentsPage';

export const metadata: Metadata = { title: 'Avaliações' };

export default function Page() {
  return <AssessmentsPage />;
}
