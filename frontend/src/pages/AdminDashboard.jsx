import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSession } from '../context/SessionContext.jsx'
import useResponsiveSidebar from '../hooks/useResponsiveSidebar.js'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard,
  Users,
  ShieldCheck,
  Ambulance,
  Activity,
  Settings,
  LogOut,
  Bell,
  Search,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  UserCheck,
  Stethoscope,
  Truck,
  Hospital,
  ChevronRight,
  Sliders,
  Menu,
  X,
} from 'lucide-react'

const SIDEBAR_ITEMS = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'users', label: 'User Directory', icon: Users },
  { id: 'approvals', label: 'Approvals & KYC', icon: ShieldCheck },
  { id: 'fleet', label: 'Ambulance Fleet', icon: Ambulance },
  { id: 'logs', label: 'System Logs', icon: Activity },
  { id: 'settings', label: 'Settings', icon: Settings },
]

const TOP_TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'approvals', label: 'KYC Queue', icon: ShieldCheck },
  { id: 'fleet', label: 'Fleet', icon: Ambulance },
]

const INITIAL_USERS = [
  {
    id: 'USR-101',
    name: 'Dr. Samira Noor',
    email: 'doctor@caresynapse.invalid',
    role: 'Doctor',
    status: 'Active',
    joined: '12 Dec 2026',
  },
  {
    id: 'USR-102',
    name: 'Amrin Rahman',
    email: 'patient@caresynapse.invalid',
    role: 'Patient',
    status: 'Active',
    joined: '15 Dec 2026',
  },
  {
    id: 'USR-103',
    name: 'Rafiqul Alam',
    email: 'driver1@caresynapse.invalid',
    role: 'Driver',
    status: 'Active',
    joined: '16 Dec 2026',
  },
  {
    id: 'USR-104',
    name: 'Dr. Tanvir Ahmed',
    email: 'tanvir.med@example.com',
    role: 'Doctor',
    status: 'Pending',
    joined: '24 Dec 2026',
  },
  {
    id: 'USR-105',
    name: 'Kamrul Islam',
    email: 'kamrul.fleet@example.com',
    role: 'Driver',
    status: 'Active',
    joined: '19 Dec 2026',
  },
]

const INITIAL_KYC = [
  {
    id: 'KYC-301',
    name: 'Dr. Tanvir Ahmed',
    role: 'Doctor',
    credential: 'BM&DC Reg #A-84921 · Cardiology',
    submitted: '24 Dec 2026, 04:20 PM',
    status: 'Pending',
  },
  {
    id: 'KYC-302',
    name: 'Sajjad Hossain',
    role: 'Driver',
    credential: 'License DHK-09-44821 · BLS Certified',
    submitted: '24 Dec 2026, 08:05 PM',
    status: 'Pending',
  },
  {
    id: 'KYC-303',
    name: 'Dr. Farhana Kabir',
    role: 'Doctor',
    credential: 'BM&DC Reg #A-77104 · Pediatrics',
    submitted: '23 Dec 2026, 11:30 AM',
    status: 'Approved',
  },
]

const INITIAL_LOGS = [
  {
    id: 'LOG-901',
    time: '02:41 AM',
    actor: 'System',
    action: 'Render backend health check passed (200 OK)',
    level: 'info',
  },
  {
    id: 'LOG-902',
    time: '02:23 AM',
    actor: 'Amrin Rahman',
    action: 'Dispatched ambulance request (Standard AC Transfer → Evercare Hospital)',
    level: 'info',
  },
  {
    id: 'LOG-903',
    time: '01:55 AM',
    actor: 'Admin Portal',
    action: 'Approved KYC credential for Dr. Farhana Kabir',
    level: 'success',
  },
  {
    id: 'LOG-904',
    time: '01:12 AM',
    actor: 'Security',
    action: '2 failed login attempts blocked for unknown IP',
    level: 'warning',
  },
]

const SHARED_TRIPS_KEY = 'caresynapse_live_ambulance_trips'

