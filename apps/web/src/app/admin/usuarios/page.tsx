import type { Metadata } from 'next';
import { UsersPage } from '../../../features/users/UsersPage';

export const metadata: Metadata = { title: 'Usuários e colaboradores' };

export default function Page() {
  return <UsersPage />;
}
