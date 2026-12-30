import { getUser, userClient, send, methodNotAllowed } from './_lib/supabase.js'

const isValidName = (v) => typeof v === 'string' && v.trim().length >= 2 && v.trim().length <= 80
const isValidCollege = (v) => typeof v === 'string' && v.trim().length >= 2 && v.trim().length <= 120
const isValidPhone = (v) => typeof v === 'string' && /^[0-9]{10,15}$/.test(v.trim())
const isValidEventId = (v) => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return methodNotAllowed(res, ['GET', 'POST'])
  }

  const auth = await getUser(req)
  if (auth.status) {
    return send(res, 401, { error: 'Unauthorized' })
  }

  const supabase = userClient(auth.token)

  if (req.method === 'GET') {
    const { data, error } = await supabase
      .from('registrations')
      .select('id, event_id, full_name, college, phone, created_at')
      .order('created_at', { ascending: false })
    if (error) {
      return send(res, 500, { error: 'Failed to load registrations' })
    }
    return send(res, 200, data)
  }

  // POST
  let body
  try {
    body = typeof req.body === 'object' && req.body !== null ? req.body : JSON.parse(req.body || '{}')
  } catch {
    return send(res, 400, { error: 'Invalid JSON body' })
  }

  const { event_id, full_name, college, phone } = body
  if (!isValidEventId(event_id)) {
    return send(res, 400, { error: 'Valid event_id is required' })
  }
  if (!isValidName(full_name)) {
    return send(res, 400, { error: 'Full name must be 2-80 characters' })
  }
  if (!isValidCollege(college)) {
    return send(res, 400, { error: 'College must be 2-120 characters' })
  }
  if (!isValidPhone(phone)) {
    return send(res, 400, { error: 'Phone must be 10-15 digits' })
  }

  const { data, error } = await supabase
    .from('registrations')
    .insert({ event_id, full_name: full_name.trim(), college: college.trim(), phone: phone.trim() })
    .select('id, event_id, full_name, college, phone, created_at')
    .single()

  if (error) {
    if (error.code === '23505') {
      return send(res, 409, { error: 'Already registered for this event' })
    }
    if (error.code === '23503') {
      return send(res, 400, { error: 'Event not found' })
    }
    if (error.code === '23514') {
      return send(res, 400, { error: 'Invalid registration details' })
    }
    return send(res, 500, { error: 'Failed to register' })
  }

  return send(res, 201, data)
}
