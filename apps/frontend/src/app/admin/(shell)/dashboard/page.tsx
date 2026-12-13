import type { Metadata } from 'next';
import { AdminDashboard } from '@/components/admin/AdminDashboard';

export const metadata: Metadata = {
  title: 'Dashboard',
  description: 'Store overview for Elegance Shawls staff.',
};

export default function AdminDashboardPage() {
  return <AdminDashboard />;
}
