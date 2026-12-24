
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







const roleFaqOptions = {
  doctor: [
    { id: 'appointments', label: 'Appointment workflow', icon: '📅' },
    { id: 'records', label: 'Patient records', icon: '📋' },
    { id: 'notes', label: 'Consultation notes', icon: '📝' },
    { id: 'reports', label: 'Report approval', icon: '📄' },
    { id: 'followup', label: 'Follow-up checklist', icon: '✅' },
    { id: 'medical', label: 'Explain medical terms', icon: '🩺' },
  ],
  driver: [
    { id: 'trip', label: 'My trip workflow', icon: '🚑' },
    { id: 'pretrip', label: 'Pre-trip checklist', icon: '🔍' },
    { id: 'pickup', label: 'Passenger pickup', icon: '📍' },
    { id: 'dropoff', label: 'Patient drop-off', icon: '🏥' },
    { id: 'status', label: 'Update trip status', icon: '🔄' },
    { id: 'incident', label: 'Report an incident', icon: '⚠️' },
  ],
  admin: [
    { id: 'facility', label: 'Facility management', icon: '🏥' },
    { id: 'capacity', label: 'Capacity monitoring', icon: '📊' },
    { id: 'referral', label: 'Referral workflow', icon: '📨' },
    { id: 'ambulance', label: 'Ambulance operations', icon: '🚑' },
    { id: 'users', label: 'User management', icon: '👥' },
    { id: 'incident', label: 'Incident report', icon: '⚠️' },
    { id: 'audit', label: 'Audit and activity logs', icon: '🔐' },
    { id: 'operations', label: 'Daily operations checklist', icon: '✅' },
  ],
};


