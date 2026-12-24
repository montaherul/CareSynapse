
import { useState } from 'react'
import {
  Bot,
  MessageCircle,
  Send,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react'

function getUserRole() {
  try {
    const user = JSON.parse(
      sessionStorage.getItem('caresynapse-user') || '{}'
    )

    return (user.role || 'patient').toLowerCase()
  } catch {
    return 'patient'
  }
}

const roleInfo = {
  patient: {
    title: 'Patient Assistant',
    greeting:
      'Hello! I can help with general health information, symptom guidance and care navigation. What would you like to know?',
    prompts: [
      'How can I stay healthy?',
      'When should I see a doctor?',
      'Which doctor is available right now?',
    ],
  },
  doctor: {
    title: 'Doctor Assistant',
    greeting:
      'Hello Doctor! I can assist with clinical workflow, general medical references and consultation note drafts.',
    prompts: [
      'Help me draft consultation notes',
      'Explain a medical term',
      'Create a follow-up checklist',
    ],
  },
  driver: {
    title: 'Driver Assistant',
    greeting:
      'Hello! I can help with general trip workflow guidance and emergency transport checklists.',
    prompts: [
      'Show my trip workflow',
      'What should I check before a trip?',
      'How do I report an incident?',
    ],
  },
  admin: {
    title: 'Admin Assistant',
    greeting:
      'Hello Admin! I can help with platform workflows, operational planning and report templates.',
    prompts: [
      'Create an operations checklist',
      'Draft an incident report',
      'Explain user management workflow',
    ],
  },
}

// All recommendations below are illustrative demo mappings.
// They do not confirm that a facility provides the listed specialty.

const illnessCategories = [
  { id: 'heart', label: 'Heart & Chest', icon: '❤️' },
  { id: 'general', label: 'Fever & General', icon: '🌡️' },
  { id: 'orthopedics', label: 'Bone & Joint', icon: '🦴' },
  { id: 'neurology', label: 'Brain & Nerve', icon: '🧠' },
  { id: 'pediatrics', label: 'Child Health', icon: '👶' },
  { id: 'dermatology', label: 'Skin', icon: '🩹' },
  { id: 'ophthalmology', label: 'Eye', icon: '👁️' },
  { id: 'other', label: 'Other', icon: '🩺' },
]

const demoRecommendations = {
  heart: {
    department: 'Cardiology',
    explanation:
      'A cardiology department is generally appropriate for non-emergency heart-related concerns.',
    facilities: [
      {
        name: 'Central River Medical College Hospital (SIMULATED)',
        type: 'Government Medical Hospital',
        address: 'Demo Zone 1, Dhaka Division, Bangladesh',
      },
    ],
  },
  general: {
    department: 'General Medicine',
    explanation:
      'A general physician can assess common concerns such as fever, cough and general illness.',
    facilities: [
      {
        name: 'Greenfield Community Clinic (SIMULATED)',
        type: 'Private Clinic',
        address: 'Demo Zone 4, Dhaka Division, Bangladesh',
      },
      {
        name: 'Sonargaon Upazila Health Complex (SIMULATED)',
        type: 'Upazila Health Complex',
        address: 'Demo Zone 3, Dhaka Division, Bangladesh',
      },
    ],
  },
  orthopedics: {
    department: 'Orthopedics',
    explanation:
      'An orthopedic department handles bone, joint and musculoskeletal concerns.',
    facilities: [
      {
        name: 'Meghna District Hospital (SIMULATED)',
        type: 'District Hospital',
        address: 'Demo Zone 2, Dhaka Division, Bangladesh',
      },
    ],
  },
  neurology: {
    department: 'Neurology',
    explanation:
      'A neurologist evaluates concerns involving the brain, nerves and nervous system.',
    facilities: [
      {
        name: 'Central River Medical College Hospital (SIMULATED)',
        type: 'Government Medical Hospital',
        address: 'Demo Zone 1, Dhaka Division, Bangladesh',
      },
    ],
  },
  pediatrics: {
    department: 'Pediatrics',
    explanation:
      'A pediatrician provides medical care for infants, children and adolescents.',
    facilities: [
      {
        name: 'Sonargaon Upazila Health Complex (SIMULATED)',
        type: 'Upazila Health Complex',
        address: 'Demo Zone 3, Dhaka Division, Bangladesh',
      },
    ],
  },
  dermatology: {
    department: 'Dermatology',
    explanation:
      'A dermatologist evaluates skin, hair and nail concerns.',
    facilities: [
      {
        name: 'Greenfield Community Clinic (SIMULATED)',
        type: 'Private Clinic',
        address: 'Demo Zone 4, Dhaka Division, Bangladesh',
      },
    ],
  },
  ophthalmology: {
    department: 'Ophthalmology',
    explanation:
      'An ophthalmologist evaluates eye and vision-related concerns.',
    facilities: [
      {
        name: 'Meghna District Hospital (SIMULATED)',
        type: 'District Hospital',
        address: 'Demo Zone 2, Dhaka Division, Bangladesh',
      },
    ],
  },
  other: {
    department: 'General Care',
    explanation:
      'A general healthcare provider can help identify an appropriate next step.',
    facilities: [
      {
        name: 'Sonargaon Upazila Health Complex (SIMULATED)',
        type: 'Upazila Health Complex',
        address: 'Demo Zone 3, Dhaka Division, Bangladesh',
      },
      {
        name: 'Greenfield Community Clinic (SIMULATED)',
        type: 'Private Clinic',
        address: 'Demo Zone 4, Dhaka Division, Bangladesh',
      },
    ],
  },
}

function getCareCategory(message) {
  const text = message.toLowerCase()

  const keywords = {
    heart: [
      'heart',
      'cardiology',
      'cardiologist',
      'chest',
    ],
    general: [
      'fever',
      'cold',
      'cough',
      'flu',
      'general',
      'medicine',
      'stomach',
    ],
    orthopedics: [
      'bone',
      'joint',
      'orthopedic',
      'orthopedics',
    ],
    neurology: [
      'brain',
      'nerve',
      'neurology',
      'neurologist',
    ],
    pediatrics: [
      'child',
      'children',
      'baby',
      'pediatric',
      'pediatrics',
    ],
    dermatology: [
      'skin',
      'dermatology',
      'dermatologist',
    ],
    ophthalmology: [
      'eye',
      'eyes',
      'vision',
      'ophthalmology',
    ],
    other: ['other', 'not sure'],
  }

  for (const [category, words] of Object.entries(keywords)) {
    if (words.some((word) => text.includes(word))) {
      return category
    }
  }

  return null
}

function isEmergency(message) {
  const text = message.toLowerCase()

  const emergencyWords = [
    'chest pain',
    'difficulty breathing',
    'cannot breathe',
    "can't breathe",
    'unconscious',
    'severe bleeding',
    'stroke',
    'heart attack',
    'শ্বাস নিতে পারছি না',
    'বুকে ব্যথা',
    'অজ্ঞান',
    'অতিরিক্ত রক্তপাত',
  ]

  return emergencyWords.some((word) => text.includes(word))
}

function getReply(message, role) {
  const text = message.toLowerCase()

  if (isEmergency(message)) {
    return 'This may be a medical emergency. Please seek emergency medical care immediately. In Bangladesh, call 999 for emergency assistance. Do not wait for a chatbot response or use this prototype to assess an emergency.'
  }

  const replies = {
    patient:
      'I can share general health information and help you understand possible next steps. I cannot diagnose conditions or prescribe medicines. If symptoms are severe, worsening or concerning, contact a qualified healthcare professional.',
    doctor:
      'I can help draft clinical notes, organize a follow-up checklist or explain general medical terminology. Please verify all clinical information and decisions independently. This prototype cannot access patient records.',
    driver:
      'Please follow your assigned dispatch instructions and approved transport protocols. I can help prepare a general trip checklist, but this prototype cannot access live trips, GPS or dispatch information.',
    admin:
      'I can help draft operational reports, create management checklists and explain general platform workflows. This prototype is not connected to CareSynapse operational data.',
  }

  if (/^(hello|hi|hey)[!.,\s]*$/i.test(text)) {
    return 'Hello! How can I help you today?'
  }

  return replies[role] || replies.patient
}

function shouldAskCategory(text) {
  const doctorIntent =
    text.includes('doctor') ||
    text.includes('physician') ||
    text.includes('specialist')

  const facilityIntent =
    text.includes('hospital') ||
    text.includes('clinic') ||
    text.includes('medical center') ||
    text.includes('medical centre')

  return doctorIntent || facilityIntent
}

function getCategoryReply(categoryId) {
  const recommendation = demoRecommendations[categoryId]

  if (!recommendation) {
    return {
      text: 'Please select a health category so I can show a suitable demo recommendation.',
      options: illnessCategories,
    }
  }

  const facilityText = recommendation.facilities
    .map(
      (facility, index) =>
        `${index + 1}. ${facility.name}\n   Type: ${facility.type}\n   Address: ${facility.address}`
    )
    .join('\n\n')

  return {
    text: [
      `Recommended department: ${recommendation.department}`,
      '',
      recommendation.explanation,
      '',
      'Suggested demo facilities:',
      facilityText,
      '',
      'Important:',
      '• These are simulated recommendations for demonstration only.',
      '• The specialty-to-facility mapping is illustrative, not verified service information.',
      '• Doctor names and live availability are not available in this demo.',
      '• Please contact a qualified healthcare provider before visiting.',
    ].join('\n'),
    options: [
      ...illnessCategories,
    ],
  }
}

export default function CareAssistant() {
  const role = getUserRole()
  const config = roleInfo[role] || roleInfo.patient

  const [isOpen, setIsOpen] = useState(false)
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [careStep, setCareStep] = useState('idle')

  const [messages, setMessages] = useState([
    {
      id: 1,
      sender: 'assistant',
      text: config.greeting,
    },
  ])

  const sendMessage = async (value = input) => {
    const message = value.trim()

    if (!message || isLoading) return

    setMessages((previous) => [
      ...previous,
      {
        id: Date.now(),
        sender: 'user',
        text: message,
      },
    ])

    setInput('')

    let reply
    let options = null
    const text = message.toLowerCase()

    if (isEmergency(message)) {
      reply = getReply(message, role)
      setCareStep('idle')
    } else if (role === 'patient' && careStep === 'awaiting_problem') {
      const category = getCareCategory(message)

      if (category) {
        const result = getCategoryReply(category)
        reply = result.text
        options = result.options
        setCareStep('idle')
      } else {
        reply =
          'Please choose one of the health categories below, or describe your concern using a few words.'
        options = illnessCategories
      }
    } else if (role === 'patient' && getCareCategory(message)) {
      const result = getCategoryReply(getCareCategory(message))
      reply = result.text
      options = result.options
      setCareStep('idle')
    } else if (role === 'patient' && shouldAskCategory(text)) {
      setCareStep('awaiting_problem')
      reply =
        'I can help you find a suitable department and a demo facility recommendation. First, what type of health problem are you experiencing?\n\nPlease select a category below. I cannot diagnose medical conditions.'
      options = illnessCategories
    } else {
      reply = getReply(message, role)
    }

    setMessages((previous) => [
      ...previous,
      {
        id: Date.now() + 1,
        sender: 'assistant',
        text: reply,
        options,
      },
    ])
  }

  return (
    <div className="fixed bottom-5 right-5 z-[100]">
      {isOpen && (
        <section className="mb-4 flex h-[min(600px,80vh)] w-[min(390px,calc(100vw-32px))] flex-col overflow-hidden rounded-3xl border border-border-soft bg-card shadow-2xl">
          <header className="flex items-center justify-between bg-espresso px-4 py-4 text-cream-soft">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10">
                <Bot className="h-5 w-5" />
              </div>

              <div>
                <p className="text-sm font-semibold">
                  {config.title}
                </p>
                <p className="text-[11px] text-cream-soft/70">
                  CareSynapse • Demo prototype
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close assistant"
              className="rounded-full p-2 transition hover:bg-white/10"
            >
              <X className="h-5 w-5" />
            </button>
          </header>

          <div className="flex items-start gap-2 border-b border-border-soft bg-amber-50 px-4 py-2.5 text-[11px] leading-relaxed text-amber-900">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            Demo only. Not a medical diagnosis or a live service.
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-cream p-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${
                  message.sender === 'user'
                    ? 'justify-end'
                    : 'justify-start'
                }`}
              >
                <div className="max-w-[92%]">
                  <div
                    className={`whitespace-pre-wrap rounded-2xl px-3.5 py-3 text-sm leading-relaxed ${
                      message.sender === 'user'
                        ? 'rounded-br-md bg-slate-lavender text-white'
                        : 'rounded-bl-md bg-card text-ink shadow-sm ring-1 ring-border-soft'
                    }`}
                  >
                    {message.text}
                  </div>

                  {message.options?.length > 0 && (
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {message.options.map((option) => (
                        <button
                          key={option.id}
                          type="button"
                          disabled={isLoading}
                          onClick={() => {
                            setCareStep('awaiting_problem')
                            sendMessage(option.label)
                          }}
                          className="rounded-xl border border-border-soft bg-card px-2.5 py-2.5 text-left text-xs font-medium text-ink transition hover:border-slate-lavender hover:bg-slate-lavender/5 disabled:opacity-50"
                        >
                          <span className="mr-1.5">
                            {option.icon}
                          </span>
                          {option.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex justify-start">
                <div className="rounded-2xl bg-card px-3.5 py-3 text-xs text-ink-muted shadow-sm ring-1 ring-border-soft">
                  Preparing recommendations...
                </div>
              </div>
            )}

            {messages.length === 1 && (
              <div className="space-y-2 pt-2">
                <p className="text-xs font-medium text-ink-muted">
                  Suggested questions
                </p>

                {config.prompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={isLoading}
                    onClick={() => sendMessage(prompt)}
                    className="block w-full rounded-xl border border-border-soft bg-card px-3 py-2.5 text-left text-xs text-ink transition hover:border-slate-lavender disabled:opacity-50"
                  >
                    <Sparkles className="mr-2 inline h-3.5 w-3.5 text-slate-lavender" />
                    {prompt}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault()
              sendMessage()
            }}
            className="flex items-center gap-2 border-t border-border-soft bg-card p-3"
          >
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Type your message..."
              aria-label="Chat message"
              className="min-w-0 flex-1 rounded-full bg-cream px-4 py-3 text-sm text-ink outline-none ring-1 ring-border-soft focus:ring-slate-lavender"
            />

            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              aria-label="Send message"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-lavender text-white transition hover:opacity-90 disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </section>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setIsOpen((previous) => !previous)}
          aria-label={isOpen ? 'Close AI assistant' : 'Open AI assistant'}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-lavender text-white shadow-xl transition hover:scale-105 hover:shadow-2xl"
        >
          {isOpen ? (
            <X className="h-6 w-6" />
          ) : (
            <MessageCircle className="h-6 w-6" />
          )}
        </button>
      </div>
    </div>
  )
}
