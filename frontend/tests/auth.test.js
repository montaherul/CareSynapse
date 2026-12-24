import assert from 'node:assert/strict'
import { test } from 'node:test'
import { authenticate, registerAccount } from '../src/services/auth.js'

function response(body, ok = true) {
  return {
    ok,
    json: async () => body,
  }
}

test('authenticate sends normalized credentials and returns the API token and user', async () => {
  let request
  const result = await authenticate(
    { email: '  PATIENT@CARESYNAPSE.INVALID ', password: '123', role: 'patient' },
    async (url, options) => {
      request = { url, options }
      return response({ token: 'test-token', user: { id: 'patient-id', name: 'Patient', role: 'patient' } })
    },
  )

  assert.equal(request.url, '/api/auth/login')
  assert.equal(request.options.method, 'POST')
  assert.deepEqual(JSON.parse(request.options.body), {
    email: 'patient@caresynapse.invalid',
    password: '123',
  })
  assert.equal(result.token, 'test-token')
  assert.equal(result.user.email, 'patient@caresynapse.invalid')
})

test('authenticate surfaces API errors', async () => {
  await assert.rejects(
    authenticate(
      { email: 'patient@example.test', password: 'bad', role: 'patient' },
      async () => response({ error: 'Invalid email or password.' }, false),
    ),
    { message: 'Invalid email or password.' },
  )
})

test('authenticate rejects a login whose account role differs from the selected role', async () => {
  await assert.rejects(
    authenticate(
      { email: 'doctor@example.test', password: '123', role: 'patient' },
      async () => response({
        token: 'test-token',
        user: { id: 'doctor-id', name: 'Doctor', role: 'doctor' },
      }),
    ),
    { message: 'This account is for doctor. Select that role and try again.' },
  )
})

test('authenticate reports network failures', async () => {
  await assert.rejects(
    authenticate(
      { email: 'patient@example.test', password: '123', role: 'patient' },
      async () => { throw new TypeError('network down') },
    ),
    { message: 'Unable to reach the account service. Check your connection and try again.' },
  )
})

test('authenticate rejects incomplete success responses', async () => {
  await assert.rejects(
    authenticate(
      { email: 'patient@example.test', password: '123', role: 'patient' },
      async () => response({ user: { id: 'patient-id', role: 'patient' } }),
    ),
    { message: 'The account service returned incomplete account information.' },
  )
})

test('registration posts the selected role and returns an authenticated session', async () => {
  let request
  const session = await registerAccount(
    { name: 'Doctor Name', email: 'DOCTOR@EXAMPLE.TEST', password: 'secure-password', role: 'doctor' },
    async (url, options) => {
      request = { url, options }
      return response({
        token: 'registered-token',
        user: { id: 'doctor-id', name: 'Doctor Name', role: 'doctor' },
      })
    },
  )

  assert.equal(request.url, '/api/auth/register')
  assert.deepEqual(JSON.parse(request.options.body), {
    name: 'Doctor Name',
    email: 'doctor@example.test',
    password: 'secure-password',
    role: 'doctor',
  })
  assert.equal(session.user.role, 'doctor')
  assert.equal(session.token, 'registered-token')
})
