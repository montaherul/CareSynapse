import { Navigate, Route, Routes } from 'react-router-dom';
import AppShell from './components/AppShell.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import HospitalReferral from './pages/HospitalReferral.jsx';
import Landing from './pages/Landing.jsx';
import Login from './pages/Login.jsx';

function PhasePlaceholder({ label }) {
  return (
    <AppShell>
      <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-semibold">{label}</h1>
        <p className="mt-3 max-w-2xl text-slate-600">
          This workspace is ready for the authenticated role flow. The page implementation is scheduled for a later phase.
        </p>
      </section>
    </AppShell>
  );
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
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
            <PhasePlaceholder label="Driver Portal" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <ProtectedRoute roles={['admin']}>
            <PhasePlaceholder label="Admin Dashboard" />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
