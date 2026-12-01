import type { Metadata } from 'next';
import { LibraryListPage } from '../../../features/library/LibraryListPage';

export const metadata: Metadata = { title: 'Biblioteca' };

export default function Page() {
  return <LibraryListPage />;
}
