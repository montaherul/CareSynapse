import { useEffect, useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Ambulance,
  MapPin,
  Phone,
  Clock,
  ShieldAlert,
  CheckCircle2,
  Navigation,
  Hospital,
  Plus,
  X,
  User,
  ChevronDown,
  Loader2,
} from 'lucide-react'

const AMBULANCE_TYPES = [
  { id: 'bls', label: 'Basic Life Support (BLS)', desc: 'Oxygen, stretcher & paramedic', eta: '8–12 min' },
  { id: 'als', label: 'ICU / Advanced (ALS)', desc: 'Ventilator, monitor & doctor', eta: '12–18 min' },
  { id: 'neo', label: 'Neonatal Ambulance', desc: 'Incubator & pediatric care', eta: '15–20 min' },
  { id: 'ac', label: 'Standard AC Transfer', desc: 'Scheduled hospital transfer', eta: '10–15 min' },
]

const DHAKA_HOSPITALS = [
  'Dhaka Medical College Hospital (DMCH)',
  'Square Hospital Ltd., Panthapath',
  'Evercare Hospital Dhaka, Bashundhara',
  'United Hospital Limited, Gulshan',
  'BSMMU (PG Hospital), Shahbagh',
  'Labaid Specialized Hospital, Dhanmondi',
  'Ibn Sina Hospital, Dhanmondi',
  'Kurmitola General Hospital',
  'Holy Family Red Crescent Medical College Hospital',
  'Bangladesh Specialized Hospital, Shyamoli',
  'Popular Medical College Hospital, Dhanmondi',
  'Mugda Medical College & Hospital',
  'Mitford Hospital (Sir Salimullah Medical College)',
  'National Institute of Cardiovascular Diseases (NICVD)',
  'National Institute of Neurosciences (NINS)',
]

// Exact 4-stage flow:
// 0: Requested -> 1: Driver Assigned -> 2: Heading to Pickup (Driver -> You) -> 3: En Route (You -> Hospital) -> 4: Arrived
const STATUS_STEPS = [
  'Requested',
  'Driver Assigned',
  'Heading to Pickup',
  'En Route',
  'Arrived',
]

// Shared key so both Patient & Driver tabs/profiles on the same browser stay in sync
const SHARED_TRIPS_KEY = 'caresynapse_live_ambulance_trips'

const INITIAL_TRIPS = [
  {
    id: 'TRP-2041',
    type: 'Basic Life Support (BLS)',
    pickup: 'Lalbagh, Dhaka',
    hospital: 'Dhaka Medical College Hospital (DMCH)',
    driver: 'Kamrul Islam',
    plate: 'DHK-METRO-CHA-71-4821',
    phone: '+880 1711-000112',
    status: 'Arrived',
    date: '18 Dec 2026, 09:15 PM',
    eta: 'Completed',
  },
]

