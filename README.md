# Petit Parleur — website (v2 front-end)

Static front-end for the Petit Parleur PRD v2: hamburger navigation, all
content pages, and a monthly booking calendar with a green / yellow / red
availability model.

## Files
- `index.html` — all pages/sections (single-page site with anchor navigation)
- `styles.css` — pink / baby blue / butter yellow design system
- `script.js` — drawer nav, monthly calendar, booking request flow, forms

## Deploy
Static files only — works on GitHub Pages, Netlify, or any static host.
See the chat thread for step-by-step GitHub Pages instructions.

## What's real vs. simulated in this build
This is the **front-end only**, matching PRD v2 Section 10 ("Phase 1 —
shipped"). It's a fully working demo of the experience, but a few things
are intentionally simulated in the browser rather than backed by a real
server:

- **Booking requests** are held in `localStorage` on your device, not in a
  shared database. Two different visitors won't see each other's holds.
- **The "Request received" modal** previews what the real emails would say —
  no email is actually sent.
- **There is no admin backend, login, accounts, payment tracking, live
  chat, Google Calendar sync, or Q&A chatbot.** The Q&A page here is a
  static FAQ accordion, not the chatbot described in PRD Section 16.

Building those pieces for real requires a backend (database + auth +
server logic) — see PRD v2 Section 10 for the recommended phased plan.