function getReply(message, role) {
  const text = message.toLowerCase().trim();

  if (isEmergency(message)) {
    return 'This may be an emergency. Follow your organization’s emergency protocol and contact the appropriate emergency service immediately. In Bangladesh, call 999 for emergency assistance. Do not rely on this demo assistant for emergency decisions.';
  }

  if (/^(hello|hi|hey)[!.,\s]*$/i.test(text)) {
    return roleInfo[role]?.greeting || 'Hello! How can I help you today?';
  }

  // Keep existing Patient Assistant behavior unchanged.
  if (role === 'patient' || !roleInfo[role]) {
    return 'I can share general health information and help you understand possible next steps. I cannot diagnose conditions or prescribe medicines. If symptoms are severe, worsening or concerning, contact a qualified healthcare professional.';
  }

  const faq = {
    doctor: [
      {
        keywords: ['appointment', 'schedule', 'booking'],
        answer: 'Appointment workflow: review your assigned appointments, verify the patient details, prepare for the consultation, document the visit and update the appointment status using the approved dashboard workflow. This assistant cannot access live appointment records.'
      },
      {
        keywords: ['patient record', 'patient history', 'medical record'],
        answer: 'Patient records workflow: open the authorized patient record from your dashboard, verify the patient identity, review relevant history and document only necessary clinical information. Follow your organization’s privacy and access policies. This assistant cannot retrieve patient records.'
      },
      {
        keywords: ['consultation', 'clinical note', 'draft note', 'write note'],
        answer: 'Consultation note template:\n\n1. Chief complaint\n2. Relevant history\n3. Examination findings\n4. Assessment\n5. Care plan\n6. Follow-up instructions\n\nVerify all clinical details before saving. This is a documentation template, not a clinical recommendation.'
      },
      {
        keywords: ['report', 'approve', 'approval'],
        answer: 'Report approval workflow: open the relevant report, verify patient identity and report details, review the findings, resolve any discrepancies and approve only when authorized. Follow your facility’s reporting policy.'
      },
      {
        keywords: ['follow up', 'follow-up', 'checklist'],
        answer: 'Follow-up checklist:\n\n1. Record the consultation summary.\n2. Document the care plan.\n3. Specify follow-up instructions.\n4. Record any required tests or referrals.\n5. Confirm the next appointment according to facility policy.'
      },
      {
        keywords: ['medical term', 'meaning', 'explain'],
        answer: 'I can explain general medical terminology in simple language. Please provide the medical term. Verify clinical interpretations against trusted medical references and professional guidance.'
      }
    ],

    driver: [
      {
        keywords: ['trip workflow', 'trip process', 'assigned trip'],
        answer: 'General trip workflow:\n\n1. Check your assigned requests.\n2. Review the pickup and destination details.\n3. Accept the trip only when authorized and available.\n4. Follow dispatch instructions.\n5. Update trip status at the appropriate stages.\n6. Confirm completion according to your organization’s procedure.\n\nLive assignments are not available through this assistant.'
      },
      {
        keywords: ['before a trip', 'pre-trip', 'check before', 'vehicle check', 'checklist'],
        answer: 'Pre-trip checklist:\n\n1. Check vehicle condition and fuel.\n2. Inspect tires, brakes and lights.\n3. Verify required documents.\n4. Check communication equipment.\n5. Confirm assigned trip details.\n6. Ensure required safety equipment is available.\n7. Report any vehicle issue before departure.'
      },
      {
        keywords: ['incident', 'accident', 'report an issue'],
        answer: 'Incident reporting steps:\n\n1. Prioritize personal and passenger safety.\n2. Contact emergency services if needed.\n3. Inform the dispatch or supervisor immediately.\n4. Record the incident details and relevant time.\n5. Follow your organization’s reporting procedure.\n\nDo not use this assistant as a substitute for emergency reporting.'
      },
      {
        keywords: ['pickup', 'pick up', 'passenger'],
        answer: 'At pickup: verify the assigned request, confirm the correct pickup location, follow dispatch instructions and communicate professionally. Follow patient privacy and safe-transport procedures.'
      },
      {
        keywords: ['drop off', 'destination', 'reached'],
        answer: 'At drop-off: confirm the destination, follow safe handover procedures, notify the appropriate receiving staff and update the trip status according to your dashboard workflow.'
      },
      {
        keywords: ['trip status', 'update status', 'on the way'],
        answer: 'Update trip status only when the corresponding trip stage has actually occurred. Follow the dashboard workflow and dispatch instructions. This assistant cannot read or update live trip status.'
      }
    ],

    admin: [
      {
        keywords: ['facility', 'hospital', 'clinic'],
        answer: 'Facility management checklist:\n\n1. Review facility details.\n2. Verify contact information.\n3. Check facility status.\n4. Review authorized capacity information.\n5. Update records only through approved admin controls.\n\nThis assistant cannot modify facility data.'
      },
      {
        keywords: ['capacity', 'bed', 'availability'],
        answer: 'Capacity monitoring workflow: review the facility capacity dashboard, check the latest verified updates, identify reported shortages and coordinate with the responsible facility team. This assistant does not access live capacity data.'
      },
      {
        keywords: ['referral', 'refer'],
        answer: 'Referral workflow: review the referral request, verify the relevant details, identify the appropriate receiving facility using approved information, track the referral through authorized dashboard controls and document its outcome.'
      },
      {
        keywords: ['ambulance', 'dispatch', 'transport'],
        answer: 'Ambulance operations checklist:\n\n1. Review incoming requests.\n2. Verify request information.\n3. Check authorized assignment details.\n4. Coordinate with the dispatch team.\n5. Monitor reported status updates.\n6. Escalate unresolved incidents.\n\nThis assistant cannot access live ambulance operations.'
      },
      {
        keywords: ['user management', 'manage user', 'account', 'role', 'permission'],
        answer: 'User management workflow: verify the user’s identity and organizational authorization, assign only the required role, review access permissions and follow your organization’s account security policy. Never share passwords or access tokens.'
      },
      {
        keywords: ['incident report', 'incident'],
        answer: 'Incident report template:\n\n1. Incident reference\n2. Date and time\n3. Facility or department\n4. Incident description\n5. People or services affected\n6. Immediate actions taken\n7. Escalation details\n8. Follow-up actions\n\nUse verified facts and submit through the approved reporting process.'
      },
      {
        keywords: ['audit', 'logs', 'activity'],
        answer: 'Audit workflow: review authorized activity logs, identify unusual access or operational patterns, document relevant evidence and escalate concerns through the organization’s security process. Do not share confidential records.'
      },
      {
        keywords: ['operations checklist', 'operation checklist'],
        answer: 'Daily operations checklist:\n\n1. Review facility status.\n2. Review reported capacity.\n3. Check referral workflow.\n4. Review ambulance operations.\n5. Check unresolved incidents.\n6. Review user access and audit alerts.\n7. Escalate outstanding issues.'
      }
    ]
  };

  const roleFaq = faq[role] || [];

  for (const item of roleFaq) {
    if (item.keywords.some((keyword) => text.includes(keyword))) {
      return item.answer;
    }
  }

  const fallbacks = {
    doctor: 'I can help with appointment workflows, patient record procedures, consultation note templates, report approvals and follow-up checklists. Try asking about one of these topics. This demo cannot access patient records or make clinical decisions.',
    driver: 'I can help with trip workflows, pre-trip checks, pickup and drop-off procedures, trip status guidance and incident reporting. This demo cannot access live trips, GPS or dispatch data.',
    admin: 'I can help with facility management, capacity monitoring, referrals, ambulance workflows, user management, audit procedures and operational checklists. This demo is not connected to live operational data.'
  };

  return fallbacks[role] || 'I can help with general CareSynapse workflow guidance.';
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
    options: role === 'patient' ? null : (roleFaqOptions[role] || null),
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
    let options = role === 'patient' ? null : (roleFaqOptions[role] || null)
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
  if (role === 'patient') {
    setCareStep('awaiting_problem')
  }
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