function AmbulanceProgressTrack({ status }) {
  const stepIndex = Math.max(0, STATUS_STEPS.indexOf(status))
  // Ambulance position along the track:
  // 0 (Requested): 6%
  // 1 (Driver Assigned): 26%
  // 2 (Heading to Pickup - arrives at You): 46%
  // 3 (En Route - moving toward Hospital): 74%
  // 4 (Arrived at Hospital): 94%
  const positions = [6, 26, 46, 74, 94]
  const targetPercent = positions[stepIndex] ?? 6
  const fillPercent = [8, 30, 50, 78, 100][stepIndex] ?? 8

  const statusText =
    stepIndex === 0
      ? 'Searching for the nearest available ambulance...'
      : stepIndex === 1
      ? 'Driver assigned! Waiting for driver to start heading to you...'
      : stepIndex === 2
      ? 'Ambulance is at your pickup point / heading to you...'
      : stepIndex === 3
      ? 'Picked up · Moving smoothly toward destination hospital...'
      : 'Arrived safely at destination hospital.'

  return (
    <div className="space-y-2.5">
      <div className="relative h-12 w-full rounded-full bg-[#EFEBE3] border border-[#DDD5C9] p-1.5 shadow-inner overflow-hidden">
        <div className="relative h-full w-full rounded-full bg-[#E6E0D6] overflow-hidden">
          {/* Smooth progress fill */}
          <motion.div
            className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#8E8BA7]/75 via-[#8E8BA7] to-[#726F8C]"
            initial={false}
            animate={{ width: `${fillPercent}%` }}
            transition={{ duration: 2.2, ease: [0.22, 1, 0.36, 1] }}
          />

          {/* Dashed road markings */}
          <div
            className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[2px] opacity-35"
            style={{
              backgroundImage:
                'repeating-linear-gradient(to right, #1E1715 0, #1E1715 10px, transparent 10px, transparent 22px)',
            }}
          />

          {/* Waypoint: You (Pickup) at 46% */}
          <div
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 z-10"
            style={{ left: '46%' }}
            title="You (Pickup)"
          >
            <div
              className={`h-6 w-6 rounded-full border-2 flex items-center justify-center transition-colors duration-700 ${
                stepIndex >= 2
                  ? 'bg-[#1E1715] border-[#F4F1EB] text-[#F4F1EB]'
                  : 'bg-[#F4F1EB] border-[#1E1715] text-[#1E1715]'
              }`}
            >
              <User size={11} />
            </div>
          </div>

          {/* Waypoint: Hospital (Destination) at 95% */}
          <div
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 z-10"
            style={{ left: '95%' }}
            title="Destination Hospital"
          >
            <div
              className={`h-6 w-6 rounded-full border-2 flex items-center justify-center transition-colors duration-700 ${
                stepIndex === 4
                  ? 'bg-[#1E1715] border-[#F4F1EB] text-[#F4F1EB]'
                  : 'bg-white border-[#8E8BA7] text-[#1E1715]'
              }`}
            >
              <Hospital size={11} />
            </div>
          </div>

          {/* Smoothly gliding Ambulance Icon */}
          <motion.div
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 z-20"
            initial={false}
            animate={{ left: `${targetPercent}%` }}
            transition={{ duration: 2.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <motion.div
              animate={stepIndex < 4 ? { y: [0, -1.5, 0] } : { y: 0 }}
              transition={{ repeat: Infinity, duration: 0.9, ease: 'easeInOut' }}
              className="relative flex items-center justify-center h-7 w-9 rounded-full bg-[#1E1715] text-[#F4F1EB] border border-[#F4F1EB] shadow-md"
            >
              {stepIndex < 4 && (
                <>
                  <span className="absolute -top-0.5 right-2 h-2 w-2 rounded-full bg-[#E57373] animate-ping" />
                  <span className="absolute -top-0.5 right-2 h-2 w-2 rounded-full bg-[#E57373]" />
                </>
              )}
              <Ambulance size={15} />
            </motion.div>
          </motion.div>
        </div>
      </div>

      {/* Labels */}
      <div className="grid grid-cols-5 text-[10px] sm:text-[11px] font-medium px-1 gap-1">
        {STATUS_STEPS.map((step, i) => (
          <span
            key={step}
            className={`${i === 4 ? 'text-right' : i === 0 ? 'text-left' : 'text-center'} ${
              i <= stepIndex ? 'text-[#1E1715]' : 'text-[#9A8E86]'
            }`}
          >
            {step}
          </span>
        ))}
      </div>
      <p className="text-xs text-[#6B5F59] px-1">{statusText}</p>
    </div>
  )
}

export default function AmbulanceTrips({ user = {} }) {
  const [trips, setTrips] = useState(() => {
    try {
      const saved = localStorage.getItem(SHARED_TRIPS_KEY)
      return saved ? JSON.parse(saved) : INITIAL_TRIPS
    } catch {
      return INITIAL_TRIPS
    }
  })

  const [selectedType, setSelectedType] = useState('bls')
  const [pickup, setPickup] = useState('')
  const [hospital, setHospital] = useState('')
  const [hospitalDropdownOpen, setHospitalDropdownOpen] = useState(false)
  const [phone, setPhone] = useState(user.phone || '')
  const [notes, setNotes] = useState('')
  const [showForm, setShowForm] = useState(false)
  const dropdownRef = useRef(null)

  // Persist & broadcast changes to other tabs (e.g., Driver Portal)
  const saveTrips = (updater) => {
    setTrips((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater
      try {
        localStorage.setItem(SHARED_TRIPS_KEY, JSON.stringify(next))
      } catch {
        // ignore storage errors
      }
      return next
    })
  }

  // Listen for updates from Driver Portal in another tab
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === SHARED_TRIPS_KEY && e.newValue) {
        try {
          setTrips(JSON.parse(e.newValue))
        } catch {
          // ignore
        }
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // Close hospital dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setHospitalDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const filteredHospitals = DHAKA_HOSPITALS.filter((h) =>
    h.toLowerCase().includes(hospital.trim().toLowerCase())
  )

  const activeTrip = trips.find((t) => t.status !== 'Arrived' && t.status !== 'Cancelled')

  const handleRequest = (e) => {
    e.preventDefault()
    if (!pickup.trim() || !hospital.trim()) return

    const typeObj = AMBULANCE_TYPES.find((t) => t.id === selectedType)
    const tripId = `TRP-${Math.floor(2050 + Math.random() * 800)}`

    // Step 1: Create trip as "Requested" (no driver name yet)
    const newTrip = {
      id: tripId,
      type: typeObj.label,
      pickup: pickup.trim(),
      hospital: hospital.trim(),
      phone: phone.trim() || '+880 1700-000000',
      notes: notes.trim(),
      driver: null,
      plate: null,
      status: 'Requested',
      date: new Date().toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      eta: 'Assigning...',
    }

    saveTrips((prev) => [newTrip, ...prev])
    setPickup('')
    setHospital('')
    setNotes('')
    setShowForm(false)

    // Step 2: Slowly transition from "Requested" -> "Driver Assigned" and reveal driver name
    setTimeout(() => {
      saveTrips((prev) =>
        prev.map((t) =>
          t.id === tripId && t.status === 'Requested'
            ? {
                ...t,
                status: 'Driver Assigned',
                driver: 'Rafiqul Alam (Simulated)',
                plate: 'DHK-METRO-CHA-71-9042',
                eta: typeObj.eta,
              }
            : t
        )
      )
    }, 2600)
  }

  const advanceStatus = (id) => {
    saveTrips((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t
        const idx = STATUS_STEPS.indexOf(t.status)
        if (idx < STATUS_STEPS.length - 1) {
          const next = STATUS_STEPS[idx + 1]
          return {
            ...t,
            status: next,
            driver: t.driver || 'Rafiqul Alam (Simulated)',
            plate: t.plate || 'DHK-METRO-CHA-71-9042',
            eta:
              next === 'Driver Assigned'
                ? '10–12 min'
                : next === 'Heading to Pickup'
                ? '5 min to you'
                : next === 'En Route'
                ? '8 min to hospital'
                : 'Completed',
          }
        }
        return t
      })
    )
  }

  const cancelTrip = (id) => {
    saveTrips((prev) =>
      prev.map((t) => (t.id === id ? { ...t, status: 'Cancelled', eta: 'Cancelled' } : t))
    )
  }

  const nextActionLabel = (status) => {
    switch (status) {
      case 'Requested':
        return 'Assign Driver →'
      case 'Driver Assigned':
        return 'Driver → Me (Heading to Pickup) →'
      case 'Heading to Pickup':
        return 'Picked Up → Go to Hospital →'
      case 'En Route':
        return 'Mark Arrived at Hospital ✓'
      default:
        return 'Update Status →'
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1
            className="text-3xl md:text-4xl font-semibold text-[#1E1715]"
            style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
          >
            Ambulance & Emergency Trips
          </h1>
          <p className="text-xs uppercase tracking-[0.16em] text-[#6B5F59] mt-1">
            24/7 Dispatch · Live Tracking · Dhaka Network
          </p>
        </div>

        <button
          onClick={() => setShowForm((s) => !s)}
          className="inline-flex items-center gap-2 rounded-full bg-[#1E1715] px-5 py-2.5 text-sm font-medium text-[#F4F1EB] hover:bg-[#322723] transition cursor-pointer shadow-sm"
        >
          {showForm ? <X size={16} /> : <Plus size={16} />}
          {showForm ? 'Close Form' : 'Request Ambulance'}
        </button>
      </div>

      {/* Emergency Banner */}
      {!activeTrip && (
        <div className="rounded-3xl bg-[#1E1715] text-[#F4F1EB] p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="h-12 w-12 rounded-2xl bg-[#8E8BA7]/25 flex items-center justify-center shrink-0">
              <ShieldAlert className="text-[#C8C5DB]" size={24} />
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#C8C5DB]">
                Immediate Dispatch
              </p>
              <h2
                className="text-2xl font-semibold mt-0.5"
                style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
              >
                Need an ambulance right now?
              </h2>
              <p className="text-sm text-[#D6CFC9] mt-1">
                Select an ambulance type and enter your pickup location to alert the nearest driver.
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowForm(true)}
            className="inline-flex items-center gap-2 rounded-full bg-[#8E8BA7] px-6 py-3 text-sm font-medium text-white hover:bg-[#7D7A96] transition shrink-0 cursor-pointer"
          >
            <Ambulance size={18} />
            Dispatch Now
          </button>
        </div>
      )}

      {/* Request Form */}
      <AnimatePresence>
        {showForm && (
          <motion.form
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            onSubmit={handleRequest}
            className="rounded-3xl bg-white border border-[#E5DFD6] p-6 space-y-5 shadow-sm"
          >
            <h3
              className="text-2xl font-semibold text-[#1E1715]"
              style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
            >
              Book an Ambulance
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {AMBULANCE_TYPES.map((t) => {
                const active = selectedType === t.id
                return (
                  <button
                    type="button"
                    key={t.id}
                    onClick={() => setSelectedType(t.id)}
                    className={`text-left p-4 rounded-2xl border transition cursor-pointer ${
                      active
                        ? 'border-[#8E8BA7] bg-[#8E8BA7]/10'
                        : 'border-[#E5DFD6] bg-[#FAF8F4] hover:border-[#C8C0B4]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-sm text-[#1E1715]">{t.label}</span>
                      <span className="text-[11px] uppercase tracking-wider text-[#6B5F59]">
                        {t.eta}
                      </span>
                    </div>
                    <p className="text-xs text-[#6B5F59] mt-1">{t.desc}</p>
                  </button>
                )
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#4A403B] flex items-center gap-1.5">
                  <MapPin size={14} /> Pickup Location *
                </span>
                <input
                  required
                  value={pickup}
                  onChange={(e) => setPickup(e.target.value)}
                  placeholder="e.g. House 12, Road 4, Lalbagh, Dhaka"
                  className="w-full rounded-xl border border-[#DDD5C9] bg-[#FAF8F4] px-4 py-2.5 text-sm text-[#1E1715] focus:outline-none focus:border-[#8E8BA7]"
                />
              </label>

              {/* Destination Hospital Dropdown */}
              <div className="relative space-y-1.5" ref={dropdownRef}>
                <span className="text-xs font-medium text-[#4A403B] flex items-center gap-1.5">
                  <Hospital size={14} /> Destination Hospital *
                </span>
                <div className="relative">
                  <input
                    required
                    value={hospital}
                    onFocus={() => setHospitalDropdownOpen(true)}
                    onChange={(e) => {
                      setHospital(e.target.value)
                      setHospitalDropdownOpen(true)
                    }}
                    placeholder="Select or type hospital name..."
                    className="w-full rounded-xl border border-[#DDD5C9] bg-[#FAF8F4] pl-4 pr-9 py-2.5 text-sm text-[#1E1715] focus:outline-none focus:border-[#8E8BA7]"
                  />
                  <button
                    type="button"
                    onClick={() => setHospitalDropdownOpen((o) => !o)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B5F59] hover:text-[#1E1715] cursor-pointer"
                  >
                    <ChevronDown size={16} />
                  </button>
                </div>

                <AnimatePresence>
                  {hospitalDropdownOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      className="absolute z-30 mt-1 max-h-56 w-full overflow-y-auto rounded-2xl border border-[#DDD5C9] bg-white shadow-lg py-1.5"
                    >
                      {filteredHospitals.length > 0 ? (
                        filteredHospitals.map((name) => (
                          <button
                            key={name}
                            type="button"
                            onClick={() => {
                              setHospital(name)
                              setHospitalDropdownOpen(false)
                            }}
                            className="w-full text-left px-4 py-2 text-sm text-[#1E1715] hover:bg-[#8E8BA7]/15 flex items-center gap-2 transition cursor-pointer"
                          >
                            <Hospital size={13} className="text-[#8E8BA7] shrink-0" />
                            <span>{name}</span>
                          </button>
                        ))
                      ) : (
                        <div className="px-4 py-2 text-xs text-[#6B5F59]">
                          No match found — press Confirm to use "{hospital}".
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#4A403B] flex items-center gap-1.5">
                  <Phone size={14} /> Contact Phone
                </span>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+880 1XXX-XXXXXX"
                  className="w-full rounded-xl border border-[#DDD5C9] bg-[#FAF8F4] px-4 py-2.5 text-sm text-[#1E1715] focus:outline-none focus:border-[#8E8BA7]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#4A403B]">
                  Patient Condition / Notes (Optional)
                </span>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Needs oxygen, wheelchair access"
                  className="w-full rounded-xl border border-[#DDD5C9] bg-[#FAF8F4] px-4 py-2.5 text-sm text-[#1E1715] focus:outline-none focus:border-[#8E8BA7]"
                />
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-full border border-[#DDD5C9] px-5 py-2.5 text-sm text-[#4A403B] hover:bg-[#FAF8F4] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-full bg-[#1E1715] px-6 py-2.5 text-sm font-medium text-[#F4F1EB] hover:bg-[#322723] cursor-pointer"
              >
                <Ambulance size={16} />
                Confirm Ambulance Request
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Active Trip Live Card */}
      {activeTrip && (
        <div className="rounded-3xl bg-white border border-[#8E8BA7]/50 p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-[#8E8BA7]/15 flex items-center justify-center text-[#5E5B75]">
                <Navigation size={20} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#5E5B75]">
                    Live Trip · {activeTrip.id}
                  </span>
                  <span className="inline-flex items-center rounded-full bg-[#8E8BA7]/20 px-2.5 py-0.5 text-[11px] font-medium text-[#1E1715]">
                    {activeTrip.status}
                  </span>
                </div>
                <p className="text-sm font-medium text-[#1E1715] mt-0.5">{activeTrip.type}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[11px] uppercase tracking-wider text-[#6B5F59]">Estimated Arrival</p>
              <p className="text-lg font-semibold text-[#1E1715] flex items-center justify-end gap-1.5">
                <Clock size={16} className="text-[#8E8BA7]" />
                {activeTrip.eta}
              </p>
            </div>
          </div>

          <AmbulanceProgressTrack status={activeTrip.status} />

          {/* Route & Driver reveal */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#EEE8DF]">
            <div className="space-y-2 text-sm text-[#4A403B]">
              <p className="flex items-start gap-2">
                <MapPin size={15} className="mt-0.5 text-[#8E8BA7] shrink-0" />
                <span><strong>From:</strong> {activeTrip.pickup}</span>
              </p>
              <p className="flex items-start gap-2">
                <Hospital size={15} className="mt-0.5 text-[#1E1715] shrink-0" />
                <span><strong>To:</strong> {activeTrip.hospital}</span>
              </p>
            </div>

            <div className="space-y-1.5 text-sm text-[#4A403B]">
              <AnimatePresence mode="wait">
                {activeTrip.driver ? (
                  <motion.div
                    key="driver-assigned"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6 }}
                  >
                    <p className="flex items-center gap-2">
                      <User size={15} className="text-[#6B5F59]" />
                      <span><strong>Driver:</strong> {activeTrip.driver}</span>
                    </p>
                    <p className="text-xs uppercase tracking-wider text-[#6B5F59] pl-6">
                      {activeTrip.plate} · {activeTrip.phone}
                    </p>
                  </motion.div>
                ) : (
                  <motion.p
                    key="driver-pending"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex items-center gap-2 text-[#7D7069]"
                  >
                    <Loader2 size={15} className="animate-spin text-[#8E8BA7]" />
                    <span>Finding & assigning nearest driver...</span>
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-3">
            <button
              onClick={() => cancelTrip(activeTrip.id)}
              className="rounded-full border border-[#DDD5C9] px-4 py-2 text-xs font-medium text-[#6B5F59] hover:bg-[#FAF8F4] cursor-pointer"
            >
              Cancel Trip
            </button>
            <button
              onClick={() => advanceStatus(activeTrip.id)}
              className="rounded-full bg-[#1E1715] px-4 py-2 text-xs font-medium text-[#F4F1EB] hover:bg-[#322723] cursor-pointer"
            >
              {nextActionLabel(activeTrip.status)}
            </button>
          </div>
        </div>
      )}

      {/* Trip History */}
      <div className="rounded-3xl bg-white border border-[#E5DFD6] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3
              className="text-2xl font-semibold text-[#1E1715]"
              style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
            >
              Trip History
            </h3>
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#6B5F59]">
              {trips.length} Trip(s) Recorded · Live Browser Sync
            </p>
          </div>
        </div>

        {trips.length === 0 ? (
          <div className="py-12 text-center text-sm text-[#6B5F59]">
            No ambulance trips recorded yet.
          </div>
        ) : (
          <div className="space-y-3">
            {trips.map((trip) => (
              <div
                key={trip.id}
                className="rounded-2xl border border-[#EDE7DD] bg-[#FAF8F4] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[#1E1715]">{trip.id}</span>
                    <span className="text-xs text-[#6B5F59]">· {trip.type}</span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                        trip.status === 'Arrived'
                          ? 'bg-emerald-100 text-emerald-800'
                          : trip.status === 'Cancelled'
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-[#8E8BA7]/20 text-[#1E1715]'
                      }`}
                    >
                      {trip.status === 'Arrived' && <CheckCircle2 size={11} />}
                      {trip.status}
                    </span>
                  </div>
                  <p className="text-sm text-[#4A403B]">
                    {trip.pickup} → <strong>{trip.hospital}</strong>
                  </p>
                  <p className="text-xs text-[#7D7069]">
                    {trip.date} · Driver: {trip.driver || 'Assigning...'}
                    {trip.plate ? ` (${trip.plate})` : ''}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
