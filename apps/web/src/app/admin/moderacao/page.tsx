import type { Metadata } from 'next';
import { ModerationPage } from '../../../features/moderation/ModerationPage';

export const metadata: Metadata = { title: 'Moderação' };

export default function Page() {
  return <ModerationPage />;
}
