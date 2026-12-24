export async function authenticate({ email, password, role }, fetchImpl = fetch) {
  let response
  try {
    response = await fetchImpl('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
    })
  } catch {
    throw new Error('Unable to reach the login service. Check your connection and try again.')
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
    throw new Error(result.error || 'Sign in failed. Check your credentials and try again.')
  }

  if (
    typeof result.token !== 'string' ||
    !result.token ||
    !result.user ||
    typeof result.user !== 'object' ||
    typeof result.user.id !== 'string' ||
    typeof result.user.role !== 'string'
  ) {
    throw new Error('The login service returned incomplete account information.')
  }

  if (result.user.role !== role) {
    throw new Error(`This account is for ${result.user.role}. Select that role and try again.`)
  }

  return {
    token: result.token,
    user: { ...result.user, email: email.trim().toLowerCase() },
  }
}
