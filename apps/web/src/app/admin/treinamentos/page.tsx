import type { Metadata } from 'next';
import { TrainingsPage } from '../../../features/trainings/TrainingsPage';

export const metadata: Metadata = { title: 'Treinamentos' };

export default function Page() {
  return <TrainingsPage />;
}
