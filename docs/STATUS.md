# Draftly — Assistant Pending Tasks

## UX / Product (Inbox)
- [x] Landing page implemented
- [x] Landing page redesign (clean, professional, premium UI)
- [x] Responsive UX fixes (Inbox + Knowledge/Drafts)
- [x] Inbox polish (spacing, empty states, button hierarchy)
- [x] Small-screen button alignment fix
- [x] Trust cues in Draft panel (citations, “Why this draft?”, safety checklist)
- [x] Conversation list triage (preview, unread badge, time‑since, status)
- [x] Thread header with customer context (name/phone, tags, SLA)
- [x] Draft panel versions/diff + tone selector
- [ ] Optional: tabbed mobile inbox (Conversations / Thread / Draft)

## UX Reviewer Actions
- [x] Make approval feel like a “cockpit”
- [x] Stronger action hierarchy (“Send reply” primary, others secondary/tertiary)
- [x] Local trust banner inside Draft panel

## Frontend (General)
- [x] Loading skeletons + robust empty states across Knowledge/Drafts
- [x] Toast/error handling for API failures
- [x] Sidebar styling to feel product‑grade (less admin)

## Backend / API
- [x] Consistent error responses (standard schema)
- [x] OpenAPI cleanup (tags, descriptions)
- [x] Webhook idempotency + signature verification stubs
- [x] Draft safety metadata support (citations/confidence structure)
- [x] Celery retry policy config

## Production Readiness (Assistant side)
- [x] Analytics event stubs (draft generated/approved/sent)
- [x] API rate‑limit placeholders
- [x] Docs: setup + runbook