export default function AdminDashboard({ user = {} }) {
  const navigate = useNavigate()
  const { logout } = useSession() || {}
  const { isDesktop, sidebarOpen, setSidebarOpen } = useResponsiveSidebar()
  const brandFont = { fontFamily: "'Cormorant Garamond', Georgia, serif" }
  const displayFont = { fontFamily: 'var(--font-playfair)' }
  const displayName = user.name || 'Administrator'
  const initials = displayName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const [activeNav, setActiveNav] = useState('overview')
  const [users, setUsers] = useState(INITIAL_USERS)
  const [kycQueue, setKycQueue] = useState(INITIAL_KYC)
  const [logs, setLogs] = useState(INITIAL_LOGS)
  const [userSearch, setUserSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('All')
  const [autoApproveDrivers, setAutoApproveDrivers] = useState(false)
  const [maintenanceMode, setMaintenanceMode] = useState(false)
  const [liveTrips, setLiveTrips] = useState([])
  const closeSidebarOnMobile = () => {
    if (!isDesktop) setSidebarOpen(false)
  }

  useEffect(() => {
    const loadTrips = () => {
      try {
        const saved = localStorage.getItem(SHARED_TRIPS_KEY)
        setLiveTrips(saved ? JSON.parse(saved) : [])
      } catch {
        setLiveTrips([])
      }
    }
    loadTrips()
    window.addEventListener('storage', loadTrips)
    return () => window.removeEventListener('storage', loadTrips)
  }, [])

  const pendingKycCount = kycQueue.filter((k) => k.status === 'Pending').length
  const activeTripCount = liveTrips.filter(
    (t) => t.status !== 'Arrived' && t.status !== 'Cancelled'
  ).length

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const matchRole = roleFilter === 'All' || u.role === roleFilter
      const q = userSearch.trim().toLowerCase()
      const matchQuery =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q)
      return matchRole && matchQuery
    })
  }, [users, userSearch, roleFilter])

  const handleKycDecision = (id, decision) => {
    const item = kycQueue.find((k) => k.id === id)
    setKycQueue((prev) =>
      prev.map((k) => (k.id === id ? { ...k, status: decision } : k))
    )
    if (item) {
      setLogs((prev) => [
        {
          id: `LOG-${Math.floor(910 + Math.random() * 80)}`,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          actor: displayName,
          action: `${decision} KYC for ${item.name} (${item.role})`,
          level: decision === 'Approved' ? 'success' : 'warning',
        },
        ...prev,
      ])
    }
  }

  const toggleUserStatus = (id) => {
    setUsers((prev) =>
      prev.map((u) =>
        u.id === id
          ? { ...u, status: u.status === 'Active' ? 'Suspended' : 'Active' }
          : u
      )
    )
  }

  const handleSignOut = () => {
    localStorage.clear()
    sessionStorage.clear()
    if (typeof logout === 'function') {
      logout()
    }
    window.location.replace('/login')
  }

  return (
    <div className="flex min-h-screen bg-[#F4F1EB] text-[#1E1715]">
      {/* Left Sidebar */}
      {sidebarOpen && !isDesktop && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-[#1E1715]/40 lg:hidden"
        />
      )}
      <aside
        aria-label="Admin navigation"
        data-lenis-prevent
        className={`fixed inset-y-0 left-0 z-50 flex h-dvh w-[270px] max-w-[85vw] shrink-0 flex-col justify-between overflow-x-hidden overflow-y-auto overscroll-contain border-r border-[#E5DFD6] bg-[#FAF8F4] p-6 transition-transform duration-300 lg:sticky lg:top-0 lg:z-auto lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="space-y-8">
          {/* Brand */}
          <div className="flex items-center justify-between gap-3">
            <div className="h-11 w-11 rounded-2xl bg-[#1E1715] flex items-center justify-center text-[#F4F1EB] shadow-sm">
              <ShieldCheck size={22} />
            </div>
            <div>
              <div className="text-xl leading-none" style={brandFont}>
                <span className="font-semibold">Care</span>
                <span className="italic text-[#726F8C]">Synapse</span>
              </div>
              <p className="text-[10px] tracking-[0.1em] uppercase text-[#7D7069] mt-1">
                Admin Console
              </p>
            </div>
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={() => setSidebarOpen(false)}
              className="rounded-full p-2 text-[#4A403B] hover:bg-[#EFEBE3] lg:hidden"
            >
              <X size={18} />
            </button>
          </div>

          {/* Greeting */}
          <div>
            <h1 className="text-3xl font-bold leading-[1.08] text-[#1E1715]" style={displayFont}>
              Welcome back,
              <br />
              <span className="italic font-normal">{displayName}</span>
            </h1>
            <p className="text-[10px] uppercase tracking-[0.08em] text-[#7D7069] mt-2">
              Admin Portal · System Live
            </p>
          </div>

          {/* Nav Links */}
          <nav className="space-y-1.5">
            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon
              const active = activeNav === item.id
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveNav(item.id)
                    closeSidebarOnMobile()
                  }}
                  className={`w-full flex items-center justify-between px-4 py-2.5 rounded-full text-sm transition cursor-pointer ${
                    active
                      ? 'bg-[#8E8BA7] text-white font-medium shadow-sm'
                      : 'text-[#4A403B] hover:bg-[#EFEBE3]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon size={16} />
                    {item.label}
                  </span>
                  {item.id === 'approvals' && pendingKycCount > 0 && (
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                        active ? 'bg-white/25 text-white' : 'bg-[#1E1715] text-[#F4F1EB]'
                      }`}
                    >
                      {pendingKycCount}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>
        </div>

        {/* Bottom Admin Session Card */}
        <div className="mt-8 rounded-3xl bg-[#1E1715] text-[#F4F1EB] p-5 space-y-4">
          <div>
            <p className="text-[10px] uppercase tracking-[0.08em] text-[#C8C5DB]">
              System Status
            </p>
            <p className="font-subhead text-lg mt-1 leading-snug">
              {maintenanceMode ? 'Maintenance mode enabled' : 'All clinical services online'}
            </p>
          </div>
          <div className="flex items-center justify-between gap-2">
            <button
              onClick={() => {
                setActiveNav('approvals')
                closeSidebarOnMobile()
              }}
              className="rounded-full bg-[#8E8BA7] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#7D7A96] transition cursor-pointer"
            >
              Review KYC
            </button>
            <button
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 text-xs text-[#D6CFC9] hover:text-white cursor-pointer"
            >
              <LogOut size={13} />
              Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Curved Espresso Top Navbar */}
        <header className="bg-[#1E1715] text-[#F4F1EB] px-4 lg:px-6 py-3 flex flex-wrap items-center justify-between gap-4 rounded-b-[28px] lg:rounded-bl-none lg:rounded-br-[28px] shadow-sm">
          <button
            type="button"
            aria-label={sidebarOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((open) => !open)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-[#F4F1EB] hover:bg-white/20 lg:hidden"
          >
            {sidebarOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
          <div className="hidden items-center gap-2 lg:flex">
            {TOP_TABS.map((tab) => {
              const Icon = tab.icon
              const active = activeNav === tab.id
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setActiveNav(tab.id)
                    closeSidebarOnMobile()
                  }}
                  className={`relative inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm transition cursor-pointer ${
                    active ? 'text-[#1E1715] font-medium' : 'text-[#D6CFC9] hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="admin-top-pill"
                      transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                      className="absolute inset-0 rounded-full bg-[#F4F1EB]"
                    />
                  )}
                  <Icon size={15} className="relative z-10" />
                  <span className="relative z-10">{tab.label}</span>
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setActiveNav('logs')}
              className="h-9 w-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-[#F4F1EB] transition cursor-pointer"
              title="System Logs"
            >
              <Bell size={16} />
            </button>
            <div className="h-9 w-9 rounded-full bg-[#8E8BA7] flex items-center justify-center text-xs font-semibold text-white">
              {initials}
            </div>
          </div>
        </header>

        {/* Dynamic Page Body */}
        <main className="flex-1 p-6 md:p-8 max-w-6xl w-full mx-auto">
          <AnimatePresence mode="wait">
            {/* OVERVIEW */}
            {activeNav === 'overview' && (
              <motion.div
                key="overview"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-3xl md:text-4xl font-semibold text-[#1E1715]" style={displayFont}>
                      Platform Overview
                    </h2>
                    <p className="text-[11px] uppercase tracking-[0.08em] text-[#6B5F59] mt-1">
                      CareSynapse Operations · Real-Time Snapshot
                    </p>
                  </div>
                  <button
                    onClick={() => setActiveNav('approvals')}
                    className="inline-flex items-center gap-2 rounded-full bg-[#8E8BA7] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#7D7A96] transition cursor-pointer shadow-sm"
                  >
                    <ShieldCheck size={16} />
                    {pendingKycCount} Pending Verification{pendingKycCount === 1 ? '' : 's'}
                  </button>
                </div>

                {/* KPI Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="rounded-3xl bg-white border border-[#E5DFD6] p-6 space-y-2">
                    <div className="flex items-center justify-between text-[#6B5F59]">
                      <span className="text-[11px] uppercase tracking-[0.08em]">Total Users</span>
                      <Users size={16} className="text-[#8E8BA7]" />
                    </div>
                    <p className="text-4xl font-bold text-[#1E1715]" style={displayFont}>
                      {users.length}
                    </p>
                    <p className="text-xs text-[#6B5F59]">Patients, doctors & drivers</p>
                  </div>

                  <div className="rounded-3xl bg-white border border-[#E5DFD6] p-6 space-y-2">
                    <div className="flex items-center justify-between text-[#6B5F59]">
                      <span className="text-[11px] uppercase tracking-[0.08em]">KYC Queue</span>
                      <UserCheck size={16} className="text-[#8E8BA7]" />
                    </div>
                    <p className="text-4xl font-bold text-[#1E1715]" style={displayFont}>
                      {pendingKycCount}
                    </p>
                    <p className="text-xs text-[#6B5F59]">Awaiting admin approval</p>
                  </div>

                  <div className="rounded-3xl bg-white border border-[#E5DFD6] p-6 space-y-2">
                    <div className="flex items-center justify-between text-[#6B5F59]">
                      <span className="text-[11px] uppercase tracking-[0.08em]">Active Trips</span>
                      <Ambulance size={16} className="text-[#8E8BA7]" />
                    </div>
                    <p className="text-4xl font-bold text-[#1E1715]" style={displayFont}>
                      {activeTripCount}
                    </p>
                    <p className="text-xs text-[#6B5F59]">{liveTrips.length} total logged trips</p>
                  </div>

                  <div className="rounded-3xl bg-[#1E1715] text-[#F4F1EB] p-6 space-y-2">
                    <div className="flex items-center justify-between text-[#C8C5DB]">
                      <span className="text-[11px] uppercase tracking-[0.08em]">API Status</span>
                      <Activity size={16} />
                    </div>
                    <p className="text-4xl font-bold" style={displayFont}>
                      {maintenanceMode ? 'Paused' : '99.9%'}
                    </p>
                    <p className="text-xs text-[#D6CFC9]">Render backend connected</p>
                  </div>
                </div>

                {/* Activity & Quick Actions */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2 rounded-3xl bg-white border border-[#E5DFD6] p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-2xl font-semibold text-[#1E1715]" style={displayFont}>
                        Recent System Activity
                      </h3>
                      <button
                        onClick={() => setActiveNav('logs')}
                        className="text-xs font-medium text-[#726F8C] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        View all <ChevronRight size={14} />
                      </button>
                    </div>
                    <div className="space-y-3">
                      {logs.slice(0, 4).map((log) => (
                        <div
                          key={log.id}
                          className="rounded-2xl bg-[#FAF8F4] border border-[#EDE7DD] px-4 py-3 flex items-start justify-between gap-3"
                        >
                          <div className="space-y-0.5">
                            <p className="text-sm text-[#1E1715]">{log.action}</p>
                            <p className="text-xs text-[#7D7069]">
                              {log.actor} · {log.id}
                            </p>
                          </div>
                          <span className="text-[11px] uppercase tracking-wider text-[#6B5F59] shrink-0">
                            {log.time}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-3xl bg-white border border-[#E5DFD6] p-6 space-y-4">
                    <div>
                      <h3 className="text-2xl font-semibold text-[#1E1715]" style={displayFont}>
                        Quick Actions
                      </h3>
                      <p className="text-[10px] uppercase tracking-[0.08em] text-[#7D7069]">
                        Manage Operations
                      </p>
                    </div>

                    <button
                      onClick={() => setActiveNav('approvals')}
                      className="w-full rounded-2xl bg-[#8E8BA7] text-white p-4 text-left hover:bg-[#7D7A96] transition cursor-pointer flex items-center justify-between"
                    >
                      <div>
                        <p className="font-medium text-sm">Verify Doctors & Drivers</p>
                        <p className="text-xs text-white/80 mt-0.5">
                          {pendingKycCount} pending review
                        </p>
                      </div>
                      <ChevronRight size={18} />
                    </button>

                    <button
                      onClick={() => setActiveNav('fleet')}
                      className="w-full rounded-2xl bg-[#1E1715] text-[#F4F1EB] p-4 text-left hover:bg-[#322723] transition cursor-pointer flex items-center justify-between"
                    >
                      <div>
                        <p className="font-medium text-sm">Monitor Ambulance Fleet</p>
                        <p className="text-xs text-[#D6CFC9] mt-0.5">
                          {activeTripCount} active dispatch
                        </p>
                      </div>
                      <ChevronRight size={18} />
                    </button>

                    <button
                      onClick={() => setActiveNav('users')}
                      className="w-full rounded-2xl bg-[#FAF8F4] border border-[#DDD5C9] text-[#1E1715] p-4 text-left hover:bg-[#EFEBE3] transition cursor-pointer flex items-center justify-between"
                    >
                      <div>
                        <p className="font-medium text-sm">Manage User Directory</p>
                        <p className="text-xs text-[#6B5F59] mt-0.5">
                          Search & toggle accounts
                        </p>
                      </div>
                      <ChevronRight size={18} />
                    </button>
                  </div>
                </div>
              </motion.div>
            )}

            {/* USER DIRECTORY */}
            {activeNav === 'users' && (
              <motion.div
                key="users"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-3xl md:text-4xl font-semibold text-[#1E1715]" style={displayFont}>
                      User Directory
                    </h2>
                    <p className="text-[11px] uppercase tracking-[0.08em] text-[#6B5F59] mt-1">
                      {filteredUsers.length} Account(s) Found
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="relative">
                      <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7D7069]" />
                      <input
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder="Search name or email..."
                        className="rounded-full border border-[#DDD5C9] bg-white pl-10 pr-4 py-2 text-sm focus:outline-none focus:border-[#8E8BA7]"
                      />
                    </div>
                    <select
                      value={roleFilter}
                      onChange={(e) => setRoleFilter(e.target.value)}
                      className="rounded-full border border-[#DDD5C9] bg-white px-4 py-2 text-sm focus:outline-none focus:border-[#8E8BA7]"
                    >
                      <option value="All">All Roles</option>
                      <option value="Doctor">Doctor</option>
                      <option value="Patient">Patient</option>
                      <option value="Driver">Driver</option>
                    </select>
                  </div>
                </div>

                <div className="rounded-3xl bg-white border border-[#E5DFD6] overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#FAF8F4] border-b border-[#E5DFD6] text-[11px] uppercase tracking-[0.08em] text-[#6B5F59]">
                      <tr>
                        <th className="px-6 py-4">User</th>
                        <th className="px-6 py-4">Role</th>
                        <th className="px-6 py-4">Joined</th>
                        <th className="px-6 py-4">Status</th>
                        <th className="px-6 py-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEE8DF]">
                      {filteredUsers.map((u) => (
                        <tr key={u.id} className="hover:bg-[#FAF8F4]/70 transition">
                          <td className="px-6 py-4">
                            <p className="font-medium text-[#1E1715]">{u.name}</p>
                            <p className="text-xs text-[#6B5F59]">{u.email}</p>
                          </td>
                          <td className="px-6 py-4">
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4A403B]">
                              {u.role === 'Doctor' && <Stethoscope size={13} className="text-[#8E8BA7]" />}
                              {u.role === 'Driver' && <Truck size={13} className="text-[#8E8BA7]" />}
                              {u.role}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-xs text-[#6B5F59]">{u.joined}</td>
                          <td className="px-6 py-4">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                                u.status === 'Active'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : u.status === 'Pending'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-700'
                              }`}
                            >
                              {u.status}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <button
                              onClick={() => toggleUserStatus(u.id)}
                              className="rounded-full border border-[#DDD5C9] px-3.5 py-1 text-xs font-medium text-[#1E1715] hover:bg-[#EFEBE3] cursor-pointer"
                            >
                              {u.status === 'Active' ? 'Suspend' : 'Activate'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            )}

            {/* APPROVALS & KYC */}
            {activeNav === 'approvals' && (
              <motion.div
                key="approvals"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6"
              >
                <div>
                  <h2 className="text-3xl md:text-4xl font-semibold text-[#1E1715]" style={displayFont}>
                    Verifications & KYC Queue
                  </h2>
                  <p className="text-[11px] uppercase tracking-[0.08em] text-[#6B5F59] mt-1">
                    Review Doctor BM&DC & Driver Licenses
                  </p>
                </div>

                <div className="space-y-4">
                  {kycQueue.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-3xl bg-white border border-[#E5DFD6] p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-[#726F8C]">{item.id}</span>
                          <span className="text-xs text-[#6B5F59]">· {item.role}</span>
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                              item.status === 'Approved'
                                ? 'bg-emerald-100 text-emerald-800'
                                : item.status === 'Rejected'
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {item.status}
                          </span>
                        </div>
                        <h3 className="text-xl font-semibold text-[#1E1715]" style={displayFont}>
                          {item.name}
                        </h3>
                        <p className="text-sm text-[#4A403B]">{item.credential}</p>
                        <p className="text-xs text-[#7D7069]">Submitted {item.submitted}</p>
                      </div>

                      {item.status === 'Pending' && (
                        <div className="flex items-center gap-2.5 shrink-0">
                          <button
                            onClick={() => handleKycDecision(item.id, 'Rejected')}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD5C9] px-4 py-2 text-xs font-medium text-[#6B5F59] hover:bg-rose-50 hover:text-rose-700 transition cursor-pointer"
                          >
                            <XCircle size={14} /> Reject
                          </button>
                          <button
                            onClick={() => handleKycDecision(item.id, 'Approved')}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#1E1715] px-4 py-2 text-xs font-medium text-[#F4F1EB] hover:bg-[#322723] transition cursor-pointer"
                          >
                            <CheckCircle2 size={14} /> Approve
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {/* AMBULANCE FLEET */}
            {activeNav === 'fleet' && (
              <motion.div
                key="fleet"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6"
              >
                <div>
                  <h2 className="text-3xl md:text-4xl font-semibold text-[#1E1715]" style={displayFont}>
                    Ambulance Fleet Monitor
                  </h2>
                  <p className="text-[11px] uppercase tracking-[0.08em] text-[#6B5F59] mt-1">
                    Synced Live With Patient Dispatch Portal
                  </p>
                </div>

                {liveTrips.length === 0 ? (
                  <div className="rounded-3xl bg-white border border-[#E5DFD6] p-12 text-center space-y-2">
                    <Ambulance size={28} className="mx-auto text-[#8E8BA7]" />
                    <p className="text-xl font-semibold text-[#1E1715]" style={displayFont}>
                      No live dispatch trips logged yet
                    </p>
                    <p className="text-sm text-[#6B5F59]">
                      When a patient books an ambulance, it will appear here in real time.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {liveTrips.map((trip) => (
                      <div
                        key={trip.id}
                        className="rounded-3xl bg-white border border-[#E5DFD6] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-[#1E1715]">{trip.id}</span>
                            <span className="text-xs text-[#6B5F59]">· {trip.type}</span>
                            <span className="inline-flex rounded-full bg-[#8E8BA7]/20 px-2.5 py-0.5 text-[11px] font-medium text-[#1E1715]">
                              {trip.status}
                            </span>
                          </div>
                          <p className="text-sm text-[#4A403B] flex items-center gap-1.5">
                            <Hospital size={14} className="text-[#8E8BA7]" />
                            {trip.pickup} → <strong>{trip.hospital}</strong>
                          </p>
                          <p className="text-xs text-[#7D7069]">
                            Driver: {trip.driver || 'Assigning...'} {trip.plate ? `(${trip.plate})` : ''}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#6B5F59]">
                          <Clock size={13} /> {trip.eta}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}

            {/* SYSTEM LOGS */}
            {activeNav === 'logs' && (
              <motion.div
                key="logs"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6"
              >
                <div>
                  <h2 className="text-3xl md:text-4xl font-semibold text-[#1E1715]" style={displayFont}>
                    System & Audit Logs
                  </h2>
                  <p className="text-[11px] uppercase tracking-[0.08em] text-[#6B5F59] mt-1">
                    Security, Dispatch & Approval Events
                  </p>
                </div>

                <div className="rounded-3xl bg-white border border-[#E5DFD6] p-6 space-y-3">
                  {logs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-2xl bg-[#FAF8F4] border border-[#EDE7DD] p-4 flex items-start justify-between gap-4"
                    >
                      <div className="flex items-start gap-3">
                        <div className="mt-0.5">
                          {log.level === 'warning' ? (
                            <AlertTriangle size={16} className="text-amber-600" />
                          ) : log.level === 'success' ? (
                            <CheckCircle2 size={16} className="text-emerald-600" />
                          ) : (
                            <Activity size={16} className="text-[#8E8BA7]" />
                          )}
                        </div>
                        <div>
                          <p className="text-sm text-[#1E1715]">{log.action}</p>
                          <p className="text-xs text-[#7D7069]">
                            {log.actor} · {log.id}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs text-[#6B5F59] shrink-0">{log.time}</span>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {/* SETTINGS */}
            {activeNav === 'settings' && (
              <motion.div
                key="settings"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6"
              >
                <div>
                  <h2 className="text-3xl md:text-4xl font-semibold text-[#1E1715]" style={displayFont}>
                    Admin Settings
                  </h2>
                  <p className="text-[11px] uppercase tracking-[0.08em] text-[#6B5F59] mt-1">
                    Platform Controls & Preferences
                  </p>
                </div>

                <div className="rounded-3xl bg-white border border-[#E5DFD6] p-6 space-y-5 max-w-2xl">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="font-medium text-sm text-[#1E1715] flex items-center gap-2">
                        <Sliders size={15} className="text-[#8E8BA7]" />
                        Auto-Approve Verified Drivers
                      </p>
                      <p className="text-xs text-[#6B5F59] mt-0.5">
                        Automatically activate driver accounts with valid BLS credentials.
                      </p>
                    </div>
                    <button
                      onClick={() => setAutoApproveDrivers((v) => !v)}
                      className={`h-7 w-12 rounded-full transition p-1 cursor-pointer ${
                        autoApproveDrivers ? 'bg-[#8E8BA7]' : 'bg-[#DDD5C9]'
                      }`}
                    >
                      <div
                        className={`h-5 w-5 rounded-full bg-white transition-transform ${
                          autoApproveDrivers ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="h-px bg-[#EEE8DF]" />

                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="font-medium text-sm text-[#1E1715]">Maintenance Mode</p>
                      <p className="text-xs text-[#6B5F59] mt-0.5">
                        Temporarily pause new patient registrations while running updates.
                      </p>
                    </div>
                    <button
                      onClick={() => setMaintenanceMode((v) => !v)}
                      className={`h-7 w-12 rounded-full transition p-1 cursor-pointer ${
                        maintenanceMode ? 'bg-[#1E1715]' : 'bg-[#DDD5C9]'
                      }`}
                    >
                      <div
                        className={`h-5 w-5 rounded-full bg-white transition-transform ${
                          maintenanceMode ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>
    </div>
  )
}
