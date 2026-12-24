import { Navigate, Route, Routes } from 'react-router-dom';
import Landing from './pages/Landing.jsx';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
