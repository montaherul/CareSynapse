import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import SmoothScroll from './components/SmoothScroll'
import AuthPage from './pages/AuthPage'
import HomePage from './pages/HomePage'
import CareAssistant from './components/CareAssistant'


function ProtectedHome() {
  const user = localStorage.getItem('caresynapse_user')
  const token = localStorage.getItem('caresynapse_token')
  if (!user || !token) {
    return <Navigate to="/" replace />
  }
    return (
    <>
      <HomePage />
      <CareAssistant />
    </>
  )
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
