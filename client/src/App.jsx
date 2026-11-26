import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { ProtectedRoute } from './components/ProtectedRoute/ProtectedRoute.jsx';
import { PublicLayout } from './layouts/PublicLayout/PublicLayout.jsx';
import { StaffLayout } from './layouts/StaffLayout/StaffLayout.jsx';

import { HomePage } from './pages/public/HomePage/HomePage.jsx';
import { PricingPage } from './pages/public/PricingPage/PricingPage.jsx';
import { EquipmentPage } from './pages/public/EquipmentPage/EquipmentPage.jsx';
import { ProductsPage } from './pages/public/ProductsPage/ProductsPage.jsx';
import { AnnouncementsPage } from './pages/public/AnnouncementsPage/AnnouncementsPage.jsx';
import { AnnouncementDetailPage } from './pages/public/AnnouncementDetailPage/AnnouncementDetailPage.jsx';

import { LoginPage } from './pages/auth/LoginPage/LoginPage.jsx';
import { RegisterQrPage } from './pages/auth/RegisterQrPage/RegisterQrPage.jsx';
import { ForceChangePasswordPage } from './pages/auth/ForceChangePasswordPage/ForceChangePasswordPage.jsx';

import { ClientPortalPage } from './pages/client/ClientPortalPage/ClientPortalPage.jsx';
import { AttendantPage } from './pages/attendant/AttendantPage/AttendantPage.jsx';

import { AdminDashboard } from './pages/admin/AdminDashboard/AdminDashboard.jsx';
import { AdminClients } from './pages/admin/AdminClients/AdminClients.jsx';
import { AdminClientDetail } from './pages/admin/AdminClientDetail/AdminClientDetail.jsx';
import { AdminStaff } from './pages/admin/AdminStaff/AdminStaff.jsx';
import { AdminCoaches } from './pages/admin/AdminCoaches/AdminCoaches.jsx';
import { AdminEquipment } from './pages/admin/AdminEquipment/AdminEquipment.jsx';
import { AdminEquipmentDetail } from './pages/admin/AdminEquipmentDetail/AdminEquipmentDetail.jsx';
import { AdminInventory } from './pages/admin/AdminInventory/AdminInventory.jsx';
import { AdminInventoryDetail } from './pages/admin/AdminInventoryDetail/AdminInventoryDetail.jsx';
import { AdminAnnouncements } from './pages/admin/AdminAnnouncements/AdminAnnouncements.jsx';
import { AdminLogs } from './pages/admin/AdminLogs/AdminLogs.jsx';
import { AdminReports } from './pages/admin/AdminReports/AdminReports.jsx';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Website Routes */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/equipment" element={<EquipmentPage />} />
            <Route path="/products" element={<ProductsPage />} />
            <Route path="/announcements" element={<AnnouncementsPage />} />
            <Route path="/announcements/:id" element={<AnnouncementDetailPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterQrPage />} />
          </Route>

          {/* Mandatory First-Login Password Change Gate */}
          <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'ATTENDANT', 'CLIENT']} />}>
            <Route path="/change-password" element={<ForceChangePasswordPage />} />
          </Route>

          {/* Client Portal */}
          <Route element={<ProtectedRoute allowedRoles={['CLIENT']} />}>
            <Route path="/portal" element={<ClientPortalPage />} />
          </Route>

          {/* Gym Attendant Floor Terminal */}
          <Route element={<ProtectedRoute allowedRoles={['ATTENDANT', 'ADMIN']} />}>
            <Route element={<StaffLayout mode="ATTENDANT" />}>
              <Route path="/attendant" element={<AttendantPage />} />
            </Route>
          </Route>

          {/* Admin Panel */}
          <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
            <Route element={<StaffLayout mode="ADMIN" />}>
              <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
              <Route path="/admin/dashboard" element={<AdminDashboard />} />
              <Route path="/admin/attendance" element={<AttendantPage />} />
              <Route path="/admin/clients" element={<AdminClients />} />
              <Route path="/admin/clients/:id" element={<AdminClientDetail />} />
              <Route path="/admin/staff" element={<AdminStaff />} />
              <Route path="/admin/coaches" element={<AdminCoaches />} />
              <Route path="/admin/equipment" element={<AdminEquipment />} />
              <Route path="/admin/equipment/:id" element={<AdminEquipmentDetail />} />
              <Route path="/admin/items" element={<AdminInventory />} />
              <Route path="/admin/items/:id" element={<AdminInventoryDetail />} />
              <Route path="/admin/announcements" element={<AdminAnnouncements />} />
              <Route path="/admin/reports" element={<AdminReports />} />
              <Route path="/admin/logs" element={<AdminLogs />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
