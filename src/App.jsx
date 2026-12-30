import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

// ---------- helpers ----------

async function api(url, { method = 'GET', token, body } = {}) {
  const res = await fetch(url, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  let data
  try {
    data = await res.json()
  } catch {
    data = {}
  }
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`)
    err.status = res.status
    throw err
  }
  return data
}

const isValidName = (v) => v.trim().length >= 2 && v.trim().length <= 80
const isValidCollege = (v) => v.trim().length >= 2 && v.trim().length <= 120
const isValidPhone = (v) => /^[0-9]{10,15}$/.test(v.trim())
const isValidTeamName = (v) => v.trim().length >= 2 && v.trim().length <= 60

function formatDate(d) {
  const date = new Date(d + (d.length === 10 ? 'T00:00:00' : ''))
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

// ---------- auth form ----------

function AuthForm({ onSignedIn }) {
  const [mode, setMode] = useState('login')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function submit(e) {
    e.preventDefault()
    setError('')
    setNotice('')
    if (mode === 'signup') {
      if (!isValidName(fullName)) {
        setError('Name must be 2-80 characters')
        return
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters')
        return
      }
    }
    setBusy(true)
    try {
      if (mode === 'signup') {
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { full_name: fullName.trim() } },
        })
        if (err) throw err
        if (data.session) {
          onSignedIn(data.session)
        } else {
          setNotice('Signup successful. Please check your email to confirm, then log in.')
          setMode('login')
        }
      } else {
        const { data, error: err } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })
        if (err) throw err
        onSignedIn(data.session)
      }
    } catch (err) {
      setError(err.message || 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card">
      <div className="tabs">
        <button
          type="button"
          className={mode === 'login' ? 'btn' : 'btn secondary'}
          onClick={() => { setMode('login'); setError(''); setNotice('') }}
          disabled={busy}
        >
          Log in
        </button>
        <button
          type="button"
          className={mode === 'signup' ? 'btn' : 'btn secondary'}
          onClick={() => { setMode('signup'); setError(''); setNotice('') }}
          disabled={busy}
        >
          Sign up
        </button>
      </div>
      <form onSubmit={submit}>
        {mode === 'signup' && (
          <label>
            Full name
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your name"
              autoComplete="name"
            />
          </label>
        )}
        <label>
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
          />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'}
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
          />
        </label>
        {error && <div className="msg error">{error}</div>}
        {notice && <div className="msg success">{notice}</div>}
        <button className="btn" type="submit" disabled={busy}>
          {busy ? 'Please wait...' : mode === 'signup' ? 'Create account' : 'Log in'}
        </button>
      </form>
    </div>
  )
}

// ---------- registration form ----------

function RegistrationForm({ event, token, onRegistered, onCancel }) {
  const [fullName, setFullName] = useState('')
  const [college, setCollege] = useState('')
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault()
    setError('')
    if (!isValidName(fullName)) {
      setError('Name must be 2-80 characters')
      return
    }
    if (!isValidCollege(college)) {
      setError('College must be 2-120 characters')
      return
    }
    if (!isValidPhone(phone)) {
      setError('Phone must be 10-15 digits')
      return
    }
    setBusy(true)
    try {
      const registration = await api('/api/registrations', {
        method: 'POST',
        token,
        body: { event_id: event.id, full_name: fullName.trim(), college: college.trim(), phone: phone.trim() },
      })
      onRegistered(registration)
    } catch (err) {
      setError(err.message || 'Failed to register')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="card">
      <h3>Register for {event.title}</h3>
      <label>
        Full name
        <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="2-80 characters" />
      </label>
      <label>
        College
        <input value={college} onChange={(e) => setCollege(e.target.value)} placeholder="2-120 characters" />
      </label>
      <label>
        Phone
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-15 digits" />
      </label>
      {error && <div className="msg error">{error}</div>}
      <div className="row">
        <button className="btn" type="submit" disabled={busy}>
          {busy ? 'Registering...' : 'Register'}
        </button>
        <button className="btn secondary" type="button" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
      </div>
    </form>
  )
}

// ---------- teams section ----------

function TeamsSection({ token, events, registrations }) {
  const [teams, setTeams] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [editName, setEditName] = useState('')
  const [editMembers, setEditMembers] = useState('')
  const [newName, setNewName] = useState('')
  const [newMembers, setNewMembers] = useState('')
  const [newEventId, setNewEventId] = useState('')

  const registeredEvents = events.filter((ev) => registrations.some((r) => r.event_id === ev.id))

  async function loadTeams() {
    setLoadError('')
    try {
      const data = await api('/api/teams', { token })
      setTeams(data)
    } catch (err) {
      setLoadError(err.message || 'Failed to load teams')
    }
  }

  useEffect(() => {
    loadTeams()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  function parseMembersInput(value) {
    const members = value.split(',').map((m) => m.trim()).filter(Boolean)
    return members
  }

  async function createTeam(e) {
    e.preventDefault()
    setFormError('')
    if (!isValidTeamName(newName)) {
      setFormError('Team name must be 2-60 characters')
      return
    }
    if (!newEventId) {
      setFormError('Choose an event for the team')
      return
    }
    const members = parseMembersInput(newMembers)
    if (members.length > 5) {
      setFormError('Team can have at most 5 members')
      return
    }
    setBusy(true)
    try {
      await api('/api/teams', {
        method: 'POST',
        token,
        body: { event_id: newEventId, name: newName.trim(), members },
      })
      setNewName('')
      setNewMembers('')
      setNewEventId('')
      await loadTeams()
    } catch (err) {
      setFormError(err.message || 'Failed to create team')
    } finally {
      setBusy(false)
    }
  }

  function startEdit(team) {
    setEditingId(team.id)
    setEditName(team.name)
    setEditMembers((team.members || []).join(', '))
    setFormError('')
  }

  async function saveEdit(e) {
    e.preventDefault()
    setFormError('')
    if (!isValidTeamName(editName)) {
      setFormError('Team name must be 2-60 characters')
      return
    }
    const members = parseMembersInput(editMembers)
    if (members.length > 5) {
      setFormError('Team can have at most 5 members')
      return
    }
    setBusy(true)
    try {
      await api(`/api/teams?id=${editingId}`, {
        method: 'PATCH',
        token,
        body: { name: editName.trim(), members },
      })
      setEditingId(null)
      await loadTeams()
    } catch (err) {
      setFormError(err.message || 'Failed to update team')
    } finally {
      setBusy(false)
    }
  }

  async function deleteTeam(team) {
    if (busy) return
    setBusy(true)
    setFormError('')
    try {
      await api(`/api/teams?id=${team.id}`, { method: 'DELETE', token })
      await loadTeams()
    } catch (err) {
      setFormError(err.message || 'Failed to delete team')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="section">
      <h2>My teams</h2>

      {registeredEvents.length === 0 && (
        <div className="msg info">Register for an event first, then create a team for it.</div>
      )}

      {registeredEvents.length > 0 && (
        <form onSubmit={createTeam} className="card">
          <h3>Create team</h3>
          <label>
            Event
            <select value={newEventId} onChange={(e) => setNewEventId(e.target.value)}>
              <option value="">Choose an event...</option>
              {registeredEvents.map((ev) => (
                <option key={ev.id} value={ev.id}>{ev.title}</option>
              ))}
            </select>
          </label>
          <label>
            Team name
            <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="2-60 characters" />
          </label>
          <label>
            Members (comma separated, max 5)
            <input value={newMembers} onChange={(e) => setNewMembers(e.target.value)} placeholder="Alice, Bob, Carol" />
          </label>
          {formError && <div className="msg error">{formError}</div>}
          <button className="btn" type="submit" disabled={busy}>
            {busy ? 'Saving...' : 'Create team'}
          </button>
        </form>
      )}

      {teams === null && !loadError && <div className="msg info">Loading teams...</div>}
      {loadError && <div className="msg error">{loadError}</div>}
      {teams !== null && teams.length === 0 && !loadError && (
        <div className="msg info">You have no teams yet.</div>
      )}
      {teams !== null && teams.map((team) => {
        const ev = events.find((e2) => e2.id === team.event_id)
        return (
          <div key={team.id} className="team-item">
            {editingId === team.id ? (
              <form onSubmit={saveEdit}>
                <label>
                  Team name
                  <input value={editName} onChange={(e) => setEditName(e.target.value)} />
                </label>
                <label>
                  Members (comma separated, max 5)
                  <input value={editMembers} onChange={(e) => setEditMembers(e.target.value)} />
                </label>
                <div className="row">
                  <button className="btn small" type="submit" disabled={busy}>Save</button>
                  <button className="btn secondary small" type="button" onClick={() => setEditingId(null)} disabled={busy}>
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <>
                <h3>{team.name}</h3>
                <div className="members">
                  Members: {(team.members || []).length > 0 ? team.members.join(', ') : 'No members added'}
                </div>
                <div className="meta">Event: {ev ? ev.title : 'Unknown event'}</div>
                <div className="actions">
                  <button className="btn small" type="button" onClick={() => startEdit(team)} disabled={busy}>Edit</button>
                  <button className="btn danger small" type="button" onClick={() => deleteTeam(team)} disabled={busy}>Delete</button>
                </div>
              </>
            )}
          </div>
        )
      })}
    </div>
  )
}

// ---------- app ----------

export default function App() {
  const [session, setSession] = useState(null)
  const [loadingSession, setLoadingSession] = useState(true)
  const [events, setEvents] = useState(null)
  const [eventsError, setEventsError] = useState('')
  const [registrations, setRegistrations] = useState([])
  const [regError, setRegError] = useState('')
  const [regFormEvent, setRegFormEvent] = useState(null)
  const [regNotice, setRegNotice] = useState('')
  const [userEmail, setUserEmail] = useState('')

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoadingSession(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    api('/api/events')
      .then(setEvents)
      .catch((err) => setEventsError(err.message || 'Failed to load events'))
  }, [])

  useEffect(() => {
    if (session?.user) {
      setUserEmail(session.user.email || '')
      api('/api/registrations', { token: session.access_token })
        .then((data) => { setRegistrations(data); setRegError('') })
        .catch((err) => setRegError(err.message || 'Failed to load registrations'))
    } else {
      setUserEmail('')
      setRegistrations([])
    }
  }, [session])

  async function logOut() {
    await supabase.auth.signOut()
    setRegFormEvent(null)
    setRegNotice('')
  }

  const registeredEventIds = new Set(registrations.map((r) => r.event_id))

  return (
    <div className="container">
      <header className="header">
        <h1>Event X</h1>
        {session && (
          <div className="row">
            <span className="user">{userEmail}</span>
            <button className="btn secondary small" type="button" onClick={logOut}>Log out</button>
          </div>
        )}
      </header>

      {loadingSession && <div className="msg info">Loading...</div>}

      {!loadingSession && !session && (
        <AuthForm
          onSignedIn={(s) => {
            setSession(s)
          }}
        />
      )}

      <h2>Events</h2>
      {eventsError && <div className="msg error">{eventsError}</div>}
      {events === null && !eventsError && <div className="msg info">Loading events...</div>}
      {events !== null && events.length === 0 && !eventsError && (
        <div className="msg info">No events yet. Check back soon.</div>
      )}
      {events !== null &&
        events.map((ev) => {
          const registered = registeredEventIds.has(ev.id)
          return (
            <div key={ev.id} className="card">
              <h3>{ev.title}</h3>
              <div className="meta">{formatDate(ev.event_date)} - {ev.location}</div>
              <div className="desc">{ev.description}</div>
              {session ? (
                <div className="event-actions">
                  {registered ? (
                    <button className="btn secondary" type="button" disabled>Registered</button>
                  ) : regFormEvent?.id === ev.id ? null : (
                    <button className="btn" type="button" onClick={() => { setRegFormEvent(ev); setRegNotice('') }}>
                      Register
                    </button>
                  )}
                </div>
              ) : (
                <div className="meta event-actions">Log in to register</div>
              )}
              {regFormEvent?.id === ev.id && session && (
                <RegistrationForm
                  event={ev}
                  token={session.access_token}
                  onCancel={() => setRegFormEvent(null)}
                  onRegistered={(reg) => {
                    setRegistrations((prev) => [reg, ...prev])
                    setRegFormEvent(null)
                    setRegNotice(`Registered for ${ev.title}.`)
                  }}
                />
              )}
            </div>
          )
        })}

      {session && (
        <>
          {regNotice && <div className="msg success">{regNotice}</div>}
          <div className="section">
            <h2>My registrations</h2>
            {regError && <div className="msg error">{regError}</div>}
            {registrations.length === 0 && !regError && (
              <div className="msg info">You have not registered for any events yet.</div>
            )}
            {registrations.map((r) => {
              const ev = events?.find((e2) => e2.id === r.event_id)
              return (
                <div key={r.id} className="card">
                  <h3>{ev ? ev.title : 'Event'}</h3>
                  <div className="meta">{r.full_name} - {r.college} - {r.phone}</div>
                  {r.created_at && (
                    <div className="meta">Registered on {new Date(r.created_at).toLocaleString()}</div>
                  )}
                </div>
              )
            })}
          </div>
          <TeamsSection token={session.access_token} events={events || []} registrations={registrations} />
        </>
      )}
    </div>
  )
}
