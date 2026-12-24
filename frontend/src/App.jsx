import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import SmoothScroll from './components/SmoothScroll'
import AuthPage from './pages/AuthPage'
import HomePage from './pages/HomePage'

function ProtectedHome() {
  const user = localStorage.getItem('caresynapse_user')
  if (!user) {
    return <Navigate to="/" replace />
  }
  return <HomePage />
}

export default function App() {
  return (
    <SmoothScroll>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<AuthPage />} />
          <Route path="/login" element={<AuthPage />} />
          <Route path="/home" element={<ProtectedHome />} />
        </Routes>
      </BrowserRouter>
    </SmoothScroll>
  )
}
