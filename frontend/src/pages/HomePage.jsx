import { useEffect, useRef, useState } from 'react'
import DoctorDashboard from './DoctorDashboard'
import AdminDashboard from './AdminDashboard'
import AmbulanceTrips from './AmbulanceTrips'
import { QRCodeSVG } from 'qrcode.react'
import { useNavigate } from 'react-router-dom'
import { useSession } from '../context/SessionContext.jsx'
import useResponsiveSidebar from '../hooks/useResponsiveSidebar.js'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Activity,
  Ambulance,
  ArrowUpRight,
  Bell,
  Calendar,
  Check,
  FileText,
  FlaskConical,
  Info,
  LayoutGrid,
  LogOut,
  Pill,
  Plus,
  QrCode,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  UserRound,
  X,
} from 'lucide-react'

const BD_HOSPITALS = [
  'Popular Diagnostic Centre, Dhanmondi',
  'Popular Medical College Hospital',
  'Dhaka Medical College Hospital (DMCH)',
  'Square Hospital Ltd.',
  'Evercare Hospital Dhaka',
  'Labaid Specialized Hospital',
  'Labaid Diagnostic Centre',
  'United Hospital Limited',
  'Ibn Sina Diagnostic & Imaging Center',
  'Bangabandhu Sheikh Mujib Medical University (BSMMU)',
  'Kurmitola General Hospital',
  'Sir Salimullah Medical College & Mitford Hospital',
  'Anwer Khan Modern Medical College Hospital',
  'Asgar Ali Hospital',
  'Green Life Medical College Hospital',
  'Holy Family Red Crescent Medical College Hospital',
  'BRB Hospital Limited',
  'Central Hospital Limited',
  'BIRDEM General Hospital',
  'National Heart Foundation Hospital',
  'National Institute of Neurosciences & Hospital (NINS)',
  'National Institute of Traumatology (NITOR / Pongu)',
  'Dhaka Shishu (Children) Hospital',
  'icddr,b (International Centre for Diarrhoeal Disease Research)',
  'Medinova Medical Services',
  'Chittagong Medical College Hospital (CMCH)',
  'Evercare Hospital Chattogram',
  'CSCR Hospital, Chattogram',
  'Sylhet MAG Osmani Medical College Hospital',
  'Mount Adora Hospital, Sylhet',
  'Rajshahi Medical College Hospital',
  'Khulna Medical College Hospital',
  'Combined Military Hospital (CMH) Dhaka',
]

const INITIAL_CONSENTS = [
  { id: 'rx', label: 'Active Prescriptions', desc: 'Current medications & dosages', enabled: true },
  { id: 'labs', label: 'Lab & Diagnostic Reports', desc: 'CBC, Dengue NS1, imaging summaries', enabled: true },
  { id: 'allergies', label: 'Allergies & Warnings', desc: 'High-priority emergency alerts', enabled: true },
  { id: 'trips', label: 'Ambulance Trip History', desc: 'Past dispatch logs & destinations', enabled: false },
]

const ALLERGY_OPTIONS = [
  "Dust",
  "Pollen",
  "Pet Dander",
  "Peanuts",
  "Shellfish / Shrimp",
  "Milk / Dairy",
  "Eggs",
  "Penicillin",
  "Cold Weather",
  "Latex",
]

const TOP_TABS = [
  { id: "Overview", label: "Overview", icon: Activity },
  { id: "Timeline", label: "Timeline", icon: Calendar },
  { id: "Prescriptions", label: "Prescriptions", icon: Pill },
  { id: "Trips", label: "Trips", icon: Ambulance },
]

