
import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import DriverPortal from './pages/DriverPortal.jsx';
import DoctorDashboard from './pages/DoctorDashboard.jsx';
import HospitalReferral from './pages/HospitalReferral.jsx';
import HomePage from './pages/HomePage.jsx';
import AuthPage from './pages/AuthPage.jsx';
import { useSession } from './context/SessionContext.jsx';
import Landing from './pages/Landing.jsx';
import CareAssistant from './components/CareAssistant.jsx';
export default function AppRoutes() {
  const { user } = useSession();

  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<AuthPage />} />
      <Route path="/auth" element={<AuthPage />} />

      <Route
        path="/home"
        element={
          <ProtectedRoute roles={['patient']}>
  <>
    <HomePage user={user} />
    <CareAssistant />
  </>
</ProtectedRoute>
        }
      />

      <Route
        path="/doctor"
        element={
          <ProtectedRoute roles={['doctor']}>
            <DoctorDashboard user={user} />
          </ProtectedRoute>
        }
      />

      <Route
        path="/referral"
        element={
          <ProtectedRoute roles={['patient', 'doctor']}>
            <HospitalReferral />
          </ProtectedRoute>
        }
      />

      <Route
        path="/driver"
        element={
          <ProtectedRoute roles={['driver']}>
            <DriverPortal />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin"
        element={
          <ProtectedRoute roles={['admin']}>
            <AdminDashboard />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
