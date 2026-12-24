import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  Radio,
  Ambulance,
  History,
  UserCircle,
  RefreshCw,
  LogOut,
  MapPin,
  Hospital,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Wifi,
  WifiOff,
  Bell,
  Phone,
  Mail,
  IdCard,
  ShieldCheck,
  Navigation,
  Menu,
  X,
} from 'lucide-react';
import { useSession } from '../context/SessionContext.jsx';
import useResponsiveSidebar from '../hooks/useResponsiveSidebar.js';
import useAmbulanceSocket from '../hooks/useAmbulanceSocket.js';
import {
  getDriverOnline,
  setDriverOnline,
  getOpenAmbulanceRequests,
  getAmbulanceRequests,
  acceptAmbulanceRequest,
  updateAmbulanceStatus,
} from '../services/careSynapseApi.js';

const SIDEBAR_ITEMS = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'requests', label: 'Open Requests', icon: Radio },
  { id: 'active', label: 'Active Trip', icon: Ambulance },
  { id: 'history', label: 'Trip History', icon: History },
  { id: 'profile', label: 'Driver Profile', icon: UserCircle },
];

const TOP_TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'requests', label: 'Requests', icon: Radio },
  { id: 'active', label: 'Active', icon: Ambulance },
  { id: 'history', label: 'History', icon: History },
];

function extractList(res) {
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.data)) return res.data;
  if (Array.isArray(res?.requests)) return res.requests;
  if (Array.isArray(res?.items)) return res.items;
  return [];
}

function formatStatus(status) {
  const map = {
    requested: 'Requested',
    accepted: 'Accepted',
    on_the_way: 'On the way',
    picked_up: 'Patient picked up',
    reached: 'Reached',
    completed: 'Completed',
    cancelled: 'Cancelled',
  };
  return map[status] || String(status || 'Unknown');
}

function statusBadgeClass(status) {
  if (status === 'completed') return 'bg-emerald-100 text-emerald-800';
  if (status === 'reached') return 'bg-[#8E8BA7]/20 text-[#1E1715]';
  if (status === 'cancelled') return 'bg-rose-100 text-rose-700';
  if (status === 'picked_up' || status === 'on_the_way') return 'bg-sky-100 text-sky-800';
  if (status === 'accepted') return 'bg-amber-100 text-amber-800';
  return 'bg-[#EFEBE3] text-[#4A403B]';
}

