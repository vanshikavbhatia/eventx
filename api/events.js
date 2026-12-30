import { send, methodNotAllowed } from './_lib/supabase.js'
import { createClient } from '@supabase/supabase-js'

function getClient() {
  return createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return methodNotAllowed(res, ['GET'])
  }
  const supabase = getClient()
  const { data, error } = await supabase
    .from('events')
    .select('id, title, description, event_date, location')
    .order('event_date', { ascending: true })
  if (error) {
    return send(res, 500, { error: 'Failed to load events' })
  }
  return send(res, 200, data)
}
