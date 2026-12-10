import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { AdminLayout } from '@/pages/admin/AdminLayout';
import { AdminPremisesPage } from '@/pages/admin/AdminPremisesPage';
import { PremisesEditPage } from '@/pages/admin/PremisesEditPage';
import { ComingSoonPage } from '@/pages/ComingSoonPage';
import { HomePage } from '@/pages/HomePage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { PilgrimLoginPage } from '@/pages/PilgrimLoginPage';
import { StaffLoginPage } from '@/pages/StaffLoginPage';

export function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route path="book" element={<ComingSoonPage titleKey="nav.book" />} />
        <Route path="donate" element={<ComingSoonPage titleKey="nav.donate" />} />
        <Route path="login" element={<PilgrimLoginPage />} />
        <Route path="staff" element={<StaffLoginPage />} />
        <Route path="admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="premises" replace />} />
          <Route path="premises" element={<AdminPremisesPage />} />
          <Route path="premises/new" element={<PremisesEditPage />} />
          <Route path="premises/:id" element={<PremisesEditPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
