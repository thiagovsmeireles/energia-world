import type { Metadata } from 'next';
import { IndicatorsPage } from '../../../features/indicators/IndicatorsPage';

export const metadata: Metadata = { title: 'Indicadores' };

export default function Page() {
  return <IndicatorsPage />;
}
