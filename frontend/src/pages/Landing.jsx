import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'

export default function Landing() {
  const serif = { fontFamily: "'Cormorant Garamond', Georgia, serif" }

  return (
    <div className="relative min-h-[100dvh] w-full overflow-hidden bg-[#1E1715] text-[#F4F1EB] flex flex-col items-center justify-center px-6 py-12 select-none">
      {/* Ambient Breathing Glow */}
      <motion.div
        animate={{
          scale: [1, 1.18, 1],
          opacity: [0.22, 0.38, 0.22],
        }}
        transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute h-[320px] w-[320px] sm:h-[460px] sm:w-[460px] rounded-full bg-[#8E8BA7]/35 blur-[100px]"
      />

      {/* Subtle Radial Vignette */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at center, transparent 20%, rgba(16,12,11,0.75) 100%)',
        }}
      />

      {/* Centered Content */}
      <div className="relative z-10 flex flex-col items-center text-center max-w-md w-full">
        {/* Original Logo with Motion Entrance & Soft Pulse */}
        <motion.div
          initial={{ opacity: 0, scale: 0.75, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
          className="relative mb-6 flex items-center justify-center"
        >
          {/* Expanding Ring */}
          <motion.div
            animate={{ scale: [0.92, 1.38], opacity: [0.45, 0] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: 'easeOut' }}
            className="absolute inset-0 rounded-full border border-[#8E8BA7]/50"
          />

          <motion.div
            animate={{ y: [0, -5, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
            className="relative h-28 w-28 sm:h-32 sm:w-32 flex items-center justify-center"
          >
            <img
              src="/logo.png"
              alt="CareSynapse Logo"
              className="h-full w-full object-contain drop-shadow-[0_0_24px_rgba(142,139,167,0.45)]"
              onError={(e) => {
                // Fallback to clean heart-synapse mark if /logo.png path differs
                e.currentTarget.style.display = 'none'
                const fallback = e.currentTarget.nextElementSibling
                if (fallback) fallback.style.display = 'block'
              }}
            />
            <svg
              viewBox="0 0 100 90"
              className="hidden h-24 w-24 text-[#F4F1EB] drop-shadow-[0_0_22px_rgba(142,139,167,0.45)]"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            >
              <path
                d="M50 82C50 82 10 56 10 28C10 14 21 6 33 6C41 6 47 10 50 16C53 10 59 6 67 6C79 6 90 14 90 28C90 56 50 82 50 82Z"
                strokeOpacity="0.9"
              />
              <motion.path
                d="M18 42 H34 L41 26 L49 56 L57 35 L64 42 H82"
                stroke="#C8C5DB"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{
                  duration: 1.8,
                  repeat: Infinity,
                  repeatDelay: 0.7,
                  ease: 'easeInOut',
                }}
              />
            </svg>
          </motion.div>
        </motion.div>

        {/* Brand Name */}
        <motion.h1
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="text-5xl sm:text-6xl font-semibold tracking-tight leading-none"
          style={serif}
        >
          <span className="italic text-[#F4F1EB]">Care</span>
          <span className="font-light text-[#8E8BA7]">Synapse</span>
        </motion.h1>

        {/* Tagline */}
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.42, duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="mt-3 text-[11px] sm:text-xs uppercase tracking-[0.32em] text-[#B8AFA8]"
        >
          Connected Clinical Care
        </motion.p>

        {/* Animated Sign In Button */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6, duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="mt-10 w-full flex justify-center"
        >
          <motion.div
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 22 }}
          >
            <Link
              to="/login"
              className="group relative inline-flex items-center justify-center gap-3 overflow-hidden rounded-full bg-[#F4F1EB] px-9 py-3.5 text-sm font-medium text-[#1E1715] shadow-[0_12px_36px_rgba(0,0,0,0.45)] transition hover:bg-white"
            >
              {/* Subtle Shimmer Pass */}
              <motion.span
                aria-hidden="true"
                initial={{ x: '-120%' }}
                animate={{ x: '220%' }}
                transition={{
                  duration: 2.2,
                  repeat: Infinity,
                  repeatDelay: 2.4,
                  ease: 'easeInOut',
                }}
                className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-[#8E8BA7]/25 to-transparent skew-x-[-20deg]"
              />
              <span className="relative z-10 tracking-wide">Sign In</span>
              <ArrowRight
                size={16}
                className="relative z-10 transition-transform duration-300 group-hover:translate-x-1"
              />
            </Link>
          </motion.div>
        </motion.div>
      </div>
    </div>
  )
}
