# 💬 Nexus Messenger

Real-time messaging app built with **Next.js 14**, **Supabase**, and **TypeScript**.
Supports DMs, groups, supergroups with topics, voice messages, file sharing, and emoji reactions — with real multi-user real-time chat.

---

## 🚀 Quick Start (5 steps)

### Step 1 — Create a Supabase project (free)

1. Go to [supabase.com](https://supabase.com) and sign up
2. Click **New Project**, give it a name, choose a region, set a database password
3. Wait ~2 minutes for it to spin up

### Step 2 — Run the database schema

1. In your Supabase dashboard, go to **SQL Editor** → **New query**
2. Open `supabase-schema.sql` from this repo
3. Paste the entire file contents and click **Run**
4. You should see "Success. No rows returned."

### Step 3 — Get your API keys

In your Supabase dashboard:
- Go to **Settings** → **API**
- Copy **Project URL** and **anon public** key

### Step 4 — Configure environment variables

```bash
cp .env.local.example .env.local
```

Edit `.env.local`:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### Step 5 — Install and run

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) — register two accounts in different browser tabs and chat in real time!

---

## 🏗 Project Structure

```
src/
├── app/
│   ├── chat/page.tsx        # Main messenger UI (sidebar + chat area)
│   ├── login/page.tsx       # Sign in page
│   ├── register/page.tsx    # Registration page
│   ├── layout.tsx           # Root layout with AuthProvider
│   └── globals.css          # Global styles
├── hooks/
│   ├── useAuth.tsx          # Auth context (current user + profile)
│   ├── useChannels.ts       # Channels: fetch, create DM/group, realtime
│   ├── useMessages.ts       # Messages: fetch, send, realtime subscription
│   └── useContacts.ts       # Contacts: fetch, add, search users
├── lib/
│   └── supabase.ts          # Supabase browser client
└── types/
    └── index.ts             # TypeScript interfaces
```

---

## ✨ Features

| Feature | Details |
|---|---|
| **Auth** | Email/password + Google OAuth via Supabase Auth |
| **Real-time** | Messages appear instantly via Supabase Realtime (Postgres changes) |
| **Direct Messages** | One-on-one chats, online/offline status |
| **Groups** | Multi-member group chats with avatars |
| **Supergroups** | Groups with multiple topics (General, Announcements, Dev Chat, etc.) |
| **Voice messages** | Record and play back audio (Web Audio API, no mic permission needed) |
| **File sharing** | Images (inline preview), videos (player), documents (download) |
| **Emoji reactions** | React to any message, toggle on/off |
| **Reply threading** | Reply to specific messages |
| **Contact search** | Search registered users by name or username |
| **Auto contacts** | New registrations are automatically added to everyone's contact list |

---

## 🌐 Deploy to Vercel

```bash
npm install -g vercel
vercel
```

Add environment variables in Vercel dashboard:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

For Google OAuth, add your Vercel domain to Supabase:
**Auth** → **URL Configuration** → add `https://your-app.vercel.app/**` to Redirect URLs.

---

## 🔧 Enable Google OAuth (optional)

1. Go to [console.cloud.google.com](https://console.cloud.google.com)
2. Create a project → **APIs & Services** → **Credentials** → **OAuth 2.0 Client ID**
3. Add authorized redirect URI: `https://your-project.supabase.co/auth/v1/callback`
4. Copy Client ID and Secret
5. In Supabase: **Auth** → **Providers** → **Google** → paste credentials → Enable

---

## 🗄 Database Schema Overview

```
profiles          — user accounts (linked to auth.users)
contacts          — bidirectional contact relationships
channels          — DMs, groups, supergroups
channel_members   — who belongs to each channel
topics            — sub-channels inside supergroups
messages          — all messages with type (text/voice/file/image/video)
reactions         — emoji reactions on messages
```

All tables have **Row Level Security (RLS)** — users can only read/write their own data and channels they're members of.

---

## 🧪 Testing Multi-User Chat

1. Open two different browsers (or one normal + one incognito)
2. Register two separate accounts
3. User A: go to Contacts → Add Contact → search for User B
4. User A: click "New Message" → select User B → send a message
5. User B: the message appears in real time ⚡

Messages are delivered via **Supabase Realtime** (WebSocket + Postgres logical replication), so there's no polling — delivery is instant.
