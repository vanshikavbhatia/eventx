import { createClient } from '@supabase/supabase-js'

const url = process.env.VITE_SUPABASE_URL
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY

function anonClient() {
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

// Client that carries the caller's JWT so RLS applies as that user.
function userClient(token) {
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
}

// Verifies the bearer token with auth.getUser(token).
// Returns { user, token } or { status: 401 }.
export async function getUser(req) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
  if (!token) return { status: 401 }
  const { data, error } = await anonClient().auth.getUser(token)
  if (error || !data || !data.user) return { status: 401 }
  return { user: data.user, token }
}

export function send(res, status, body) {
  return res.status(status).json(body)
}

export function methodNotAllowed(res, allowed) {
  res.setHeader('Allow', allowed.join(', '))
  return res.status(405).json({ error: 'Method not allowed' })
}

export { userClient }
