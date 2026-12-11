import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { AdminLayout } from '@/pages/admin/AdminLayout';
import { AdminPremisesPage } from '@/pages/admin/AdminPremisesPage';
import { DeskPage } from '@/pages/desk/DeskPage';
import { PremisesEditPage } from '@/pages/admin/PremisesEditPage';
import { RequireSignIn } from '@/components/auth/RequireSignIn';
import { BookPage } from '@/pages/BookPage';
import { MyBookingsPage } from '@/pages/MyBookingsPage';
import { PassPage } from '@/pages/PassPage';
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
        <Route
          path="book"
          element={
            <RequireSignIn>
              <BookPage />
            </RequireSignIn>
          }
        />
        <Route
          path="my-bookings"
          element={
            <RequireSignIn>
              <MyBookingsPage />
            </RequireSignIn>
          }
        />
        <Route path="pass/:reference" element={<PassPage />} />
        <Route path="donate" element={<ComingSoonPage titleKey="nav.donate" />} />
        <Route path="login" element={<PilgrimLoginPage />} />
        <Route path="staff" element={<StaffLoginPage />} />
        <Route path="desk" element={<DeskPage />} />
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
