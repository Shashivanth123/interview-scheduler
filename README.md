# Interview Scheduler

**Live:** https://shashivanth123.github.io/interview-scheduler/
**Repo:** https://github.com/Shashivanth123/interview-scheduler

A lightweight, client-side interview scheduler with Day / Week / Month calendar views,
Google Sign-In, and Firestore storage. Built with plain HTML, CSS, and JavaScript
using the Firebase compat SDK (no build step required).

> This repo is public, including `js/firebase-config.js` (safe to expose — Firebase
> web API keys are not secret) and the apply-notification email address hardcoded
> in `js/opportunities.js`. If you fork this for someone else, replace that email
> first.

## Features

- Google SSO sign-in (Firebase Authentication)
- Add / edit / delete interviews (company, role, city, date, time, mode, apply link, notes, status)
- Month, Week, and Day calendar views with navigation (prev/next/today)
- **Browse Opportunities** board: a shared, crowdsourced list of interview openings
  across Indian tech hubs (Hyderabad, Bangalore, Chennai, Pune, Mumbai, Delhi, Noida,
  Gurugram, ...), filterable by city, role/company search, and experience level.
  Any signed-in user can add entries; only the creator can edit/delete their own.
  This is **manually curated**, not live-scraped — there's a "Load Sample Data"
  button to seed a few example entries per city.
