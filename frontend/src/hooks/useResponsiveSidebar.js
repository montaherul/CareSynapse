import { useEffect, useState } from 'react'

const DESKTOP_QUERY = '(min-width: 1024px)'

function matchesDesktopQuery() {
  return typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(DESKTOP_QUERY).matches
}

export default function useResponsiveSidebar() {
  const [isDesktop, setIsDesktop] = useState(matchesDesktopQuery)
  const [sidebarOpen, setSidebarOpen] = useState(matchesDesktopQuery)

  useEffect(() => {
    const mediaQuery = window.matchMedia(DESKTOP_QUERY)
    const handleViewportChange = (event) => {
      setIsDesktop(event.matches)
      setSidebarOpen(event.matches)
    }

    mediaQuery.addEventListener('change', handleViewportChange)
    return () => mediaQuery.removeEventListener('change', handleViewportChange)
  }, [])

  return { isDesktop, sidebarOpen, setSidebarOpen }
}