function getTodayISO() {
  const d = new Date()
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatDisplayDate(isoDate) {
  if (!isoDate) return ''
  const [y, m, d] = isoDate.split('-')
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return `${d} ${months[Number(m) - 1] || m} ${y}`
}

const SECTION_META = [
  { key: 'visit', label: 'Hospital visit', dateLabel: 'Date of visit', icon: UserRound },
  { key: 'prescription', label: 'Prescription', dateLabel: 'Prescription date', icon: Pill },
  { key: 'report', label: 'Test report', dateLabel: 'Test / report date', icon: FlaskConical },
]

export default function HomePage({ user: sessionUser }) {
  const navigate = useNavigate()
  const { logout } = useSession()

  const user = (() => {
    if (sessionUser) return sessionUser
    try {
      return JSON.parse(localStorage.getItem('caresynapse_user') || '{}')
    } catch {
      return {}
    }
  })()

  if (String(user.role || '').toLowerCase() === 'doctor') {
    return <DoctorDashboard user={user} />
  }

  if (['admin', 'administrator'].includes(String(user.role || '').toLowerCase())) {
    return <AdminDashboard user={user} />
  }

  const displayName = user.name || 'User'
  const recordsKey = `caresynapse_records_${(user.email || 'guest').toLowerCase()}`

  const { isDesktop, sidebarOpen, setSidebarOpen } = useResponsiveSidebar()
  const [activeNav, setActiveNav] = useState('dashboard')
  const [activeTab, setActiveTab] = useState('Overview')
  const [shareOpen, setShareOpen] = useState(false)
  const [addModalOpen, setAddModalOpen] = useState(false)
  const [selectedRecord, setSelectedRecord] = useState(null)
  const [previewFile, setPreviewFile] = useState(null)
  const [consents, setConsents] = useState(INITIAL_CONSENTS)
  const [copied, setCopied] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [editingProfile, setEditingProfile] = useState(false)
  const profileKey = `caresynapse_profile_${(user.email || "guest").toLowerCase()}`
  const [profile, setProfile] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(profileKey) || "{}")
      return {
        photo: saved.photo || "",
        bloodGroup: saved.bloodGroup || "",
        age: saved.age || "",
        location: saved.location || "Dhaka, Bangladesh",
        emergencyContact: saved.emergencyContact || "",
        conditions: saved.conditions || "",
        selectedAllergies: Array.isArray(saved.selectedAllergies) ? saved.selectedAllergies : [],
        specificFoodAllergy: saved.specificFoodAllergy || "",
        otherAllergyNotes: saved.otherAllergyNotes || "",
      }
    } catch {
      return {
        photo: "",
        bloodGroup: "",
        age: "",
        location: "Dhaka, Bangladesh",
        emergencyContact: "",
        conditions: "",
        selectedAllergies: [],
        specificFoodAllergy: "",
        otherAllergyNotes: "",
      }
    }
  })
  const [profileSaved, setProfileSaved] = useState(false)
  const profilePhotoRef = useRef(null)

  const toggleAllergyOption = (item) => {
    setProfile((prev) => {
      const exists = prev.selectedAllergies.includes(item)
      return {
        ...prev,
        selectedAllergies: exists
          ? prev.selectedAllergies.filter((a) => a !== item)
          : [...prev.selectedAllergies, item],
      }
    })
  }

  const handleProfilePhoto = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      setProfile((prev) => ({ ...prev, photo: String(reader.result || "") }))
    }
    reader.readAsDataURL(file)
  }

  const handleSaveProfile = () => {
    try {
      localStorage.setItem(profileKey, JSON.stringify(profile))
    } catch {}
    setEditingProfile(false)
    setProfileSaved(true)
    setTimeout(() => setProfileSaved(false), 1800)
  }

  const allAllergyChips = [
    ...profile.selectedAllergies,
    ...(profile.specificFoodAllergy.trim()
      ? profile.specificFoodAllergy.split(",").map((s) => s.trim()).filter(Boolean).map((s) => `Food: ${s}`)
      : []),
  ]

  const [records, setRecords] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(recordsKey) || '[]')
    } catch {
      return []
    }
  })

  // Shared Hospital Name + Autocomplete
  const [hospital, setHospital] = useState('')
  const [showHospitalDropdown, setShowHospitalDropdown] = useState(false)
  const [notes, setNotes] = useState('')

  // Separate boxes inside the same modal (multiple files + separate date per box)
  const [enabledSections, setEnabledSections] = useState({
    visit: false,
    prescription: true,
    report: false,
  })

  const [sectionData, setSectionData] = useState({
    visit: { date: getTodayISO(), files: [] },
    prescription: { date: getTodayISO(), files: [] },
    report: { date: getTodayISO(), files: [] },
  })

  const fileRefs = {
    visit: useRef(null),
    prescription: useRef(null),
    report: useRef(null),
  }

  useEffect(() => {
    try {
      localStorage.setItem(recordsKey, JSON.stringify(records))
    } catch {
      // Ignore storage quota errors
    }
  }, [records, recordsKey])

  const filteredHospitals = BD_HOSPITALS.filter((name) =>
    name.toLowerCase().includes(hospital.trim().toLowerCase())
  ).slice(0, 8)

  const resetForm = (defaultKey = 'prescription') => {
    const today = getTodayISO()
    setHospital('')
    setShowHospitalDropdown(false)
    setNotes('')
    setEnabledSections({
      visit: defaultKey === 'visit',
      prescription: defaultKey === 'prescription',
      report: defaultKey === 'report',
    })
    setSectionData({
      visit: { date: today, files: [] },
      prescription: { date: today, files: [] },
      report: { date: today, files: [] },
    })
  }

  const toggleSection = (key) => {
    setEnabledSections((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const handleSectionDate = (key, date) => {
    setSectionData((prev) => ({
      ...prev,
      [key]: { ...prev[key], date },
    }))
  }

  const handleSectionFiles = (key, e) => {
    const picked = Array.from(e.target.files || [])
    if (picked.length === 0) return

    picked.forEach((f) => {
      const reader = new FileReader()
      reader.onload = () => {
        const fileObj = {
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          name: f.name,
          size: `${Math.max(1, Math.round(f.size / 1024))} KB`,
          dataUrl: String(reader.result || ""),
        }
        setSectionData((prev) => ({
          ...prev,
          [key]: {
            ...prev[key],
            files: [...prev[key].files, fileObj],
          },
        }))
      }
      reader.readAsDataURL(f)
    })
    e.target.value = ''
  }

  const handleRemoveFile = (key, fileId) => {
    setSectionData((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        files: prev[key].files.filter((f) => f.id !== fileId),
      },
    }))
  }

  const handleAddDemoFile = (key) => {
    const labelMap = {
      visit: 'visit_summary.pdf',
      prescription: 'prescription_page.jpg',
      report: 'lab_report_cbc.pdf',
    }
    const newFile = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: labelMap[key],
      size: 'Demo',
    }
    setSectionData((prev) => ({
      ...prev,
      [key]: { ...prev[key], files: [...prev[key].files, newFile] },
    }))
    if (!hospital.trim()) setHospital('Popular Diagnostic Centre, Dhanmondi')
  }

  const handleSaveRecord = (e) => {
    e.preventDefault()
    if (!hospital.trim()) return

    const activeKeys = Object.keys(enabledSections).filter((k) => enabledSections[k])
    if (activeKeys.length === 0) return

    const created = activeKeys.map((key) => {
      const meta = SECTION_META.find((m) => m.key === key)
      const data = sectionData[key]
      return {
        id: `${Date.now()}_${key}_${Math.random().toString(36).slice(2, 6)}`,
        type: meta.label,
        hospital: hospital.trim(),
        date: data.date || getTodayISO(),
        displayDate: formatDisplayDate(data.date || getTodayISO()),
        notes: notes.trim(),
        files: data.files,
        source: 'Added by you',
        createdAt: new Date().toISOString(),
      }
    })

    setRecords((prev) =>
      [...created, ...prev].sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    )
    resetForm()
    setAddModalOpen(false)
    setActiveTab('Timeline')
    setActiveNav('timeline')
  }

  const handleDeleteRecord = (id) => {
    setRecords((prev) => prev.filter((r) => r.id !== id))
  }

  const toggleConsent = (id) => {
    setConsents((prev) =>
      prev.map((c) => (c.id === id ? { ...c, enabled: !c.enabled } : c))
    )
  }

  const handleCopyLink = () => {
    navigator.clipboard?.writeText('https://caresynapse.bd/share/CS-2026-9841')
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  const sidebarItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
    { id: 'timeline', label: 'Medical Timeline', icon: FileText },
    { id: 'share', label: 'Share History', icon: QrCode },
    { id: 'ambulance', label: 'Call Ambulance', icon: Ambulance },
  ]

  const pageTitle =
    activeNav === 'settings'
      ? 'Settings'
      : activeTab === 'Timeline'
        ? 'Medical Timeline'
        : activeTab === 'Prescriptions'
          ? 'Prescriptions'
          : activeTab === 'Allergies'
            ? 'Allergies'
            : activeTab === 'Trips'
              ? 'Ambulance Trips'
              : 'Overview'

  const visibleTimelineRecords =
    activeTab === 'Prescriptions'
      ? records.filter((r) => r.type === 'Prescription')
      : records

  const uniqueHospitalsCount = new Set(records.map((r) => r.hospital.toLowerCase())).size
  const selectedSectionCount = Object.values(enabledSections).filter(Boolean).length
  const closeSidebarOnMobile = () => {
    if (!isDesktop) setSidebarOpen(false)
  }

  return (
    <div className="flex min-h-screen bg-cream text-ink">
      {/* Collapsible Left Sidebar */}
      {sidebarOpen && !isDesktop && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-espresso/40 lg:hidden"
        />
      )}
      <motion.aside
        animate={{ width: sidebarOpen ? 280 : 84 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        aria-label="Patient navigation"
        data-lenis-prevent
        className={`fixed inset-y-0 left-0 z-50 flex h-dvh shrink-0 flex-col justify-between overflow-x-hidden overflow-y-auto overscroll-contain border-r border-border-soft bg-cream-soft p-5 transition-transform duration-300 lg:sticky lg:inset-auto lg:top-0 lg:z-auto lg:h-dvh lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div>
          <button
            type="button"
            onClick={() => setSidebarOpen((prev) => !prev)}
            title={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
            className={`flex w-full items-center gap-3 rounded-2xl transition hover:opacity-85 ${
              sidebarOpen ? 'justify-start' : 'justify-center'
            }`}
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
              <h1 className="font-heading text-4xl font-bold leading-[1.08] text-ink">
                Welcome
                <br />
                back,
                <br />
                <span
                  style={{ fontFamily: '"Cormorant Garamond", Georgia, serif' }}
                  className="italic font-medium text-ink/90"
                >
                  {displayName}
                </span>
              </h1>
              <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                {(user.role || 'Patient').toUpperCase()} Portal · Local Saved
              </p>
            </div>
          )}

          <nav className={`space-y-1.5 ${sidebarOpen ? 'mt-8' : 'mt-10'}`}>
            {sidebarItems.map((item) => {
              const Icon = item.icon
              const active = activeNav === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  onClick={() => {
                    if (item.id === 'share') {
                      setShareOpen(true)
                      closeSidebarOnMobile()
                      return
                    }
                    setActiveNav(item.id)
                    if (item.id === 'dashboard') setActiveTab('Overview')
                    if (item.id === 'timeline') setActiveTab('Timeline')
                    if (item.id === 'ambulance') setActiveTab('Trips')
                    closeSidebarOnMobile()
                  }}
                  className={`flex w-full items-center rounded-full py-3 text-sm transition ${
                    sidebarOpen ? 'gap-3 px-4 justify-start' : 'justify-center px-0'
                  } ${
                    active
                      ? 'bg-slate-lavender font-medium text-white shadow-sm'
                      : 'text-ink-muted hover:bg-card hover:text-ink'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {sidebarOpen && (
                    <span className="font-subhead whitespace-nowrap tracking-wide">
                      {item.label}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>
        </div>

        <div className="space-y-3">
          <button
            type="button"
            title="Settings"
            onClick={() => {
              setActiveNav('settings')
              closeSidebarOnMobile()
            }}
            className={`flex w-full items-center rounded-full py-2.5 text-sm transition ${
              sidebarOpen ? 'gap-3 px-4 justify-start' : 'justify-center px-0'
            } ${
              activeNav === 'settings'
                ? 'bg-espresso text-cream-soft shadow-sm'
                : 'text-ink-muted hover:bg-card hover:text-ink'
            }`}
          >
            <Settings className="h-4 w-4 shrink-0" />
            {sidebarOpen && (
              <span className="font-subhead whitespace-nowrap tracking-wide">
                Settings
              </span>
            )}
          </button>

          {sidebarOpen ? (
            <div className="rounded-3xl bg-espresso p-5 text-cream-soft">
              <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-cream/55">
                Session
              </p>
              <p className="font-subhead mt-1.5 text-lg leading-snug">
                Need an ambulance right now?
              </p>
              <div className="mt-4 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShareOpen(true)
                    closeSidebarOnMobile()
                  }}
                  className="whitespace-nowrap shrink-0 rounded-full bg-slate-lavender px-3.5 py-1.5 text-xs font-medium text-white transition hover:opacity-90"
                >
                  Emergency QR
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex items-center gap-1 text-xs text-cream/65 transition hover:text-cream-soft"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              title="Sign out"
              onClick={handleLogout}
              className="flex w-full items-center justify-center rounded-full bg-espresso py-3 text-cream-soft transition hover:opacity-90"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </motion.aside>

            {/* Main Content */}
      <main className="min-w-0 flex-1 bg-espresso">
        {/* Curved Folder-Tab Top Navbar (Dark Espresso Strip + Curved Cream Title + Pill Tabs) */}
        <header className="relative flex flex-nowrap items-end justify-between gap-2 overflow-x-auto bg-espresso px-3 pt-3 lg:px-6 lg:gap-4">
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
          <div className="flex flex-1 flex-nowrap items-end gap-1.5 overflow-x-auto sm:gap-2">
            {TOP_TABS.map((tab) => {
              const Icon = tab.icon
              const active = activeNav !== "settings" && activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id)
                    if (tab.id === "Timeline") setActiveNav("timeline")
                    else if (tab.id === "Trips") setActiveNav("ambulance")
                    else setActiveNav("dashboard")
                  }}
                  className={`relative flex shrink-0 whitespace-nowrap items-center gap-1.5 px-3.5 sm:px-5 py-2.5 sm:py-3 text-xs font-medium transition ${
                    active
                      ? "text-ink"
                      : "mb-2.5 rounded-full bg-cream-soft/80 py-2 text-espresso/80 hover:bg-cream-soft hover:text-espresso"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="active-top-tab"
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

          {/* Right: Notifications & Clickable User Profile Avatar */}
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
              title="Open User Profile & Allergies"
              className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-slate-lavender text-xs font-semibold text-white shadow-sm ring-2 ring-transparent transition hover:ring-cream-soft/50"
            >
              {profile.photo ? (
                <img src={profile.photo} alt={displayName} className="h-full w-full object-cover" />
              ) : (
                displayName.charAt(0).toUpperCase()
              )}
            </button>
          </div>
        </header>

        {/* Curved Cream Page Canvas */}
        <div className="min-h-[calc(100vh-76px)] rounded-tr-[32px] bg-cream px-6 pb-10 pt-2 lg:px-10">

        <AnimatePresence mode="wait">
          {activeNav === 'settings' ? (
            <motion.section
              key="settings"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
              className="mt-8 max-w-2xl"
            >
              <h2 className="font-heading text-3xl font-bold text-ink">
                Account Settings
              </h2>
              <p className="font-subhead mt-1 text-sm text-ink-muted">
                Manage your CareSynapse profile, saved records, and privacy settings.
              </p>
              <div className="mt-6 space-y-4">
                <div className="rounded-3xl bg-card p-6 ring-1 ring-border-soft">
                  <p className="font-subhead text-base text-ink">Profile</p>
                  <p className="mt-1 text-xs text-ink-muted">
                    Signed in as <span className="font-medium text-ink">{displayName}</span> ({user.email || 'patient@caresynapse.bd'})
                  </p>
                </div>
                <div className="rounded-3xl bg-card p-6 ring-1 ring-border-soft">
                  <p className="font-subhead text-base text-ink">Saved Browser Records</p>
                  <p className="mt-1 text-xs text-ink-muted">
                    You currently have <span className="font-medium text-ink">{records.length}</span> saved record(s) stored in this browser.
                  </p>
                  {records.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setRecords([])}
                      className="mt-4 rounded-full bg-urgent/10 px-4 py-2 text-xs font-medium text-urgent ring-1 ring-urgent/25 transition hover:bg-urgent/15"
                    >
                      Clear All My Records
                    </button>
                  )}
                </div>
              </div>
            </motion.section>
          ) : activeTab === 'Timeline' || activeTab === 'Prescriptions' ? (
            <motion.section
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
              className="mt-8"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-heading text-3xl font-bold text-ink">
                    {activeTab === 'Prescriptions' ? 'Prescriptions' : 'Medical Timeline'}
                  </h2>
                  <p className="font-subhead mt-1 text-sm text-ink-muted">
                    {activeTab === 'Prescriptions'
                      ? 'Uploaded prescriptions organized by hospital & date'
                      : 'All your saved hospital visits, prescriptions, and test reports'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      resetForm(activeTab === 'Prescriptions' ? 'prescription' : 'visit')
                      setAddModalOpen(true)
                    }}
                    className="flex items-center gap-1.5 rounded-full bg-espresso px-4 py-2 text-xs font-medium text-cream-soft shadow-sm transition hover:opacity-90"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add record
                  </button>
                  <button
                    type="button"
                    onClick={() => setShareOpen(true)}
                    className="flex items-center gap-2 rounded-full bg-slate-lavender px-4 py-2 text-xs font-medium text-white shadow-sm transition hover:opacity-90"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    Share
                  </button>
                </div>
              </div>

              {visibleTimelineRecords.length === 0 ? (
                <div className="mt-8 flex flex-col items-center justify-center rounded-[32px] border border-dashed border-border-soft bg-card px-6 py-16 text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-card-warm text-slate-lavender">
                    <FileText className="h-6 w-6" />
                  </div>
                  <h3 className="font-subhead mt-4 text-2xl text-ink">
                    No {activeTab === 'Prescriptions' ? 'prescriptions' : 'records'} yet
                  </h3>
                  <p className="mt-2 max-w-md text-sm text-ink-muted">
                    Start by adding your past hospital visits, prescriptions, or test reports so CareSynapse can organize and track everything by hospital and date.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      resetForm(activeTab === 'Prescriptions' ? 'prescription' : 'visit')
                      setAddModalOpen(true)
                    }}
                    className="mt-6 flex items-center gap-2 rounded-full bg-espresso px-5 py-2.5 text-xs font-medium text-cream-soft shadow-sm transition hover:opacity-90"
                  >
                    <Plus className="h-4 w-4" />
                    Add your first record
                  </button>
                </div>
              ) : (
                <div className="mt-6 space-y-4">
                  {visibleTimelineRecords.map((rec) => (
                    <div
                      key={rec.id}
                      onClick={() => setSelectedRecord(rec)}
                      className="flex cursor-pointer gap-5 rounded-3xl bg-card p-6 ring-1 ring-border-soft transition hover:shadow-md hover:ring-slate-lavender/40"
                    >
                      <div className="flex w-32 shrink-0 flex-col items-start">
                        <span className="font-mono text-[11px] font-medium text-slate-lavender">
                          {rec.displayDate}
                        </span>
                        <span className="mt-2 rounded-full bg-card-warm px-2.5 py-0.5 font-mono text-[10px] text-ink-muted">
                          {rec.type}
                        </span>
                        <span className="mt-1.5 rounded-full bg-slate-lavender/15 px-2.5 py-0.5 font-mono text-[9px] text-slate-lavender">
                          {rec.source}
                        </span>
                      </div>

                      <div className="flex-1 border-l border-border-soft pl-5">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="font-subhead text-xl text-ink">{rec.hospital}</h3>
                            {rec.files && rec.files.length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-2">
                                {rec.files.map((f) => (
                                  <span
                                    key={f.id || f.name}
                                    className="inline-flex items-center gap-1.5 rounded-full bg-card-warm px-3 py-1 font-mono text-[10px] text-ink"
                                  >
                                    <FileText className="h-3 w-3 text-slate-lavender" />
                                    {f.name}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleDeleteRecord(rec.id); }}
                            title="Delete record"
                            className="rounded-full p-2 text-ink-muted transition hover:bg-urgent/10 hover:text-urgent"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        {rec.notes && (
                          <p className="mt-3 text-sm leading-relaxed text-ink/80">
                            {rec.notes}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.section>
          ) : (
            <motion.div
              key="overview"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
            >
              {(activeTab === 'Trips' || activeNav === 'ambulance') ? (
                <div className="mt-8">
                  <AmbulanceTrips user={user} />
                </div>
              ) : (
              <>
              <div className="mt-8 flex items-center justify-between">
                <h2 className="font-heading text-3xl font-bold text-ink">
                  My Recent Hospital Visits
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    resetForm('visit')
                    setAddModalOpen(true)
                  }}
                  className="flex items-center gap-1.5 rounded-full bg-slate-lavender px-4 py-2 text-xs font-medium text-white shadow-sm transition hover:opacity-90"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add record
                </button>
              </div>

              {records.length === 0 ? (
                <div className="mt-5 flex flex-col items-center justify-center rounded-[28px] border border-dashed border-border-soft bg-card px-6 py-12 text-center">
                  <p className="font-subhead text-xl text-ink">
                    Your timeline is empty
                  </p>
                  <p className="mt-1.5 max-w-md text-xs text-ink-muted">
                    Add your first hospital visit, prescription, or test report — it will appear here and stay saved in this browser.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      resetForm('visit')
                      setAddModalOpen(true)
                    }}
                    className="mt-4 flex items-center gap-1.5 rounded-full bg-espresso px-4 py-2 text-xs font-medium text-cream-soft transition hover:opacity-90"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add record
                  </button>
                </div>
              ) : (
                <div className="mt-5 grid gap-4 md:grid-cols-3">
                  {records.slice(0, 3).map((rec, idx) => {
                    const isDark = idx === 1
                    return (
                      <motion.div
                        key={rec.id}
                        whileHover={{ y: -3 }}
                        onClick={() => {
                          setActiveTab('Timeline')
                          setActiveNav('timeline')
                        }}
                        className={`flex cursor-pointer flex-col justify-between rounded-[28px] p-6 transition ${
                          isDark
                            ? 'bg-espresso text-cream-soft shadow-sm'
                            : 'bg-card text-ink ring-1 ring-border-soft hover:shadow-sm'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div
                            className={`flex h-9 w-9 items-center justify-center rounded-full ${
                              isDark ? 'bg-cream/10 text-cream-soft' : 'bg-card-warm text-ink'
                            }`}
                          >
                            <UserRound className="h-4 w-4" />
                          </div>
                          <div
                            className={`flex h-8 w-8 items-center justify-center rounded-full ${
                              isDark ? 'bg-cream/10 text-cream-soft' : 'bg-card-warm text-ink-muted'
                            }`}
                          >
                            <ArrowUpRight className="h-4 w-4" />
                          </div>
                        </div>

                        <div className="mt-8">
                          <h3 className="font-subhead text-2xl leading-snug">
                            {rec.hospital}
                          </h3>
                          <p
                            className={`mt-1 text-xs line-clamp-1 ${
                              isDark ? 'text-cream/65' : 'text-ink-muted'
                            }`}
                          >
                            {rec.notes || `${rec.files?.length || 0} file(s)`}
                          </p>
                        </div>

                        <div className="mt-5 flex flex-wrap gap-2">
                          <span
                            className={`rounded-full px-3 py-1 font-mono text-[10px] ${
                              isDark
                                ? 'bg-cream/10 text-cream/85'
                                : 'bg-card-warm text-ink-muted'
                            }`}
                          >
                            {rec.type}
                          </span>
                          <span
                            className={`rounded-full px-3 py-1 font-mono text-[10px] ${
                              isDark
                                ? 'bg-cream/10 text-cream/85'
                                : 'bg-card-warm text-ink-muted'
                            }`}
                          >
                            {rec.displayDate}
                          </span>
                        </div>
                      </motion.div>
                    )
                  })}
                </div>
              )}

              <div className="mt-6 grid gap-5 lg:grid-cols-12">
                <div className="rounded-[28px] bg-card p-6 ring-1 ring-border-soft lg:col-span-7">
                  <h3 className="font-heading text-2xl font-bold text-ink">
                    Total Saved Records
                  </h3>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                    {uniqueHospitalsCount} Hospital(s) Tracked · Browser Storage
                  </p>
                  <p className="font-heading mt-4 text-6xl font-bold text-ink">
                    {records.length}
                  </p>
                </div>

                <div className="rounded-[28px] bg-card p-6 ring-1 ring-border-soft lg:col-span-5">
                  <h3 className="font-heading text-2xl font-bold text-ink">
                    Quick Action
                  </h3>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                    Organize Your History
                  </p>
                  <div className="mt-4 space-y-3">
                    <button
                      type="button"
                      onClick={() => {
                        resetForm('prescription')
                        setAddModalOpen(true)
                      }}
                      className="flex w-full items-center justify-between rounded-2xl bg-slate-lavender px-4 py-3.5 text-left text-white transition hover:opacity-90"
                    >
                      <div>
                        <p className="font-subhead text-base">Upload Prescription</p>
                        <p className="text-[11px] text-white/80">1, 3 or more photos / PDFs</p>
                      </div>
                      <Plus className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        resetForm('report')
                        setAddModalOpen(true)
                      }}
                      className="flex w-full items-center justify-between rounded-2xl bg-espresso px-4 py-3.5 text-left text-cream-soft transition hover:opacity-90"
                    >
                      <div>
                        <p className="font-subhead text-base">Add Test Report</p>
                        <p className="text-[11px] text-cream/65">Log labs &amp; diagnostics</p>
                      </div>
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
              </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
        </div>
      </main>

      {/* Add a Past Record Modal — Separate Boxes + Multi-File + BD Hospital Autocomplete */}
      <AnimatePresence>
        {addModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/45 p-4 backdrop-blur-sm"
          >
            <motion.form
              onSubmit={handleSaveRecord}
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-[32px] bg-cream-soft shadow-xl ring-1 ring-border-soft"
            >
              {/* Header */}
              <div className="flex shrink-0 items-center justify-between border-b border-border-soft px-6 py-5">
                <div>
                  <h3 className="font-heading text-2xl font-bold text-ink">
                    Add record
                  </h3>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Select one or more boxes below — upload 1, 3, or more photos/PDFs per box.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="rounded-full p-1.5 text-ink-muted transition hover:bg-card hover:text-ink"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Scrollable Body */}
              <div data-lenis-prevent className="flex-1 space-y-5 overflow-y-auto overscroll-contain scroll-smooth p-6">
                {/* Hospital Autocomplete (Bangladesh Hospitals) */}
                <div className="relative">
                  <label className="font-subhead mb-1.5 block text-xs text-ink">
                    Hospital or clinic (Bangladesh)
                  </label>
                  <input
                    type="text"
                    required
                    value={hospital}
                    onFocus={() => setShowHospitalDropdown(true)}
                    onBlur={() => setTimeout(() => setShowHospitalDropdown(false), 160)}
                    onChange={(e) => {
                      setHospital(e.target.value)
                      setShowHospitalDropdown(true)
                    }}
                    placeholder="Type hospital name, e.g. po for Popular..."
                    className="w-full rounded-2xl bg-card px-4 py-2.5 text-sm text-ink outline-none ring-1 ring-border-soft transition focus:ring-2 focus:ring-slate-lavender"
                  />
                  {showHospitalDropdown && filteredHospitals.length > 0 && (
                    <div data-lenis-prevent className="absolute left-0 right-0 top-full z-20 mt-1.5 max-h-52 overflow-y-auto overscroll-contain scroll-smooth rounded-2xl bg-card p-1.5 shadow-lg ring-1 ring-border-soft">
                      {filteredHospitals.map((name) => (
                        <button
                          key={name}
                          type="button"
                          onMouseDown={() => {
                            setHospital(name)
                            setShowHospitalDropdown(false)
                          }}
                          className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs text-ink transition hover:bg-card-warm"
                        >
                          <span>{name}</span>
                          <span className="font-mono text-[9px] text-ink-muted">BD</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Separate Boxes for Hospital visit / Prescription / Test report */}
                <div className="space-y-3">
                  {SECTION_META.map((sec) => {
                    const Icon = sec.icon
                    const isOn = enabledSections[sec.key]
                    const data = sectionData[sec.key]
                    return (
                      <div
                        key={sec.key}
                        className={`rounded-2xl p-4 transition ring-1 ${
                          isOn
                            ? 'bg-card ring-slate-lavender/60 shadow-sm'
                            : 'bg-card/50 ring-border-soft'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => toggleSection(sec.key)}
                            className="flex flex-1 items-center gap-3 text-left"
                          >
                            <div
                              className={`flex h-9 w-9 items-center justify-center rounded-xl transition ${
                                isOn
                                  ? 'bg-espresso text-cream-soft'
                                  : 'bg-card-warm text-ink-muted'
                              }`}
                            >
                              <Icon className="h-4 w-4" />
                            </div>
                            <div>
                              <p className="font-subhead text-sm text-ink">{sec.label}</p>
                              <p className="text-[11px] text-ink-muted">
                                {isOn
                                  ? `${data.files.length} file(s) attached`
                                  : 'Click to include in this entry'}
                              </p>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => toggleSection(sec.key)}
                            className={`flex h-6 w-11 items-center rounded-full p-0.5 transition ${
                              isOn
                                ? 'bg-slate-lavender justify-end'
                                : 'bg-border-soft justify-start'
                            }`}
                          >
                            <span className="h-5 w-5 rounded-full bg-white shadow-sm" />
                          </button>
                        </div>

                        {isOn && (
                          <div className="mt-4 space-y-3 border-t border-border-soft pt-4">
                            <div className="grid gap-3 sm:grid-cols-2">
                              <div>
                                <label className="font-subhead mb-1 block text-[11px] text-ink-muted">
                                  {sec.dateLabel}
                                </label>
                                <input
                                  type="date"
                                  required
                                  value={data.date}
                                  onChange={(e) => handleSectionDate(sec.key, e.target.value)}
                                  className="w-full rounded-xl bg-cream-soft px-3 py-2 text-xs text-ink outline-none ring-1 ring-border-soft focus:ring-2 focus:ring-slate-lavender"
                                />
                              </div>

                              <div className="flex flex-col justify-end">
                                <input
                                  ref={fileRefs[sec.key]}
                                  type="file"
                                  multiple
                                  accept="image/*,.pdf"
                                  onChange={(e) => handleSectionFiles(sec.key, e)}
                                  className="hidden"
                                />
                                <button
                                  type="button"
                                  onClick={() => fileRefs[sec.key].current?.click()}
                                  className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-lavender/60 bg-cream-soft px-3 py-2 text-xs font-medium text-ink transition hover:bg-card-warm"
                                >
                                  <Upload className="h-3.5 w-3.5 text-slate-lavender" />
                                  Add photos / PDFs (1 or more)
                                </button>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleAddDemoFile(sec.key)}
                                className="inline-flex items-center gap-1 rounded-full bg-slate-lavender/10 px-2.5 py-1 text-[10px] font-medium text-slate-lavender hover:bg-slate-lavender/20"
                              >
                                <FlaskConical className="h-3 w-3" />
                                + Add demo file
                              </button>

                              {data.files.map((f) => (
                                <span
                                  key={f.id}
                                  className="inline-flex items-center gap-1.5 rounded-full bg-card-warm px-2.5 py-1 font-mono text-[10px] text-ink"
                                >
                                  <FileText className="h-3 w-3 text-slate-lavender" />
                                  <span className="max-w-[140px] truncate">{f.name}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveFile(sec.key, f.id)}
                                    className="text-ink-muted hover:text-urgent"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>

                {/* Shared Notes */}
                <div>
                  <label className="font-subhead mb-1.5 block text-xs text-ink">
                    What was it for? <span className="text-ink-muted">(optional)</span>
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Fever checkup, CBC test, or Dr. Rahman follow-up..."
                    className="w-full rounded-2xl bg-card px-4 py-2.5 text-sm text-ink outline-none ring-1 ring-border-soft transition focus:ring-2 focus:ring-slate-lavender"
                  />
                </div>

                <div className="flex items-start gap-2.5 rounded-2xl bg-slate-lavender/12 px-4 py-3 text-xs text-ink/80 ring-1 ring-slate-lavender/25">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-lavender" />
                  <p>
                    This will be marked <strong className="font-semibold text-ink">Added by you</strong>. A doctor can confirm it later. It never replaces a hospital record.
                  </p>
                </div>
              </div>

              {/* Footer */}
              <div className="flex shrink-0 items-center justify-end gap-3 border-t border-border-soft px-6 py-4">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="rounded-full bg-card px-5 py-2.5 text-xs font-medium text-ink ring-1 ring-border-soft transition hover:bg-card-warm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={selectedSectionCount === 0}
                  className="rounded-full bg-espresso px-6 py-2.5 text-xs font-medium text-cream-soft shadow-sm transition hover:opacity-90 disabled:opacity-40"
                >
                  Save {selectedSectionCount > 1 ? `${selectedSectionCount} records ` : ''}to my timeline
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Share QR Modal */}
      <AnimatePresence>
        {shareOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/45 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              className="w-full max-w-md rounded-[32px] bg-cream-soft p-7 shadow-xl ring-1 ring-border-soft"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-heading text-2xl font-bold text-ink">
                    Share Medical History
                  </h3>
                  <p className="font-subhead mt-1 text-xs text-ink-muted">
                    Toggle what clinicians can access via this temporary QR pass.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShareOpen(false)}
                  className="rounded-full p-1.5 text-ink-muted transition hover:bg-card hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-5 flex items-center gap-4 rounded-2xl bg-espresso p-4 text-cream-soft">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-cream-soft text-espresso">
                  <QRCodeSVG value="https://caresynapse.bd/share/CS-2026-9841" size={68} level="M" bgColor="transparent" fgColor="#2D241E" />
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-cream/55">
                    Pass ID · Simulated
                  </p>
                  <p className="font-mono mt-1 text-sm font-medium">CS-2026-9841</p>
                  <p className="mt-1 text-[11px] text-cream/70">
                    Expires in 15 minutes
                  </p>
                </div>
              </div>

              <div className="mt-5 space-y-2.5">
                {consents.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleConsent(item.id)}
                    className="flex w-full items-center justify-between rounded-2xl bg-card px-4 py-3 text-left ring-1 ring-border-soft transition hover:bg-card-warm"
                  >
                    <div>
                      <p className="font-subhead text-sm text-ink">{item.label}</p>
                      <p className="text-[11px] text-ink-muted">{item.desc}</p>
                    </div>
                    <span
                      className={`flex h-6 w-11 items-center rounded-full p-0.5 transition ${
                        item.enabled ? 'bg-slate-lavender justify-end' : 'bg-border-soft justify-start'
                      }`}
                    >
                      <span className="h-5 w-5 rounded-full bg-white shadow-sm" />
                    </span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleCopyLink}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-espresso py-3 text-xs font-medium text-cream-soft transition hover:opacity-90"
              >
                {copied ? <Check className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
                {copied ? 'Secure Link Copied' : 'Copy Temporary Access Link'}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Redesigned User Profile & Medical Info Modal */}
      <AnimatePresence>
        {profileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/45 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-[32px] bg-cream shadow-2xl ring-1 ring-border-soft"
            >
              {/* Top Bar */}
              <div className="flex shrink-0 items-center justify-between border-b border-border-soft bg-cream-soft px-6 py-4">
                <div className="flex items-center gap-2.5">
                  <span className="font-heading text-xl font-bold text-ink">
                    {editingProfile ? "Edit Profile & Medical Info" : "My Profile"}
                  </span>
                  {profileSaved && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-lavender/15 px-2.5 py-0.5 text-[10px] font-medium text-slate-lavender">
                      <Check className="h-3 w-3" /> Saved
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingProfile(false)
                    setProfileOpen(false)
                  }}
                  className="rounded-full p-1.5 text-ink-muted transition hover:bg-card hover:text-ink"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Scrollable Bento Grid Body */}
              <div
                data-lenis-prevent
                className="flex-1 overflow-y-auto overscroll-contain scroll-smooth p-6"
              >
                {editingProfile ? (
                  /* EDIT MODE */
                  <div className="space-y-5">
                    {/* Avatar Upload */}
                    <div className="flex items-center gap-4 rounded-3xl bg-card p-5 ring-1 ring-border-soft">
                      <input
                        ref={profilePhotoRef}
                        type="file"
                        accept="image/*"
                        onChange={handleProfilePhoto}
                        className="hidden"
                      />
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-lavender text-xl font-semibold text-white ring-2 ring-cream">
                        {profile.photo ? (
                          <img src={profile.photo} alt={displayName} className="h-full w-full object-cover" />
                        ) : (
                          displayName.charAt(0).toUpperCase()
                        )}
                      </div>
                      <div>
                        <p className="font-subhead text-base text-ink">{displayName}</p>
                        <button
                          type="button"
                          onClick={() => profilePhotoRef.current?.click()}
                          className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-cream-soft px-3 py-1 text-xs font-medium text-ink ring-1 ring-border-soft transition hover:bg-card-warm"
                        >
                          <Upload className="h-3 w-3 text-slate-lavender" />
                          Change profile photo
                        </button>
                      </div>
                    </div>

                    {/* Basic Medical Info */}
                    <div className="rounded-3xl bg-card p-5 ring-1 ring-border-soft">
                      <p className="font-heading mb-4 text-lg font-bold text-ink">Medical Information</p>
                      <div className="grid gap-3.5 sm:grid-cols-2">
                        <div>
                          <label className="font-subhead mb-1 block text-xs text-ink-muted">Blood Group</label>
                          <input
                            type="text"
                            value={profile.bloodGroup}
                            onChange={(e) => setProfile((p) => ({ ...p, bloodGroup: e.target.value }))}
                            placeholder="e.g. O+, A+, B-"
                            className="w-full rounded-xl bg-cream-soft px-3.5 py-2 text-xs text-ink outline-none ring-1 ring-border-soft focus:ring-2 focus:ring-slate-lavender"
                          />
                        </div>
                        <div>
                          <label className="font-subhead mb-1 block text-xs text-ink-muted">Age</label>
                          <input
                            type="text"
                            value={profile.age}
                            onChange={(e) => setProfile((p) => ({ ...p, age: e.target.value }))}
                            placeholder="e.g. 22"
                            className="w-full rounded-xl bg-cream-soft px-3.5 py-2 text-xs text-ink outline-none ring-1 ring-border-soft focus:ring-2 focus:ring-slate-lavender"
                          />
                        </div>
                        <div>
                          <label className="font-subhead mb-1 block text-xs text-ink-muted">Emergency Contact</label>
                          <input
                            type="text"
                            value={profile.emergencyContact}
                            onChange={(e) => setProfile((p) => ({ ...p, emergencyContact: e.target.value }))}
                            placeholder="e.g. +880 17XX-XXXXXX"
                            className="w-full rounded-xl bg-cream-soft px-3.5 py-2 text-xs text-ink outline-none ring-1 ring-border-soft focus:ring-2 focus:ring-slate-lavender"
                          />
                        </div>
                        <div>
                          <label className="font-subhead mb-1 block text-xs text-ink-muted">City / Location</label>
                          <input
                            type="text"
                            value={profile.location}
                            onChange={(e) => setProfile((p) => ({ ...p, location: e.target.value }))}
                            placeholder="e.g. Dhaka, Bangladesh"
                            className="w-full rounded-xl bg-cream-soft px-3.5 py-2 text-xs text-ink outline-none ring-1 ring-border-soft focus:ring-2 focus:ring-slate-lavender"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="font-subhead mb-1 block text-xs text-ink-muted">Ongoing Conditions (optional)</label>
                          <input
                            type="text"
                            value={profile.conditions}
                            onChange={(e) => setProfile((p) => ({ ...p, conditions: e.target.value }))}
                            placeholder="e.g. Asthma, Migraine, Hypertension..."
                            className="w-full rounded-xl bg-cream-soft px-3.5 py-2 text-xs text-ink outline-none ring-1 ring-border-soft focus:ring-2 focus:ring-slate-lavender"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Allergies Toggle Chips + Specific Food Writing Input */}
                    <div className="rounded-3xl bg-card p-5 ring-1 ring-border-soft">
                      <p className="font-heading text-lg font-bold text-ink">Allergies</p>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        Tap any allergy that applies to you:
                      </p>

                      <div className="mt-3.5 flex flex-wrap gap-2">
                        {ALLERGY_OPTIONS.map((item) => {
                          const selected = profile.selectedAllergies.includes(item)
                          return (
                            <button
                              key={item}
                              type="button"
                              onClick={() => toggleAllergyOption(item)}
                              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                                selected
                                  ? "bg-espresso text-cream-soft shadow-sm"
                                  : "bg-cream-soft text-ink-muted ring-1 ring-border-soft hover:bg-card-warm hover:text-ink"
                              }`}
                            >
                              {selected ? "✓ " : ""}{item}
                            </button>
                          )
                        })}
                      </div>

                      <div className="mt-4">
                        <label className="font-subhead mb-1 block text-xs text-ink">
                          Specific food allergy <span className="text-ink-muted">(write exact food names)</span>
                        </label>
                        <input
                          type="text"
                          value={profile.specificFoodAllergy}
                          onChange={(e) => setProfile((p) => ({ ...p, specificFoodAllergy: e.target.value }))}
                          placeholder="e.g. Hilsa fish, Eggplant, Beef, Shrimp..."
                          className="w-full rounded-xl bg-cream-soft px-3.5 py-2.5 text-xs text-ink outline-none ring-1 ring-border-soft focus:ring-2 focus:ring-slate-lavender"
                        />
                      </div>

                      <div className="mt-3">
                        <label className="font-subhead mb-1 block text-xs text-ink">
                          Reaction / additional notes <span className="text-ink-muted">(optional)</span>
                        </label>
                        <textarea
                          rows={2}
                          value={profile.otherAllergyNotes}
                          onChange={(e) => setProfile((p) => ({ ...p, otherAllergyNotes: e.target.value }))}
                          placeholder="e.g. Sneezing with dust, mild rash from shellfish..."
                          className="w-full rounded-xl bg-cream-soft px-3.5 py-2 text-xs text-ink outline-none ring-1 ring-border-soft focus:ring-2 focus:ring-slate-lavender"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  /* VIEW MODE — Reference Clean Bento Layout (No Cover Photo) */
                  <div className="grid gap-4 md:grid-cols-12">
                    {/* Left Top: Profile Identity Card */}
                    <div className="flex flex-col items-center rounded-3xl bg-card p-6 text-center ring-1 ring-border-soft md:col-span-6">
                      <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-slate-lavender text-3xl font-semibold text-white shadow-sm ring-4 ring-cream">
                        {profile.photo ? (
                          <img src={profile.photo} alt={displayName} className="h-full w-full object-cover" />
                        ) : (
                          displayName.charAt(0).toUpperCase()
                        )}
                      </div>
                      <p className="mt-3 font-mono text-[10px] text-ink-muted">
                        @{displayName.toLowerCase().replace(/\s+/g, "")}
                      </p>
                      <h3 className="font-heading mt-0.5 text-2xl font-bold text-ink">
                        {displayName}
                      </h3>
                      <p className="mt-1 text-xs text-ink-muted">
                        {user.email || "patient@caresynapse.bd"} · {profile.location}
                      </p>

                      <div className="mt-5 flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setProfileOpen(false)
                            setShareOpen(true)
                          }}
                          className="rounded-full bg-slate-lavender px-5 py-2 text-xs font-medium text-white shadow-sm transition hover:opacity-90"
                        >
                          Share QR
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingProfile(true)}
                          className="rounded-full bg-cream-soft px-5 py-2 text-xs font-medium text-ink ring-1 ring-border-soft transition hover:bg-card-warm"
                        >
                          Edit profile
                        </button>
                      </div>
                    </div>

                    {/* Right Top: Allergies Chips Card */}
                    <div className="rounded-3xl bg-card p-6 ring-1 ring-border-soft md:col-span-6">
                      <div className="flex items-center justify-between">
                        <h4 className="font-heading text-lg font-bold text-ink">Allergies</h4>
                        <button
                          type="button"
                          onClick={() => setEditingProfile(true)}
                          className="text-[11px] font-medium text-slate-lavender hover:underline"
                        >
                          Edit
                        </button>
                      </div>

                      {allAllergyChips.length === 0 ? (
                        <p className="mt-4 text-xs text-ink-muted">
                          No allergies added yet. Click <strong className="text-ink">Edit profile</strong> to select dust, food, or medication allergies.
                        </p>
                      ) : (
                        <div className="mt-4 flex flex-wrap gap-2">
                          {allAllergyChips.map((chip) => (
                            <span
                              key={chip}
                              className="rounded-xl bg-cream-soft px-3 py-1.5 text-xs font-medium text-ink ring-1 ring-border-soft"
                            >
                              {chip}
                            </span>
                          ))}
                        </div>
                      )}

                      {profile.otherAllergyNotes && (
                        <p className="mt-4 rounded-2xl bg-cream-soft px-3.5 py-2.5 text-[11px] leading-relaxed text-ink-muted">
                          {profile.otherAllergyNotes}
                        </p>
                      )}
                    </div>

                    {/* Left Bottom: Medical Info Card */}
                    <div className="rounded-3xl bg-card p-6 ring-1 ring-border-soft md:col-span-6">
                      <h4 className="font-heading text-lg font-bold text-ink">Medical Info</h4>
                      <div className="mt-4 space-y-3 text-xs">
                        <div className="flex items-center justify-between border-b border-border-soft pb-2.5">
                          <span className="text-ink-muted">Blood Group</span>
                          <span className="font-mono font-medium text-ink">{profile.bloodGroup || "Not set"}</span>
                        </div>
                        <div className="flex items-center justify-between border-b border-border-soft pb-2.5">
                          <span className="text-ink-muted">Age</span>
                          <span className="font-medium text-ink">{profile.age || "Not set"}</span>
                        </div>
                        <div className="flex items-center justify-between border-b border-border-soft pb-2.5">
                          <span className="text-ink-muted">Emergency Contact</span>
                          <span className="font-mono font-medium text-ink">{profile.emergencyContact || "Not set"}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-ink-muted">Ongoing Conditions</span>
                          <span className="font-medium text-ink">{profile.conditions || "None logged"}</span>
                        </div>
                      </div>
                    </div>

                    {/* Right Bottom: Saved Records Summary */}
                    <div className="rounded-3xl bg-card p-6 ring-1 ring-border-soft md:col-span-6">
                      <h4 className="font-heading text-lg font-bold text-ink">Saved Records</h4>
                      <p className="mt-1 text-xs text-ink-muted">
                        Linked directly to your CareSynapse timeline
                      </p>
                      <div className="mt-5 grid grid-cols-2 gap-3">
                        <div className="rounded-2xl bg-cream-soft p-4">
                          <p className="font-heading text-3xl font-bold text-ink">{records.length}</p>
                          <p className="mt-0.5 text-[11px] text-ink-muted">Total Records</p>
                        </div>
                        <div className="rounded-2xl bg-cream-soft p-4">
                          <p className="font-heading text-3xl font-bold text-ink">{uniqueHospitalsCount}</p>
                          <p className="mt-0.5 text-[11px] text-ink-muted">Hospitals</p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Footer (only in Edit mode) */}
              {editingProfile && (
                <div className="flex shrink-0 items-center justify-end gap-3 border-t border-border-soft bg-cream-soft px-6 py-4">
                  <button
                    type="button"
                    onClick={() => setEditingProfile(false)}
                    className="rounded-full bg-card px-5 py-2 text-xs font-medium text-ink ring-1 ring-border-soft transition hover:bg-card-warm"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveProfile}
                    className="rounded-full bg-espresso px-6 py-2 text-xs font-medium text-cream-soft shadow-sm transition hover:opacity-90"
                  >
                    Save Profile
                  </button>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>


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
              <p className="truncate text-sm font-semibold text-ink">
                {previewFile.name}
              </p>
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
                  <p className="font-heading text-lg font-semibold text-ink-muted">
                    No pic
                  </p>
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
                  <span className="rounded-full bg-slate-lavender/15 px-2.5 py-0.5 font-mono text-[10px] text-slate-lavender">
                    {selectedRecord.source}
                  </span>
                </div>
                <h3 className="font-heading mt-3 text-2xl font-bold text-ink">
                  {selectedRecord.hospital}
                </h3>
                <p className="mt-1 font-mono text-xs text-slate-lavender">
                  {selectedRecord.displayDate}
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
                Notes / Summary
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-ink">
                {selectedRecord.notes || "No notes added for this record."}
              </p>
            </div>

            {selectedRecord.files && selectedRecord.files.length > 0 && (
              <div className="mt-4">
                <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  Attached Files ({selectedRecord.files.length})
                </p>
                <div className="mt-2 space-y-2">
                  {selectedRecord.files.map((f, idx) => {
                    const fileName = typeof f === "string" ? f : f.name;
                    const fileSrc =
                      typeof f === "object" && f
                        ? f.dataUrl || f.url || f.preview || f.src || null
                        : null;
                    return (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-3 rounded-2xl bg-card px-3.5 py-2.5 ring-1 ring-border-soft"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <FileText className="h-4 w-4 shrink-0 text-slate-lavender" />
                          <span className="truncate text-xs font-medium text-ink">
                            {fileName}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          {typeof f !== "string" && f.size && (
                            <span className="font-mono text-[10px] text-ink-muted">
                              {f.size}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewFile({
                                name: fileName,
                                src: fileSrc,
                              })
                            }
                            className="rounded-full bg-slate-lavender/15 px-3 py-1 text-[10px] font-medium text-slate-lavender transition hover:bg-slate-lavender hover:text-white"
                          >
                            See photo
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const id = selectedRecord.id;
                  setSelectedRecord(null);
                  handleDeleteRecord(id);
                }}
                className="flex items-center gap-1.5 rounded-full bg-card-warm px-4 py-2 text-xs font-medium text-ink-muted transition hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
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
    </div>
  )
}