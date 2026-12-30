# Event X

Hackathon registration and team management app.

## Features

- Browse upcoming hackathons (public event list)
- Sign up / log in / secure log out (Supabase Auth, session persists on refresh)
- Register for events with validation (name, college, phone) and duplicate protection
- Dashboard: my registrations, create / edit / delete teams (max 5 members)
- Teams are private to their owner; registrations are private to the user
- Minimalist white theme, responsive on mobile and desktop

## Technologies

- React + Vite (JavaScript), plain CSS (no router, no UI library)
- Vercel Node serverless functions in /api
- Supabase: Auth + Postgres with Row Level Security
- @supabase/supabase-js

## Setup

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env` and fill in:
   - `VITE_SUPABASE_URL` - your Supabase project URL
   - `VITE_SUPABASE_PUBLISHABLE_KEY` - your Supabase publishable (anon) key
3. Run locally: `npm run dev`
4. Build: `npm run build`

## API

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | /api/events | public | List events |
| GET | /api/registrations | bearer token | List my registrations |
| POST | /api/registrations | bearer token | Register for an event (409 if already registered) |
| GET | /api/teams | bearer token | List my teams |
| POST | /api/teams | bearer token | Create a team |
| PATCH | /api/teams?id= | bearer token | Edit team name / members |
| DELETE | /api/teams?id= | bearer token | Delete a team |

Errors: 400 bad input, 401 no/invalid token, 404 team not found or not owned, 405 wrong method, 409 already registered.

## Live URL

Deploying - live URL will be added here.
