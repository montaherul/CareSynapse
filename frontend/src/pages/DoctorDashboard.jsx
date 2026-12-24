import React, { useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { useSession } from '../context/SessionContext.jsx'
import useResponsiveSidebar from '../hooks/useResponsiveSidebar.js'
import {
  Activity,
  BadgeCheck,
  Bell,
  Building2,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  LayoutGrid,
  LogOut,
  Menu,
  Phone,
  QrCode,
  Search,
  Settings,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  X,
} from 'lucide-react'
import CareAssistant from '../components/CareAssistant.jsx'

const formatDoctorName = (rawName) => {
  const clean = (rawName || 'Doctor').trim().replace(/^dr\.?\s+/i, '')
  return `Dr. ${clean || 'Doctor'}`
}

const DEMO_PATIENTS = [
  {
    passId: 'CS-2026-9841',
    name: 'Raisha Rahman',
    age: 24,
    bloodGroup: 'O+',
    sharedSince: 'Today · 15 min pass',
    records: [
      {
        id: 'doc_rec_1',
        type: 'Test report',
        title: 'CBC & Dengue NS1 Antigen',
        hospital: 'United Hospital Limited',
        date: '15 Dec 2026',
        notes: 'Fever for 3 days, mild headache. Submitted by patient for verification.',
        status: 'pending',
        files: [{ name: 'cbc_dengue_ns1_report.png', size: '420 KB' }],
      },
      {
        id: 'doc_rec_2',
        type: 'Prescription',
        title: 'General Checkup Prescription',
        hospital: 'Popular Hospital',
        date: '10 Dec 2026',
        notes: 'Routine checkup, prescribed Paracetamol 500mg as needed.',
        status: 'approved',
        files: [{ name: 'popular_rx_dec10.pdf', size: '310 KB' }],
      },
    ],
  },
]

export default function DoctorDashboard({ user }) {
  const navigate = useNavigate()
  const { logout } = useSession()
  const photoRef = useRef(null)
  const profileKey = `caresynapse_doctor_profile_${(user.email || user.name || 'default').toLowerCase()}`
  const approvalsKey = `caresynapse_doctor_approvals_${(user.email || user.name || 'default').toLowerCase()}`

  const [profile, setProfile] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(profileKey) || 'null')
      if (saved) return saved
    } catch {}
    return {
      name: (user.name || 'Tony Tont Chopper').replace(/^dr\.?\s+/i, ''),
      specialization: 'General Physician',
      hospital: 'CareSynapse Medical Center',
      licenseNo: 'BMDC-A-10492',
      phone: '+880 1XXX-XXXXXX',
      hours: 'Sat–Thu · 5:00 PM – 9:00 PM',
      photo: '',
    }
  })

  const [approvals, setApprovals] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(approvalsKey) || '{}')
    } catch {
      return {}
    }
  })

  const { isDesktop, sidebarOpen, setSidebarOpen } = useResponsiveSidebar()
  const [activeTab, setActiveTab] = useState('Overview')
  const [passInput, setPassInput] = useState('')
  const [searchError, setSearchError] = useState('')
  const [patients] = useState(DEMO_PATIENTS)
  const [selectedPatient, setSelectedPatient] = useState(null)
  const [profileOpen, setProfileOpen] = useState(false)
  const [savedToast, setSavedToast] = useState(false)
  const [selectedRecord, setSelectedRecord] = useState(null)
  const [previewFile, setPreviewFile] = useState(null)

  const displayName = formatDoctorName(profile.name)
  const closeSidebarOnMobile = () => {
    if (!isDesktop) setSidebarOpen(false)
  }

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const updated = { ...profile, photo: String(reader.result || '') }
      setProfile(updated)
      try {
        localStorage.setItem(profileKey, JSON.stringify(updated))
      } catch {}
    }
    reader.readAsDataURL(file)
  }

  const handleSaveProfile = () => {
    const cleaned = {
      ...profile,
      name: profile.name.trim().replace(/^dr\.?\s+/i, '') || 'Doctor',
    }
    setProfile(cleaned)
    try {
      localStorage.setItem(profileKey, JSON.stringify(cleaned))
    } catch {}
    setSavedToast(true)
    setTimeout(() => setSavedToast(false), 1800)
    setProfileOpen(false)
  }

  const handleToggleApprove = (recordId, currentStatus) => {
    const next = currentStatus === 'approved' ? 'pending' : 'approved'
    const updated = { ...approvals, [recordId]: next }
    setApprovals(updated)
    try {
      localStorage.setItem(approvalsKey, JSON.stringify(updated))
    } catch {}
  }

  const getRecordStatus = (rec) => approvals[rec.id] || rec.status

  const handleFindPatient = (e) => {
    e.preventDefault()
    const code = passInput.trim().toUpperCase()
    if (!code) return
    const found = patients.find((p) => p.passId.toUpperCase() === code)
    if (found) {
      setSelectedPatient(found)
      setSearchError('')
      setPassInput('')
      setActiveTab('Patients')
    } else {
      setSearchError(`No active shared pass found for "${code}". Try CS-2026-9841.`)
    }
  }

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  const allRecords = patients.flatMap((p) =>
    p.records.map((r) => ({ ...r, patientName: p.name, passId: p.passId }))
  )
  const pendingCount = allRecords.filter((r) => getRecordStatus(r) === 'pending').length
  const approvedCount = allRecords.filter((r) => getRecordStatus(r) === 'approved').length

  const topTabs = [
    { id: 'Overview', label: 'Overview', icon: Activity },
    { id: 'Patients', label: 'Patients', icon: UserCheck },
    { id: 'Approvals', label: 'Approvals', icon: ClipboardCheck },
  ]

  const sidebarItems = [
    { id: 'Overview', label: 'Dashboard', icon: LayoutGrid },
    { id: 'Patients', label: 'Patient Access', icon: UserCheck },
    { id: 'Approvals', label: 'Report Approvals', icon: ClipboardCheck },
  ]

  return (
    <div className="flex min-h-screen bg-cream-soft text-ink">
      {/* Sidebar (same exact look as Patient Portal) */}
      {sidebarOpen && !isDesktop && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-espresso/40 lg:hidden"
        />
      )}
      <aside
        aria-label="Doctor navigation"
        data-lenis-prevent
        className={`fixed inset-y-0 left-0 z-50 flex h-dvh shrink-0 flex-col justify-between overflow-x-hidden overflow-y-auto overscroll-contain border-r border-border-soft bg-card/80 transition-all duration-300 lg:sticky lg:inset-auto lg:top-0 lg:z-auto lg:h-dvh lg:translate-x-0 ${
          sidebarOpen ? 'w-64 translate-x-0 p-6' : 'w-20 -translate-x-full p-4 lg:translate-x-0'
        }`}
      >
        <div>
          <button
            type="button"
            onClick={() => setSidebarOpen((prev) => !prev)}
            className="flex items-center gap-3 text-left"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-espresso p-1 shadow-sm">
              <img
                src="/caresynapse-logo.jpeg"
                alt="CareSynapse"
                className="h-full w-full object-contain mix-blend-lighten brightness-105 contrast-110"
              />
            </div>
            {sidebarOpen && (
              <div className="flex flex-col text-left leading-none">
                <span
                  style={{ fontFamily: '"Cormorant Garamond", Georgia, serif' }}
                  className="text-2xl italic font-medium tracking-[0.04em] text-ink"
                >
                  Care<span className="font-semibold text-slate-lavender">Synapse</span>
                </span>
                <span className="mt-1 font-mono text-[8px] uppercase tracking-[0.1em] text-ink-muted">
                  Clinical Care
                </span>
              </div>
            )}
          </button>

          {sidebarOpen && (
            <div className="mt-8">
              <h1 className="font-heading text-3xl font-bold leading-tight text-ink">
                Welcome back,
                <span className="mt-1 block font-subhead italic font-normal text-ink">
                  {displayName}
                </span>
              </h1>
              <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                Doctor Portal · Local Saved
              </p>
            </div>
          )}

          <nav className={`space-y-1.5 ${sidebarOpen ? 'mt-8' : 'mt-10'}`}>
            {sidebarItems.map((item) => {
              const Icon = item.icon
              const active = activeTab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id)
                    closeSidebarOnMobile()
                  }}
                  className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm transition ${
                    active
                      ? 'bg-slate-lavender font-medium text-white shadow-sm'
                      : 'text-ink-muted hover:bg-card-warm hover:text-ink'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {sidebarOpen && <span className="font-subhead whitespace-nowrap tracking-wide">{item.label}</span>}
                </button>
              )
            })}
          </nav>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            onClick={() => {
              setProfileOpen(true)
              closeSidebarOnMobile()
            }}
            className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm text-ink-muted transition hover:bg-card-warm hover:text-ink"
          >
            <Settings className="h-4 w-4 shrink-0" />
            {sidebarOpen && <span>Doctor Profile</span>}
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-2xl bg-espresso px-4 py-3 text-sm font-medium text-cream-soft shadow-sm transition hover:opacity-90"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {sidebarOpen && <span>Log out</span>}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Same exact Espresso Curved Top Navbar */}
        <header className="relative flex flex-wrap items-end justify-between gap-4 bg-espresso px-4 pt-3 lg:px-6">
          {/* Left: Toggle Sidebar Circle */}
          <div className="mb-3 flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen((prev) => !prev)}
              aria-expanded={sidebarOpen}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cream-soft text-sm font-medium text-ink shadow-sm transition hover:scale-105"
              title="Toggle sidebar"
            >
              {sidebarOpen ? "×" : "☰"}
            </button>
          </div>

          {/* Center: Single Row of Moving Curved Folder-Tab Pills */}
          <div className="flex flex-1 flex-wrap items-end gap-1.5 sm:gap-2">
            {topTabs.map((tab) => {
              const Icon = tab.icon
              const active = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative flex items-center gap-1.5 px-5 py-3 text-xs font-medium transition ${
                    active
                      ? "text-ink"
                      : "mb-2.5 rounded-full bg-cream-soft/80 py-2 text-espresso/80 hover:bg-cream-soft hover:text-espresso"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="active-doctor-top-tab"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      className="absolute inset-0 rounded-t-[24px] bg-cream"
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5" />
                  <span className="relative z-10 hidden font-heading text-sm font-bold sm:inline">
                    {tab.label}
                  </span>
                </button>
              )
            })}
          </div>

          {/* Right: Notifications & Clickable Doctor Profile Avatar */}
          <div className="mb-3 flex items-center gap-2">
            <button
              type="button"
              aria-label="Notifications"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-cream-soft/15 text-cream-soft ring-1 ring-cream-soft/20 transition hover:bg-cream-soft/25"
            >
              <Bell className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              title="Open Doctor Profile"
              className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-slate-lavender text-xs font-semibold text-white shadow-sm ring-2 ring-transparent transition hover:ring-cream-soft/50"
            >
              {profile.photo ? (
                <img src={profile.photo} alt={displayName} className="h-full w-full object-cover" />
              ) : (
                (profile.name || "D").charAt(0).toUpperCase()
              )}
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-6 lg:p-8">
          {savedToast && (
            <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-espresso px-4 py-2 text-xs text-cream-soft">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Doctor profile updated
            </div>
          )}

          {activeTab === 'Overview' && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 className="font-heading text-3xl font-bold text-ink">
                  My Shared Patient Access
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('Patients')}
                  className="rounded-full bg-slate-lavender px-5 py-2.5 text-xs font-medium text-white shadow-sm transition hover:opacity-90"
                >
                  Open Pass ID
                </button>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
                <div
                  onClick={() => { setSelectedPatient(patients[0]); setActiveTab('Patients'); }}
                  className="cursor-pointer rounded-[32px] bg-card p-6 ring-1 ring-border-soft transition hover:shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-card-warm text-slate-lavender">
                      <UserCheck className="h-5 w-5" />
                    </span>
                    <span className="rounded-full bg-card-warm px-3 py-1 font-mono text-[10px] text-ink-muted">
                      {(selectedPatient || patients[0]).passId}
                    </span>
                  </div>
                  <h3 className="font-heading mt-5 text-2xl font-bold text-ink">
                    {(selectedPatient || patients[0]).name}
                  </h3>
                  <p className="mt-1 text-sm text-ink-muted">
                    Age {(selectedPatient || patients[0]).age} · Blood {(selectedPatient || patients[0]).bloodGroup} · {(selectedPatient || patients[0]).records.length} shared file(s)
                  </p>
                </div>

                <div
                  onClick={() => setActiveTab('Approvals')}
                  className="cursor-pointer rounded-[32px] bg-espresso p-6 text-cream-soft shadow-sm transition hover:opacity-95"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-cream/10 text-cream-soft">
                      <ClipboardCheck className="h-5 w-5" />
                    </span>
                    <span className="rounded-full bg-cream/15 px-3 py-1 font-mono text-[10px] text-cream-soft">
                      {pendingCount} pending
                    </span>
                  </div>
                  <h3 className="font-heading mt-5 text-2xl font-bold">
                    Pending Report Approvals
                  </h3>
                  <p className="mt-1 text-sm text-cream/70">
                    Review patient-submitted test reports and mark them verified.
                  </p>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
                <div className="rounded-[32px] bg-card p-6 ring-1 ring-border-soft">
                  <p className="font-heading text-2xl font-bold text-ink">Total Approved Reports</p>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                    {patients.length} patient(s) connected · Browser storage
                  </p>
                  <p className="font-heading mt-5 text-5xl font-bold text-ink">{approvedCount}</p>
                </div>

                <div className="rounded-[32px] bg-card p-6 ring-1 ring-border-soft">
                  <p className="font-heading text-2xl font-bold italic text-ink">Quick Action</p>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                    Verify & review
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('Approvals')}
                    className="mt-5 flex w-full items-center justify-between rounded-2xl bg-slate-lavender px-5 py-4 text-left text-white shadow-sm transition hover:opacity-95"
                  >
                    <div>
                      <p className="text-sm font-semibold">Review Pending Reports</p>
                      <p className="text-xs text-white/80">{pendingCount} report(s) waiting for approval</p>
                    </div>
                    <ShieldCheck className="h-5 w-5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'Patients' && (
            <div>
              {!selectedPatient ? (
                <>
                  <h2 className="font-heading text-3xl font-bold text-ink">Patient Access</h2>
                  <p className="font-subhead mt-1 text-sm text-ink-muted">
                    Connected and QR-scanned patients. Click a patient to view their shared reports.
                  </p>

                  <form
                    onSubmit={handleFindPatient}
                    className="mt-6 flex flex-col gap-3 rounded-3xl bg-card p-5 ring-1 ring-border-soft sm:flex-row sm:items-center"
                  >
                    <div className="flex flex-1 items-center gap-3 rounded-2xl bg-card-warm px-4 py-3">
                      <Search className="h-4 w-4 text-ink-muted" />
                      <input
                        type="text"
                        value={passInput}
                        onChange={(e) => setPassInput(e.target.value)}
                        placeholder="Enter patient QR Pass ID (e.g. CS-2026-9841)"
                        className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted"
                      />
                    </div>
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-2 rounded-full bg-espresso px-6 py-3 text-xs font-medium text-cream-soft transition hover:opacity-90"
                    >
                      <QrCode className="h-4 w-4" />
                      Open Files
                    </button>
                  </form>
                  {searchError && <p className="mt-2 px-2 text-xs text-red-600">{searchError}</p>}

                  <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
                    {patients.map((p) => {
                      const pendingForPatient = p.records.filter(
                        (r) => getRecordStatus(r) === "pending"
                      ).length
                      return (
                        <div
                          key={p.passId}
                          onClick={() => setSelectedPatient(p)}
                          className="cursor-pointer rounded-3xl bg-card p-6 ring-1 ring-border-soft transition hover:shadow-md hover:ring-slate-lavender/40"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3.5">
                              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-lavender text-base font-bold text-white">
                                {p.name.charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <h3 className="font-subhead text-xl font-normal text-ink">{p.name}</h3>
                                <p className="font-mono text-[10px] text-slate-lavender">
                                  Pass ID: {p.passId}
                                </p>
                              </div>
                            </div>
                            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-mono text-[10px] text-emerald-700">
                              Connected
                            </span>
                          </div>

                          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                            <span className="rounded-full bg-card-warm px-3 py-1">
                              Age {p.age}
                            </span>
                            <span className="rounded-full bg-card-warm px-3 py-1">
                              Blood {p.bloodGroup}
                            </span>
                            <span className="rounded-full bg-card-warm px-3 py-1">
                              {p.records.length} record(s)
                            </span>
                            {pendingForPatient > 0 && (
                              <span className="rounded-full bg-amber-50 px-3 py-1 text-amber-700">
                                {pendingForPatient} pending
                              </span>
                            )}
                          </div>

                          <p className="mt-4 font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                            {p.sharedSince} · Click to view reports →
                          </p>
                        </div>
                      )
                    })}
                  </div>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setSelectedPatient(null)}
                    className="mb-4 inline-flex items-center gap-2 rounded-full bg-card-warm px-4 py-2 text-xs font-medium text-ink transition hover:bg-espresso hover:text-cream-soft"
                  >
                    ← Back to Patients
                  </button>

                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-card p-6 ring-1 ring-border-soft">
                    <div className="flex items-center gap-4">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-slate-lavender text-xl font-bold text-white">
                        {selectedPatient.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <h2 className="font-heading text-2xl font-bold text-ink">
                          {selectedPatient.name}
                        </h2>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          Age {selectedPatient.age} · Blood {selectedPatient.bloodGroup} · Pass ID: {selectedPatient.passId}
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-3 py-1 font-mono text-[10px] text-emerald-700">
                      Access Granted · {selectedPatient.sharedSince}
                    </span>
                  </div>

                  <div className="mt-6 space-y-4">
                    {selectedPatient.records.map((rec) => {
                      const status = getRecordStatus(rec)
                      const isApproved = status === "approved"
                      return (
                        <div
                          key={rec.id}
                          onClick={() => setSelectedRecord(rec)}
                          className="flex cursor-pointer flex-col justify-between gap-4 rounded-3xl bg-card p-6 ring-1 ring-border-soft transition hover:shadow-md hover:ring-slate-lavender/40 sm:flex-row sm:items-center"
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-[11px] font-medium text-slate-lavender">
                                {rec.date}
                              </span>
                              <span className="rounded-full bg-card-warm px-2.5 py-0.5 font-mono text-[10px] text-ink-muted">
                                {rec.type}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] ${
                                  isApproved
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-amber-50 text-amber-700"
                                }`}
                              >
                                {isApproved ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                                {isApproved ? "Approved" : "Pending"}
                              </span>
                            </div>
                            <h3 className="font-subhead mt-2 text-xl font-normal text-ink">{rec.title}</h3>
                            <p className="text-xs text-ink-muted">{rec.hospital}</p>
                            <p className="mt-2 text-sm text-ink/80">{rec.notes}</p>
                            <div className="mt-3 flex flex-wrap gap-2">
                              {rec.files.map((f, idx) => (
                                <span
                                  key={idx}
                                  className="inline-flex items-center gap-1.5 rounded-full bg-card-warm px-3 py-1 text-[11px] text-ink"
                                >
                                  <FileText className="h-3.5 w-3.5 text-slate-lavender" />
                                  {f.name} · {f.size}
                                </span>
                              ))}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleToggleApprove(rec.id, status); }}
                            className={`shrink-0 rounded-full px-5 py-2.5 text-xs font-medium transition ${
                              isApproved
                                ? "bg-card-warm text-ink-muted hover:text-ink"
                                : "bg-espresso text-cream-soft hover:opacity-90"
                            }`}
                          >
                            {isApproved ? "Revoke Approval" : "Approve Report"}
                          </button>
                        </div>
                      )
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'Approvals' && (
            <div>
              <h2 className="font-heading text-3xl font-bold text-ink">Report Approvals</h2>
              <p className="font-subhead mt-1 text-sm text-ink-muted">
                Verify test reports and prescriptions submitted by your patients.
              </p>

              <div className="mt-6 space-y-4">
                {allRecords.map((rec) => {
                  const status = getRecordStatus(rec)
                  const isApproved = status === 'approved'
                  return (
                    <div
                      key={rec.id}
                      onClick={() => setSelectedRecord(rec)}
                      className="flex cursor-pointer flex-col justify-between gap-4 rounded-3xl bg-card p-6 ring-1 ring-border-soft transition hover:shadow-md hover:ring-slate-lavender/40 sm:flex-row sm:items-center"
                    >
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-wider text-slate-lavender">
                          {rec.patientName} · Pass {rec.passId}
                        </p>
                        <h3 className="font-subhead mt-1 text-xl font-normal text-ink">{rec.title}</h3>
                        <p className="text-xs text-ink-muted">
                          {rec.type} · {rec.hospital} · {rec.date}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); handleToggleApprove(rec.id, status); }}
                        className={`shrink-0 rounded-full px-5 py-2.5 text-xs font-medium transition ${
                          isApproved
                            ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                            : 'bg-espresso text-cream-soft hover:opacity-90'
                        }`}
                      >
                        {isApproved ? 'Approved ✓' : 'Approve Report'}
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Doctor Profile Modal (Doctor Info + Photo + Name edit with auto Dr.) */}
      {profileOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-xs"
          onClick={() => setProfileOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-[32px] bg-card p-6 shadow-2xl ring-1 ring-border-soft"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-slate-lavender">
                  Doctor Profile
                </p>
                <h3 className="font-heading mt-1 text-2xl font-bold text-ink">{displayName}</h3>
              </div>
              <button
                type="button"
                onClick={() => setProfileOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-card-warm text-ink-muted transition hover:bg-espresso hover:text-cream-soft"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 flex items-center gap-4">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-lavender text-2xl font-bold text-white">
                {profile.photo ? (
                  <img src={profile.photo} alt={displayName} className="h-full w-full object-cover" />
                ) : (
                  (profile.name || 'D').charAt(0).toUpperCase()
                )}
              </div>
              <div>
                <input
                  ref={photoRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => photoRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-full bg-card-warm px-4 py-2 text-xs font-medium text-ink transition hover:opacity-80"
                >
                  <Camera className="h-3.5 w-3.5" />
                  Change Photo
                </button>
                <p className="mt-1.5 text-[11px] text-ink-muted">
                  "Dr." is added automatically before your name.
                </p>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="sm:col-span-2">
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  Full Name (Dr. prefix auto)
                </span>
                <div className="mt-1 flex items-center rounded-2xl bg-card-warm px-3.5 py-2.5 ring-1 ring-border-soft">
                  <span className="mr-1.5 text-sm font-semibold text-slate-lavender">Dr.</span>
                  <input
                    type="text"
                    value={profile.name}
                    onChange={(e) => setProfile((prev) => ({ ...prev, name: e.target.value }))}
                    className="w-full bg-transparent text-sm text-ink outline-none"
                  />
                </div>
              </label>

              <label>
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  Specialization
                </span>
                <input
                  type="text"
                  value={profile.specialization}
                  onChange={(e) => setProfile((prev) => ({ ...prev, specialization: e.target.value }))}
                  className="mt-1 w-full rounded-2xl bg-card-warm px-3.5 py-2.5 text-sm text-ink outline-none ring-1 ring-border-soft"
                />
              </label>

              <label>
                <span className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  <BadgeCheck className="h-3 w-3" /> BMDC / License
                </span>
                <input
                  type="text"
                  value={profile.licenseNo}
                  onChange={(e) => setProfile((prev) => ({ ...prev, licenseNo: e.target.value }))}
                  className="mt-1 w-full rounded-2xl bg-card-warm px-3.5 py-2.5 text-sm text-ink outline-none ring-1 ring-border-soft"
                />
              </label>

              <label className="sm:col-span-2">
                <span className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  <Building2 className="h-3 w-3" /> Hospital / Clinic
                </span>
                <input
                  type="text"
                  value={profile.hospital}
                  onChange={(e) => setProfile((prev) => ({ ...prev, hospital: e.target.value }))}
                  className="mt-1 w-full rounded-2xl bg-card-warm px-3.5 py-2.5 text-sm text-ink outline-none ring-1 ring-border-soft"
                />
              </label>

              <label>
                <span className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  <Phone className="h-3 w-3" /> Phone
                </span>
                <input
                  type="text"
                  value={profile.phone}
                  onChange={(e) => setProfile((prev) => ({ ...prev, phone: e.target.value }))}
                  className="mt-1 w-full rounded-2xl bg-card-warm px-3.5 py-2.5 text-sm text-ink outline-none ring-1 ring-border-soft"
                />
              </label>

              <label>
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  Consultation Hours
                </span>
                <input
                  type="text"
                  value={profile.hours}
                  onChange={(e) => setProfile((prev) => ({ ...prev, hours: e.target.value }))}
                  className="mt-1 w-full rounded-2xl bg-card-warm px-3.5 py-2.5 text-sm text-ink outline-none ring-1 ring-border-soft"
                />
              </label>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setProfileOpen(false)}
                className="rounded-full bg-card-warm px-5 py-2 text-xs font-medium text-ink-muted transition hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveProfile}
                className="rounded-full bg-espresso px-5 py-2 text-xs font-medium text-cream-soft transition hover:opacity-90"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Photo Preview Modal */}
      {previewFile && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/60 p-4 backdrop-blur-xs"
          onClick={() => setPreviewFile(null)}
        >
          <div
            className="w-full max-w-md rounded-[28px] bg-card p-5 shadow-2xl ring-1 ring-border-soft"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <p className="truncate text-sm font-semibold text-ink">{previewFile.name}</p>
              <button
                type="button"
                onClick={() => setPreviewFile(null)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-card-warm text-ink-muted transition hover:bg-espresso hover:text-cream-soft"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 flex min-h-[220px] items-center justify-center overflow-hidden rounded-2xl bg-card-warm/70 p-4 ring-1 ring-border-soft">
              {previewFile.src ? (
                <img
                  src={previewFile.src}
                  alt={previewFile.name}
                  className="max-h-[60vh] w-full rounded-xl object-contain"
                />
              ) : (
                <div className="text-center">
                  <p className="font-heading text-lg font-semibold text-ink-muted">No pic</p>
                  <p className="mt-1 text-xs text-ink-muted/80">
                    No image preview is saved for this file.
                  </p>
                </div>
              )}
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewFile(null)}
                className="rounded-full bg-espresso px-5 py-2 text-xs font-medium text-cream-soft transition hover:opacity-90"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Record Detail Modal */}
      {selectedRecord && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-xs"
          onClick={() => setSelectedRecord(null)}
        >
          <div
            className="w-full max-w-lg rounded-[32px] bg-card p-6 shadow-2xl ring-1 ring-border-soft"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-card-warm px-2.5 py-0.5 font-mono text-[10px] text-ink-muted">
                    {selectedRecord.type}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] ${
                      getRecordStatus(selectedRecord) === "approved"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {getRecordStatus(selectedRecord) === "approved" ? "Approved" : "Pending Review"}
                  </span>
                </div>
                <h3 className="font-heading mt-3 text-2xl font-bold text-ink">
                  {selectedRecord.title}
                </h3>
                <p className="mt-1 text-xs text-ink-muted">
                  {selectedRecord.hospital} · {selectedRecord.date}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-card-warm text-ink-muted transition hover:bg-espresso hover:text-cream-soft"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 rounded-2xl bg-card-warm/60 p-4">
              <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                Clinical Notes / Summary
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-ink">
                {selectedRecord.notes || "No notes provided."}
              </p>
            </div>

            {selectedRecord.files && selectedRecord.files.length > 0 && (
              <div className="mt-4">
                <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  Attached Files ({selectedRecord.files.length})
                </p>
                <div className="mt-2 space-y-2">
                  {selectedRecord.files.map((f, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-3 rounded-2xl bg-card px-3.5 py-2.5 ring-1 ring-border-soft"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <FileText className="h-4 w-4 shrink-0 text-slate-lavender" />
                        <span className="truncate text-xs font-medium text-ink">
                          {f.name}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {f.size && (
                          <span className="font-mono text-[10px] text-ink-muted">
                            {f.size}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewFile({
                              name: f.name,
                              src: f.dataUrl || f.url || f.preview || null,
                            })
                          }
                          className="rounded-full bg-slate-lavender/15 px-3 py-1 text-[10px] font-medium text-slate-lavender transition hover:bg-slate-lavender hover:text-white"
                        >
                          See photo
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() =>
                  handleToggleApprove(
                    selectedRecord.id,
                    getRecordStatus(selectedRecord)
                  )
                }
                className="rounded-full bg-slate-lavender px-5 py-2 text-xs font-medium text-white transition hover:opacity-90"
              >
                {getRecordStatus(selectedRecord) === "approved"
                  ? "Revoke Approval"
                  : "Approve Report"}
              </button>
              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                className="rounded-full bg-espresso px-5 py-2 text-xs font-medium text-cream-soft transition hover:opacity-90"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      <CareAssistant />
    </div>
  )
}
