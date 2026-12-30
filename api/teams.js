import { getUser, userClient, send, methodNotAllowed } from './_lib/supabase.js'

const isValidTeamName = (v) => typeof v === 'string' && v.trim().length >= 2 && v.trim().length <= 60
const isValidEventId = (v) => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)

function parseMembers(members) {
  if (!Array.isArray(members)) return { error: 'Members must be an array of names' }
  const cleaned = members
    .map((m) => (typeof m === 'string' ? m.trim() : ''))
    .filter((m) => m.length > 0)
  if (cleaned.length > 5) return { error: 'Team can have at most 5 members' }
  for (const m of cleaned) {
    if (m.length < 2 || m.length > 80) return { error: 'Each member name must be 2-80 characters' }
  }
  return { members: cleaned }
}

export default async function handler(req, res) {
  const allowed = ['GET', 'POST', 'PATCH', 'DELETE']
  if (!allowed.includes(req.method)) {
    return methodNotAllowed(res, allowed)
  }

  const auth = await getUser(req)
  if (auth.status) {
    return send(res, 401, { error: 'Unauthorized' })
  }

  const supabase = userClient(auth.token)

  if (req.method === 'GET') {
    const { data, error } = await supabase
      .from('teams')
      .select('id, event_id, name, members, created_at')
      .order('created_at', { ascending: false })
    if (error) {
      return send(res, 500, { error: 'Failed to load teams' })
    }
    return send(res, 200, data)
  }

  if (req.method === 'POST') {
    let body
    try {
      body = typeof req.body === 'object' && req.body !== null ? req.body : JSON.parse(req.body || '{}')
    } catch {
      return send(res, 400, { error: 'Invalid JSON body' })
    }

    const { event_id, name } = body
    if (!isValidEventId(event_id)) {
      return send(res, 400, { error: 'Valid event_id is required' })
    }
    if (!isValidTeamName(name)) {
      return send(res, 400, { error: 'Team name must be 2-60 characters' })
    }
    const parsed = parseMembers(body.members)
    if (parsed.error) {
      return send(res, 400, { error: parsed.error })
    }

    const { data, error } = await supabase
      .from('teams')
      .insert({ event_id, name: name.trim(), members: parsed.members })
      .select('id, event_id, name, members, created_at')
      .single()

    if (error) {
      if (error.code === '23503') {
        return send(res, 400, { error: 'Event not found' })
      }
      if (error.code === '23514') {
        return send(res, 400, { error: 'Invalid team details' })
      }
      return send(res, 500, { error: 'Failed to create team' })
    }
    return send(res, 201, data)
  }

  // PATCH and DELETE need ?id=
  const id = req.query && req.query.id
  if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return send(res, 400, { error: 'Valid team id is required' })
  }

  if (req.method === 'PATCH') {
    let body
    try {
      body = typeof req.body === 'object' && req.body !== null ? req.body : JSON.parse(req.body || '{}')
    } catch {
      return send(res, 400, { error: 'Invalid JSON body' })
    }

    const update = {}
    if (body.name !== undefined) {
      if (!isValidTeamName(body.name)) {
        return send(res, 400, { error: 'Team name must be 2-60 characters' })
      }
      update.name = body.name.trim()
    }
    if (body.members !== undefined) {
      const parsed = parseMembers(body.members)
      if (parsed.error) {
        return send(res, 400, { error: parsed.error })
      }
      update.members = parsed.members
    }
    if (Object.keys(update).length === 0) {
      return send(res, 400, { error: 'Nothing to update (provide name and/or members)' })
    }

    const { data, error } = await supabase
      .from('teams')
      .update(update)
      .eq('id', id)
      .select('id, event_id, name, members, created_at')

    if (error) {
      if (error.code === '23514') {
        return send(res, 400, { error: 'Invalid team details' })
      }
      return send(res, 500, { error: 'Failed to update team' })
    }
    if (!data || data.length === 0) {
      return send(res, 404, { error: 'Team not found' })
    }
    return send(res, 200, data[0])
  }

  // DELETE
  const { data, error } = await supabase
    .from('teams')
    .delete()
    .eq('id', id)
    .select('id')

  if (error) {
    return send(res, 500, { error: 'Failed to delete team' })
  }
  if (!data || data.length === 0) {
    return send(res, 404, { error: 'Team not found' })
  }
  return send(res, 200, { ok: true })
}