- **Apply tracking + email notification**: clicking "Apply" on an opportunity opens
  the link, marks it "Applied ✓" for you (won't re-notify on repeat clicks), and
  queues a confirmation email to `derangulachinnu99@gmail.com` via the Firebase
  "Trigger Email from Firestore" extension (one-time setup required — see below).
- Data is scoped per signed-in user in Firestore (`users/{uid}/interviews/{id}`,
  `users/{uid}/applications/{id}`); opportunities are shared in a top-level
  `opportunities` collection
- Real-time updates via Firestore `onSnapshot` — changes reflect instantly across tabs
- Light/dark friendly styling

## Project structure

```
interview scheduler/
├── index.html            Main HTML shell (login, calendar tab, opportunities tab, modals)
├── css/
│   └── style.css         All styling
├── js/
│   ├── firebase-config.js  Firebase initialization
│   ├── auth.js              Google sign-in/out + auth state listener
│   ├── calendar.js           Pure rendering logic for month/week/day views
│   ├── opportunities.js       Shared opportunities board: CRUD, filters, sample data seed
│   └── app.js                  App state, Firestore CRUD, modal, view/tab navigation
├── firestore.rules       Recommended Firestore security rules
└── README.md
```

## Setup

### 1. Firebase Console configuration

The app is already wired to the Firebase project `interview-scheduler-c7a0d`
(`js/firebase-config.js`). Before running it, in the [Firebase Console](https://console.firebase.google.com/):

1. **Authentication** → Sign-in method → enable **Google** as a sign-in provider.
2. **Authentication** → Settings → Authorized domains → make sure `localhost`
   (and your deployed domain, if any) is listed.
3. **Firestore Database** → create a database (production or test mode).
4. **Firestore Database** → Rules → paste the contents of `firestore.rules` and publish.
   This ensures each user can only read/write their own interviews, and that the
   shared `opportunities` board is readable by any signed-in user but only
   editable/deletable by whoever created each entry.
   > Re-publish `firestore.rules` any time this file changes — the current version
   > also covers the `opportunities`, `applications`, and `mail` collections.

### 1a. Enable the "you applied" email notification (optional but required for emails to actually send)

Writing to Firestore alone does **not** send an email — a Firebase Extension has
to watch for it and call an SMTP server. One-time setup:

1. Firebase Console → **Extensions** → browse and install **"Trigger Email from Firestore"**
   (`firestore-send-email`). This requires the project to be on the **Blaze
   (pay-as-you-go) plan** — at this app's volume, actual cost is effectively $0,
   but Blaze must be enabled to install any extension.
2. During install, configure:
   - **SMTP connection URI** — e.g. for Gmail SMTP:
     `smtps://YOUR_GMAIL_ADDRESS:YOUR_16_CHAR_APP_PASSWORD@smtp.gmail.com:465`
     (requires 2-Step Verification on that Google account, then generate an
     [App Password](https://myaccount.google.com/apppasswords) — your normal
     Gmail password won't work here). Any other SMTP provider works too
     (SendGrid, Mailgun, Brevo, etc.).
   - **Mail collection** — set to `mail` (matches what `js/opportunities.js` writes to).
   - **Default FROM address** — the address emails will appear to come from.
3. Save. From then on, every time you click "Apply" in the app, a document is
   written to `mail`, and the extension's Cloud Function sends the email to
   `derangulachinnu99@gmail.com` within a few seconds.

If you skip this step, "Apply" still works (opens the link, marks it Applied) —
you just won't receive the confirmation email until the extension is installed.

### 2. Run locally

This is a static site — no npm install or build step needed. Use any local
static server (opening `index.html` directly via `file://` will not work because
Firebase Auth popups require `http://` or `https://`):

```bash
# Option A: Python
python -m http.server 4000

# Option B: Node (npx)
npx serve . -l 4000

# Option C: VS Code "Live Server" extension
```

Then open `http://localhost:4000` (or whichever port your server uses) in the browser.

### 3. Sign in

Click **Sign in with Google** on the landing screen. After signing in, you'll land
on the calendar dashboard.

## Using the app

- **Add an interview**: click any date cell (month/week view) or the "+ Add Interview"
  button, fill in the form, and save.
- **Edit an interview**: click an existing event pill/row to open it prefilled in the modal.
- **Delete an interview**: open it, then click "Delete".
- **Switch views**: use the Month / Week / Day toggle in the toolbar.
- **Navigate**: use the `‹` / `›` arrows or "Today" to jump between periods.
- **Browse Opportunities tab**: switch to it from the top tab bar to see interview
  openings across cities. Filter by city, experience level, mode (Online Apply /
  Walk-in / Onsite), or search company/role. Click "+ Add Opportunity" to
  contribute one, or "Load Sample Data" to seed a few example entries (one per
  major city) to see the layout populated.
- **"Today's Online Interviews" toggle**: narrows the board to only entries whose
  interview `date` is today and whose mode is Online — a quick way to see who's
  actually interviewing online today, on top of the other filters. Depends on
  entries having their interview date filled in when added.
- **List / Calendar layout**: switch Browse Opportunities to "Calendar" to see the
  shared board (all cities, everyone's entries — not just your own) on the same
  Month / Week / Day calendar used for personal interviews, grouped by each
  opportunity's interview date. Click an empty day to add a new opportunity
  pre-filled with that date; click an existing entry to edit it (if you own it),
  apply (if it has a link), or see a quick summary otherwise. All existing filters
  (city, experience, mode, search, Today's Online) still apply in calendar view.
- **Apply**: click "Apply" on any listing with a link — it opens the link in a
  new tab, flips the button to "Applied ✓", and (once the extension from step 1a
  is installed) sends a confirmation email to `derangulachinnu99@gmail.com`.

## Data model

### Personal interviews — `users/{uid}/interviews/{interviewId}`

| Field       | Type   | Notes                                   |
|-------------|--------|------------------------------------------|
| company     | string | Company name                             |
| role        | string | Job title / role                         |
| city        | string | Interview city                           |
| date        | string | `YYYY-MM-DD`                             |
| time        | string | `HH:MM` (24h), optional                  |
| mode        | string | `Online` \| `Walk-in` \| `Onsite`         |
| link        | string | Apply / meeting link, optional           |
| notes       | string | Free text                                |
| status      | string | `upcoming` \| `completed` \| `cancelled` |
| createdAt   | timestamp | Server timestamp, set on create       |
| updatedAt   | timestamp | Server timestamp, set on every save   |

### Shared opportunities board — `opportunities/{opportunityId}`

| Field       | Type   | Notes                                                        |
|-------------|--------|----------------------------------------------------------------|
| company     | string | Company name                                                   |
| role        | string | Job title / role                                                |
| city        | string | One of the tech-hub cities, or `Other`                          |
| experience  | string | `Fresher` \| `0-2 years` \| `2-5 years` \| `5+ years`            |
| date        | string | Interview date `YYYY-MM-DD`, optional                           |
| time        | string | `HH:MM` (24h), optional                                          |
| mode        | string | `Walk-in` \| `Online` \| `Onsite`                                |
| link        | string | Apply link, optional                                             |
| source      | string | Where this was found (careers page, job board, etc.)            |
| postedDate  | string | `YYYY-MM-DD`, used for sorting                                   |
| notes       | string | Free text                                                        |
| createdBy   | string | UID of the user who added it — enforced by security rules       |
| createdAt / updatedAt | timestamp | Server timestamps                                    |

### Applications (apply tracking) — `users/{uid}/applications/{opportunityId}`

Document ID matches the opportunity's ID, so re-applying is idempotent (no duplicate emails).

| Field         | Type      | Notes                          |
|---------------|-----------|----------------------------------|
| opportunityId | string    | Matches the opportunity doc ID   |
| company, role, city, link | string | Snapshot of the opportunity at apply time |
| appliedAt     | timestamp | Server timestamp                 |

### Outbound mail queue — `mail/{autoId}`

Written by the app, consumed by the "Trigger Email from Firestore" extension.
Matches that extension's expected schema (`to`, `message.subject`, `message.text`).

## Deployment

Since this is a static site, it can be deployed to **Firebase Hosting** directly:

```bash
npm install -g firebase-tools
firebase login
firebase init hosting   # select this folder as the public directory
firebase deploy
```

Remember to add your deployed domain to Firebase Authentication's **Authorized domains** list.

### Currently deployed via GitHub Pages

This app is also live at **https://shashivanth123.github.io/interview-scheduler/**,
served directly from the `master` branch root of
[github.com/Shashivanth123/interview-scheduler](https://github.com/Shashivanth123/interview-scheduler)
via GitHub Pages (Settings → Pages in the repo). To update the live site, just
push to `master` — Pages rebuilds automatically within a minute or two.

> **Action needed**: add `shashivanth123.github.io` to Firebase Authentication's
> **Authorized domains** list (Console → Authentication → Settings → Authorized
> domains) or Google Sign-In will fail on the live URL with an
> `auth/unauthorized-domain` error.
