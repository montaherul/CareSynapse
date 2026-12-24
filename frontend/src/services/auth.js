const API_BASE = ''

async function requestAuth(path, payload, fetchImpl) {
  const url = path.startsWith('http') ? path : `${API_BASE}${path}`
  let response
  try {
    response = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
  } catch {
    throw new Error('Unable to reach the account service. Check your connection and try again.')
  }

  let result
  try {
    result = await response.json()
  } catch {
    throw new Error('The login service returned an invalid response. Please try again.')
  }

  if (!result || typeof result !== 'object') {
    throw new Error('The login service returned an invalid response. Please try again.')
  }

  if (!response.ok) {
    throw new Error(result.error || 'The account request failed. Please try again.')
  }

  if (
    typeof result.token !== 'string' ||
    !result.token ||
    !result.user ||
    typeof result.user !== 'object' ||
    typeof result.user.id !== 'string' ||
    typeof result.user.role !== 'string'
  ) {
    throw new Error('The account service returned incomplete account information.')
  }

  return result
}

function sessionFromResponse(result, email) {
  return {
    token: result.token,
    user: { ...result.user, email: email.trim().toLowerCase() },
  }
}

export async function authenticate({ email, password, role }, fetchImpl = fetch) {
  const normalizedEmail = email.trim().toLowerCase()
  const result = await requestAuth('/api/auth/login', {
    email: normalizedEmail,
    password,
  }, fetchImpl)

  if (result.user.role !== role) {
    throw new Error(`This account is for ${result.user.role}. Select that role and try again.`)
  }

  return sessionFromResponse(result, normalizedEmail)
}

export async function registerAccount({ name, email, password, role = 'patient' }, fetchImpl = fetch) {
  const normalizedEmail = email.trim().toLowerCase()
  const result = await requestAuth('/api/auth/register', {
    name: name.trim(),
    email: normalizedEmail,
    password,
    role,
  }, fetchImpl)

  if (result.user.role !== role) {
    throw new Error(`The account service registered this account as ${result.user.role}, not ${role}.`)
  }

  return sessionFromResponse(result, normalizedEmail)
}