function formatDateTime(value) {
  if (!value) return 'Not provided';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString([], {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getInitials(name) {
  return String(name || 'Driver')
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function TripProgress({ status }) {
  const steps = [
    { key: 'accepted', label: 'Accepted' },
    { key: 'on_the_way', label: 'Arrived / On the way' },
    { key: 'picked_up', label: 'Patient picked up' },
    { key: 'reached', label: 'Reached' },
  ];
  const order = {
    accepted: 0,
    on_the_way: 1,
    picked_up: 2,
    reached: 3,
    completed: 3,
  };
  const currentIndex = order[status] ?? -1;

  return (
    <ol className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Trip progress">
      {steps.map((step, index) => {
        const done = index <= currentIndex;
        return (
          <li key={step.key} className="flex items-center gap-2.5">
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition ${
                done
                  ? 'bg-[#8E8BA7] text-white shadow-sm'
                  : 'bg-[#FAF8F4] text-[#7D7069] ring-1 ring-[#DDD5C9]'
              }`}
            >
              {done ? <CheckCircle2 size={14} /> : index + 1}
            </span>
            <span className={`text-xs ${done ? 'font-semibold text-[#1E1715]' : 'text-[#7D7069]'}`}>
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export default function DriverPortal() {
  const { user, logout } = useSession() || {};
  const { isDesktop, sidebarOpen, setSidebarOpen } = useResponsiveSidebar();
  const brandFont = { fontFamily: "'Cormorant Garamond', Georgia, serif" };
  const displayFont = { fontFamily: 'var(--font-playfair)' };

  const driverName = user?.name || user?.full_name || user?.email || 'Driver';
  const driverEmail = user?.email || 'Not provided';
  const driverPhone = user?.phone || user?.phone_number || 'Not provided';
  const driverId = user?.id || user?.driver_id || 'Not provided';
  const driverAvatar = user?.avatar_url || user?.photo_url || user?.profile_image || null;
  const initials = getInitials(driverName);

  const [activeNav, setActiveNav] = useState('overview');
  const [online, setOnline] = useState(null);
  const [togglingOnline, setTogglingOnline] = useState(false);

  const [openRequests, setOpenRequests] = useState([]);
  const [allTrips, setAllTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [runningId, setRunningId] = useState(null);
  const [confirmCancelId, setConfirmCancelId] = useState(null);

  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [liveNotice, setLiveNotice] = useState('');
  const closeSidebarOnMobile = () => {
    if (!isDesktop) setSidebarOpen(false);
  };

  const loadData = useCallback(async ({ silent = false } = {}) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const [onlineRes, openRes, tripsRes] = await Promise.all([
        getDriverOnline().catch(() => null),
        getOpenAmbulanceRequests(),
        getAmbulanceRequests(),
      ]);

      if (onlineRes && typeof onlineRes === 'object') {
        if (typeof onlineRes.online === 'boolean') setOnline(onlineRes.online);
        else if (typeof onlineRes.data?.online === 'boolean') setOnline(onlineRes.data.online);
      }
      setOpenRequests(extractList(openRes));
      setAllTrips(extractList(tripsRes));
    } catch (err) {
      setError(err?.message || 'Unable to load driver portal data from the server.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSocketUpdate = useCallback(
    (payload) => {
      if (payload?.status === 'requested' || payload?.event === 'created') {
        setLiveNotice('New ambulance request received.');
      } else {
        setLiveNotice('Live dispatch data updated.');
      }
      loadData({ silent: true });
    },
    [loadData]
  );

  const socketStatus = useAmbulanceSocket(handleSocketUpdate);

  const activeTrips = useMemo(
    () =>
      allTrips.filter((t) =>
        ['accepted', 'on_the_way', 'picked_up'].includes(String(t.status || '').toLowerCase())
      ),
    [allTrips]
  );

  const completedTrips = useMemo(
    () => allTrips.filter((t) => String(t.status || '').toLowerCase() === 'completed'),
    [allTrips]
  );

  const tripHistory = useMemo(
    () =>
      allTrips.filter((t) =>
        ['reached', 'completed', 'cancelled'].includes(String(t.status || '').toLowerCase())
      ),
    [allTrips]
  );

  const handleToggleOnline = async () => {
    const next = online !== true;
    setTogglingOnline(true);
    setError('');
    setFeedback('');
    try {
      const res = await setDriverOnline(next);
      const confirmed =
        typeof res?.online === 'boolean'
          ? res.online
          : typeof res?.data?.online === 'boolean'
          ? res.data.online
          : next;
      setOnline(confirmed);
      setFeedback(confirmed ? 'You are now Online and ready for requests.' : 'You are now Offline.');
    } catch (err) {
      setError(err?.message || 'Failed to update availability status.');
    } finally {
      setTogglingOnline(false);
    }
  };

  const handleAccept = async (requestId) => {
    setRunningId(requestId);
    setError('');
    setFeedback('');
    try {
      await acceptAmbulanceRequest(requestId);
      setFeedback(`Accepted trip ${requestId}.`);
      setActiveNav('active');
      await loadData({ silent: true });
    } catch (err) {
      setError(err?.message || 'Could not accept this ambulance request.');
    } finally {
      setRunningId(null);
    }
  };

  const handleStatusUpdate = async (tripId, nextStatus) => {
    setRunningId(tripId);
    setError('');
    setFeedback('');
    try {
      await updateAmbulanceStatus(tripId, nextStatus);
      setFeedback(`Updated trip ${tripId} to ${formatStatus(nextStatus)}.`);
      setConfirmCancelId(null);
      await loadData({ silent: true });
    } catch (err) {
      setError(err?.message || 'Failed to update trip status.');
    } finally {
      setRunningId(null);
    }
  };

  const handleSignOut = () => {
    if (typeof logout === 'function') logout();
  };

  const activeTrip = activeTrips[0] || null;
  const nextStatus = activeTrip
    ? {
        accepted: 'on_the_way',
        on_the_way: 'picked_up',
        picked_up: 'reached',
      }[activeTrip.status]
    : null;
  const nextLabel = {
    on_the_way: 'Mark arrived at pickup',
    picked_up: 'Mark patient picked up',
    reached: 'Mark reached',
  }[nextStatus];

  return (
    <div className="flex min-h-screen bg-[#F4F1EB] text-[#1E1715]">
      {/* Left Sidebar (Matched to CareSynapse Design System) */}
      {sidebarOpen && !isDesktop && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-[#1E1715]/40 lg:hidden"
        />
      )}
      <aside
        aria-label="Driver navigation"
        data-lenis-prevent
        className={`fixed inset-y-0 left-0 z-50 flex h-dvh w-[270px] max-w-[85vw] shrink-0 flex-col justify-between overflow-x-hidden overflow-y-auto overscroll-contain border-r border-[#E5DFD6] bg-[#FAF8F4] p-5 lg:p-6 transition-transform duration-300 lg:sticky lg:top-0 lg:z-auto lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="space-y-6 lg:space-y-8">
          {/* Brand */}
          <div className="flex items-center justify-between lg:justify-start gap-3">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-[#1E1715] flex items-center justify-center text-[#F4F1EB] shadow-sm">
                <Ambulance size={20} />
              </div>
              <div>
                <div className="text-xl leading-none" style={brandFont}>
                  <span className="font-semibold">Care</span>
                  <span className="italic text-[#726F8C]">Synapse</span>
                </div>
                <p className="text-[10px] tracking-[0.1em] uppercase text-[#7D7069] mt-1">
                  Driver Portal
                </p>
              </div>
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

          {/* Driver Identity Greeting */}
          <div>
            <div className="flex items-center gap-3">
              {driverAvatar ? (
                <img
                  src={driverAvatar}
                  alt={driverName}
                  className="h-11 w-11 rounded-full object-cover border border-[#DDD5C9]"
                />
              ) : (
                <div className="h-11 w-11 rounded-full bg-[#8E8BA7] text-white flex items-center justify-center text-sm font-semibold shrink-0">
                  {initials}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs text-[#7D7069]">Signed in as</p>
                <h1 className="text-xl font-bold leading-tight text-[#1E1715] truncate" style={displayFont}>
                  {driverName}
                </h1>
              </div>
            </div>
            <p className="text-[10px] uppercase tracking-[0.08em] text-[#7D7069] mt-3">
              Ambulance Dispatch · {online === true ? 'Available' : 'Unavailable'}
            </p>
          </div>

          {/* Navigation */}
          <nav className="flex flex-col gap-1.5">
            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveNav(item.id);
                    closeSidebarOnMobile();
                  }}
                  className={`shrink-0 lg:w-full flex items-center justify-between gap-2 px-4 py-2.5 rounded-full text-sm transition cursor-pointer ${
                    active
                      ? 'bg-[#8E8BA7] text-white font-medium shadow-sm'
                      : 'text-[#4A403B] hover:bg-[#EFEBE3]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 whitespace-nowrap">
                    <Icon size={16} />
                    {item.label}
                  </span>
                  {item.id === 'requests' && openRequests.length > 0 && (
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                        active ? 'bg-white/25 text-white' : 'bg-[#1E1715] text-[#F4F1EB]'
                      }`}
                    >
                      {openRequests.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Availability Card */}
        <div className="mt-8 rounded-3xl bg-[#1E1715] text-[#F4F1EB] p-5 flex flex-col gap-4">
          <div>
            <p className="text-[10px] uppercase tracking-[0.08em] text-[#C8C5DB]">
              Availability
            </p>
            <p className="font-subhead text-lg mt-1 leading-snug">
              {online === true ? 'Accepting live dispatches' : 'Currently offline'}
            </p>
          </div>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={togglingOnline}
              onClick={handleToggleOnline}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer disabled:opacity-50 ${
                online === true
                  ? 'bg-emerald-500 text-white hover:bg-emerald-600'
                  : 'bg-[#8E8BA7] text-white hover:bg-[#7D7A96]'
              }`}
            >
              {togglingOnline ? 'Updating...' : online === true ? 'Go Offline' : 'Go Online'}
            </button>
            <button
              type="button"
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
        <header className="bg-[#1E1715] text-[#F4F1EB] px-4 lg:px-6 py-3 flex items-center justify-between gap-3 rounded-b-[24px] lg:rounded-bl-none lg:rounded-br-[28px] shadow-sm overflow-x-auto">
          <button
            type="button"
            aria-label={sidebarOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((open) => !open)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-[#F4F1EB] hover:bg-white/20 lg:hidden"
          >
            {sidebarOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
          <div className="hidden items-center gap-1.5 shrink-0 sm:gap-2 lg:flex">
            {TOP_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeNav === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveNav(tab.id);
                    closeSidebarOnMobile();
                  }}
                  className={`relative shrink-0 whitespace-nowrap inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-full text-xs sm:text-sm transition cursor-pointer ${
                    active ? 'text-[#1E1715] font-medium' : 'text-[#D6CFC9] hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="driver-top-pill"
                      transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                      className="absolute inset-0 rounded-full bg-[#F4F1EB]"
                    />
                  )}
                  <Icon size={14} className="relative z-10" />
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium ${
                socketStatus === 'connected'
                  ? 'bg-emerald-500/20 text-emerald-200'
                  : socketStatus === 'error'
                  ? 'bg-rose-500/20 text-rose-200'
                  : 'bg-white/10 text-[#D6CFC9]'
              }`}
              title={`Socket.IO status: ${socketStatus}`}
            >
              {socketStatus === 'connected' ? <Wifi size={12} /> : <WifiOff size={12} />}
              {socketStatus === 'connected'
                ? 'Live'
                : socketStatus === 'error'
                ? 'Socket error'
                : 'Offline'}
            </span>
            <button
              type="button"
              onClick={() => loadData({ silent: true })}
              disabled={refreshing}
              className="h-9 w-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-[#F4F1EB] transition cursor-pointer disabled:opacity-50"
              title="Refresh data"
            >
              <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
            </button>
            <button
              type="button"
              onClick={() => setActiveNav('profile')}
              className="h-9 w-9 rounded-full bg-[#8E8BA7] flex items-center justify-center text-xs font-semibold text-white cursor-pointer"
              title="Driver profile"
            >
              {initials}
            </button>
          </div>
        </header>

        {/* Body */}
        <main className="flex-1 p-5 sm:p-6 md:p-8 max-w-6xl w-full mx-auto space-y-5">
          {/* Banners */}
          {error && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {feedback && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <CheckCircle2 size={16} className="shrink-0" />
                {feedback}
              </span>
              <button type="button" onClick={() => setFeedback('')} className="text-xs underline">
                Dismiss
              </button>
            </div>
          )}
          {liveNotice && (
            <div className="rounded-2xl border border-[#8E8BA7]/40 bg-white px-4 py-3 text-sm text-[#1E1715] flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <Bell size={15} className="text-[#8E8BA7] shrink-0" />
                {liveNotice}
              </span>
              <button type="button" onClick={() => setLiveNotice('')} className="text-xs text-[#6B5F59] underline">
                Dismiss
              </button>
            </div>
          )}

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
                      Driver Overview
                    </h2>
                    <p className="text-[11px] uppercase tracking-[0.08em] text-[#6B5F59] mt-1">
                      Live Dispatch Summary · Real Backend Data
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={togglingOnline}
                    onClick={handleToggleOnline}
                    className={`rounded-full px-5 py-2.5 text-xs sm:text-sm font-semibold transition cursor-pointer disabled:opacity-50 ${
                      online === true
                        ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                        : 'bg-[#1E1715] text-[#F4F1EB] hover:bg-[#322723]'
                    }`}
                  >
                    {togglingOnline
                      ? 'Updating...'
                      : online === true
                      ? 'Status: Online · Switch Offline'
                      : 'Status: Offline · Go Online'}
                  </button>
                </div>

                {/* Real-Data KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="rounded-3xl bg-white border border-[#E5DFD6] p-6 space-y-2">
                    <div className="flex items-center justify-between text-[#6B5F59]">
                      <span className="text-[11px] uppercase tracking-[0.08em]">Available Requests</span>
                      <Radio size={16} className="text-[#8E8BA7]" />
                    </div>
                    <p className="text-4xl font-bold text-[#1E1715]" style={displayFont}>
                      {loading ? '—' : openRequests.length}
                    </p>
                    <p className="text-xs text-[#6B5F59]">Open dispatch requests</p>
                  </div>

                  <div className="rounded-3xl bg-white border border-[#E5DFD6] p-6 space-y-2">
                    <div className="flex items-center justify-between text-[#6B5F59]">
                      <span className="text-[11px] uppercase tracking-[0.08em]">Active Trips</span>
                      <Navigation size={16} className="text-[#8E8BA7]" />
                    </div>
                    <p className="text-4xl font-bold text-[#1E1715]" style={displayFont}>
                      {loading ? '—' : activeTrips.length}
                    </p>
                    <p className="text-xs text-[#6B5F59]">Accepted, en route, or picked up</p>
                  </div>

                  <div className="rounded-3xl bg-[#1E1715] text-[#F4F1EB] p-6 space-y-2">
                    <div className="flex items-center justify-between text-[#C8C5DB]">
                      <span className="text-[11px] uppercase tracking-[0.08em]">Completed Trips</span>
                      <CheckCircle2 size={16} />
                    </div>
                    <p className="text-4xl font-bold" style={displayFont}>
                      {loading ? '—' : completedTrips.length}
                    </p>
                    <p className="text-xs text-[#D6CFC9]">Confirmed completed by backend</p>
                  </div>
                </div>

                {/* Quick Active Trip Snapshot */}
                {activeTrip && (
                  <div className="rounded-3xl bg-white border border-[#8E8BA7]/40 p-6 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.08em] text-[#7D7069]">
                          Current Active Trip
                        </p>
                        <h3 className="text-xl font-semibold text-[#1E1715] mt-0.5 break-all" style={displayFont}>
                          {activeTrip.id}
                        </h3>
                      </div>
                      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusBadgeClass(activeTrip.status)}`}>
                        {formatStatus(activeTrip.status)}
                      </span>
                    </div>
                    <p className="text-sm text-[#4A403B]">
                      {activeTrip.pickup_text || 'Not provided'} →{' '}
                      <strong>{activeTrip.destination_facility_id || 'Not provided'}</strong>
                    </p>
                    <TripProgress status={activeTrip.status} />
                    <button
                      type="button"
                      onClick={() => setActiveNav('active')}
                      className="rounded-full bg-[#1E1715] px-5 py-2.5 text-xs font-semibold text-[#F4F1EB] cursor-pointer"
                    >
                      Manage Active Trip
                    </button>
                  </div>
                )}
              </motion.div>
            )}

            {/* OPEN REQUESTS */}
            {activeNav === 'requests' && (
              <motion.div
                key="requests"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-5"
              >
                <div>
                  <h2 className="text-3xl md:text-4xl font-semibold text-[#1E1715]" style={displayFont}>
                    Available Requests
                  </h2>
                  <p className="text-[11px] uppercase tracking-[0.08em] text-[#6B5F59] mt-1">
                    {openRequests.length} open request(s)
                  </p>
                </div>

                {loading ? (
                  <div className="rounded-3xl bg-white border border-[#E5DFD6] p-8 text-sm text-[#6B5F59]">
                    Loading available requests...
                  </div>
                ) : openRequests.length === 0 ? (
                  <div className="rounded-3xl bg-white border border-dashed border-[#DDD5C9] p-10 text-center space-y-2">
                    <Radio size={24} className="mx-auto text-[#8E8BA7]" />
                    <p className="text-xl font-semibold text-[#1E1715]" style={displayFont}>
                      No open requests right now
                    </p>
                    <p className="text-sm text-[#6B5F59]">
                      New requests will appear here automatically via Socket.IO.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {openRequests.map((req) => (
                      <article
                        key={req.id}
                        className="rounded-3xl bg-white border border-[#E5DFD6] p-6 space-y-4 shadow-sm"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-[10px] uppercase tracking-[0.08em] text-[#7D7069]">
                              Request ID
                            </p>
                            <h3 className="text-lg font-semibold text-[#1E1715] break-all" style={displayFont}>
                              {req.id}
                            </h3>
                          </div>
                          {req.priority && (
                            <span className="rounded-full bg-amber-100 text-amber-800 px-3 py-1 text-[11px] font-semibold uppercase">
                              {req.priority}
                            </span>
                          )}
                        </div>

                        <dl className="grid grid-cols-1 gap-2.5 text-sm">
                          <div className="flex items-start gap-2">
                            <MapPin size={15} className="text-[#8E8BA7] mt-0.5 shrink-0" />
                            <div>
                              <dt className="text-[10px] uppercase tracking-wider text-[#7D7069]">Pickup</dt>
                              <dd className="text-[#1E1715]">{req.pickup_text || 'Not provided'}</dd>
                            </div>
                          </div>
                          <div className="flex items-start gap-2">
                            <Hospital size={15} className="text-[#8E8BA7] mt-0.5 shrink-0" />
                            <div>
                              <dt className="text-[10px] uppercase tracking-wider text-[#7D7069]">Destination</dt>
                              <dd className="text-[#1E1715] break-words">
                                {req.destination_facility_id || 'Not provided'}
                              </dd>
                            </div>
                          </div>
                          <div className="flex items-start gap-2">
                            <Clock size={15} className="text-[#8E8BA7] mt-0.5 shrink-0" />
                            <div>
                              <dt className="text-[10px] uppercase tracking-wider text-[#7D7069]">
                                Requested · ETA
                              </dt>
                              <dd className="text-[#1E1715]">
                                {formatDateTime(req.created_at)} ·{' '}
                                {req.eta_minutes == null ? 'ETA unavailable' : `${req.eta_minutes} min`}
                              </dd>
                            </div>
                          </div>
                        </dl>

                        <button
                          type="button"
                          disabled={runningId === req.id || online !== true}
                          onClick={() => handleAccept(req.id)}
                          className="w-full rounded-full bg-[#1E1715] px-5 py-3 text-sm font-semibold text-[#F4F1EB] transition hover:bg-[#322723] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                        >
                          {runningId === req.id ? 'Accepting trip...' : 'Accept Trip'}
                        </button>
                        {online !== true && (
                          <p className="text-center text-xs text-amber-800">
                            Go online to accept this request.
                          </p>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </motion.div>
            )}

            {/* ACTIVE TRIP */}
            {activeNav === 'active' && (
              <motion.div
                key="active"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-5"
              >
                <div>
                  <h2 className="text-3xl md:text-4xl font-semibold text-[#1E1715]" style={displayFont}>
                    Active Trip
                  </h2>
                  <p className="text-[11px] uppercase tracking-[0.08em] text-[#6B5F59] mt-1">
                    Manage Live Trip Status Transitions
                  </p>
                </div>

                {!activeTrip ? (
                  <div className="rounded-3xl bg-white border border-dashed border-[#DDD5C9] p-10 text-center space-y-2">
                    <Ambulance size={26} className="mx-auto text-[#8E8BA7]" />
                    <p className="text-xl font-semibold text-[#1E1715]" style={displayFont}>
                      No active trip
                    </p>
                    <p className="text-sm text-[#6B5F59]">
                      Accept an open request from the Requests tab to start a trip.
                    </p>
                  </div>
                ) : (
                  <article className="rounded-3xl bg-white border border-[#8E8BA7]/40 p-6 space-y-5 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.08em] text-[#7D7069]">
                          Trip ID
                        </p>
                        <h3 className="text-2xl font-semibold text-[#1E1715] break-all" style={displayFont}>
                          {activeTrip.id}
                        </h3>
                      </div>
                      <span
                        className={`rounded-full px-3.5 py-1 text-xs font-semibold ${statusBadgeClass(
                          activeTrip.status
                        )}`}
                      >
                        {formatStatus(activeTrip.status)}
                      </span>
                    </div>

                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                      <div>
                        <dt className="text-[10px] uppercase tracking-wider text-[#7D7069]">Pickup</dt>
                        <dd className="mt-1 text-[#1E1715]">{activeTrip.pickup_text || 'Not provided'}</dd>
                      </div>
                      <div>
                        <dt className="text-[10px] uppercase tracking-wider text-[#7D7069]">Destination</dt>
                        <dd className="mt-1 break-words text-[#1E1715]">
                          {activeTrip.destination_facility_id || 'Not provided'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] uppercase tracking-wider text-[#7D7069]">ETA</dt>
                        <dd className="mt-1 text-[#1E1715]">
                          {activeTrip.eta_minutes == null
                            ? 'Not provided'
                            : `${activeTrip.eta_minutes} minutes`}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] uppercase tracking-wider text-[#7D7069]">Date & Time</dt>
                        <dd className="mt-1 text-[#1E1715]">{formatDateTime(activeTrip.created_at)}</dd>
                      </div>
                    </dl>

                    <TripProgress status={activeTrip.status} />

                    <div className="flex flex-wrap gap-3 pt-2">
                      {nextStatus && (
                        <button
                          type="button"
                          disabled={runningId === activeTrip.id}
                          onClick={() => handleStatusUpdate(activeTrip.id, nextStatus)}
                          className="rounded-full bg-[#1E1715] px-6 py-3 text-sm font-semibold text-[#F4F1EB] hover:bg-[#322723] disabled:opacity-50 cursor-pointer"
                        >
                          {runningId === activeTrip.id ? 'Updating...' : nextLabel}
                        </button>
                      )}

                      {(activeTrip.status === 'requested' || activeTrip.status === 'accepted') &&
                        (confirmCancelId === activeTrip.id ? (
                          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3 py-2">
                            <span className="text-xs font-semibold text-rose-700">Cancel this trip?</span>
                            <button
                              type="button"
                              disabled={runningId === activeTrip.id}
                              onClick={() => handleStatusUpdate(activeTrip.id, 'cancelled')}
                              className="rounded-full bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                            >
                              Confirm cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(null)}
                              className="rounded-full border border-[#DDD5C9] bg-white px-4 py-1.5 text-xs font-semibold text-[#1E1715] cursor-pointer"
                            >
                              Keep trip
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={runningId === activeTrip.id}
                            onClick={() => setConfirmCancelId(activeTrip.id)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-rose-300 px-5 py-3 text-sm font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer disabled:opacity-50"
                          >
                            <XCircle size={15} />
                            Cancel Trip
                          </button>
                        ))}
                    </div>
                  </article>
                )}
              </motion.div>
            )}

            {/* TRIP HISTORY */}
            {activeNav === 'history' && (
              <motion.div
                key="history"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-5"
              >
                <div>
                  <h2 className="text-3xl md:text-4xl font-semibold text-[#1E1715]" style={displayFont}>
                    Trip History
                  </h2>
                  <p className="text-[11px] uppercase tracking-[0.08em] text-[#6B5F59] mt-1">
                    {tripHistory.length} previous trip(s)
                  </p>
                </div>

                {loading ? (
                  <div className="rounded-3xl bg-white border border-[#E5DFD6] p-8 text-sm text-[#6B5F59]">
                    Loading trip history...
                  </div>
                ) : tripHistory.length === 0 ? (
                  <div className="rounded-3xl bg-white border border-dashed border-[#DDD5C9] p-10 text-center space-y-2">
                    <History size={24} className="mx-auto text-[#8E8BA7]" />
                    <p className="text-xl font-semibold text-[#1E1715]" style={displayFont}>
                      No previous trips yet
                    </p>
                    <p className="text-sm text-[#6B5F59]">
                      Reached, completed, or cancelled trips returned by the backend appear here.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {tripHistory.map((trip) => (
                      <article
                        key={trip.id}
                        className="rounded-3xl bg-white border border-[#E5DFD6] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold text-[#1E1715] break-all">
                              {trip.id}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusBadgeClass(
                                trip.status
                              )}`}
                            >
                              {formatStatus(trip.status)}
                            </span>
                          </div>
                          <p className="text-sm text-[#4A403B]">
                            {trip.pickup_text || 'Not provided'} →{' '}
                            <strong>{trip.destination_facility_id || 'Not provided'}</strong>
                          </p>
                          <p className="text-xs text-[#7D7069]">{formatDateTime(trip.created_at)}</p>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </motion.div>
            )}

            {/* DRIVER PROFILE */}
            {activeNav === 'profile' && (
              <motion.div
                key="profile"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-5"
              >
                <div>
                  <h2 className="text-3xl md:text-4xl font-semibold text-[#1E1715]" style={displayFont}>
                    Driver Profile
                  </h2>
                  <p className="text-[11px] uppercase tracking-[0.08em] text-[#6B5F59] mt-1">
                    Authenticated Session Information
                  </p>
                </div>

                <div className="rounded-3xl bg-white border border-[#E5DFD6] p-6 md:p-8 max-w-2xl space-y-6">
                  <div className="flex flex-wrap items-center gap-4">
                    {driverAvatar ? (
                      <img
                        src={driverAvatar}
                        alt={driverName}
                        className="h-16 w-16 rounded-full object-cover border border-[#DDD5C9]"
                      />
                    ) : (
                      <div className="h-16 w-16 rounded-full bg-[#8E8BA7] text-white flex items-center justify-center text-xl font-semibold">
                        {initials}
                      </div>
                    )}
                    <div>
                      <h3 className="text-2xl font-semibold text-[#1E1715]" style={displayFont}>
                        {driverName}
                      </h3>
                      <span
                        className={`inline-flex mt-1 rounded-full px-3 py-0.5 text-xs font-semibold ${
                          online === true
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-[#EFEBE3] text-[#4A403B]'
                        }`}
                      >
                        {online === true ? 'Online' : 'Offline'}
                      </span>
                    </div>
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm pt-2 border-t border-[#EEE8DF]">
                    <div className="flex items-start gap-2.5">
                      <Mail size={16} className="text-[#8E8BA7] mt-0.5 shrink-0" />
                      <div>
                        <dt className="text-[10px] uppercase tracking-wider text-[#7D7069]">Email</dt>
                        <dd className="text-[#1E1715] break-all">{driverEmail}</dd>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <Phone size={16} className="text-[#8E8BA7] mt-0.5 shrink-0" />
                      <div>
                        <dt className="text-[10px] uppercase tracking-wider text-[#7D7069]">Phone</dt>
                        <dd className="text-[#1E1715]">{driverPhone}</dd>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <IdCard size={16} className="text-[#8E8BA7] mt-0.5 shrink-0" />
                      <div>
                        <dt className="text-[10px] uppercase tracking-wider text-[#7D7069]">Driver ID</dt>
                        <dd className="text-[#1E1715] break-all">{driverId}</dd>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <ShieldCheck size={16} className="text-[#8E8BA7] mt-0.5 shrink-0" />
                      <div>
                        <dt className="text-[10px] uppercase tracking-wider text-[#7D7069]">Role</dt>
                        <dd className="text-[#1E1715] capitalize">{user?.role || 'Driver'}</dd>
                      </div>
                    </div>
                  </dl>

                  <div className="pt-2 border-t border-[#EEE8DF]">
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="inline-flex items-center gap-2 rounded-full border border-[#DDD5C9] px-5 py-2.5 text-sm font-medium text-[#1E1715] hover:bg-[#EFEBE3] cursor-pointer"
                    >
                      <LogOut size={15} />
                      Sign out
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
