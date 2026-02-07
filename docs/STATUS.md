# Draftly — Assistant Pending Tasks

## UX / Product (Inbox)
- [x] Landing page implemented
- [x] Responsive UX fixes (Inbox + Knowledge/Drafts)
- [x] Inbox polish (spacing, empty states, button hierarchy)
- [x] Small-screen button alignment fix
- [x] Trust cues in Draft panel (citations, “Why this draft?”, safety checklist)
- [ ] Conversation list triage (preview, unread badge, time‑since, status)
- [ ] Thread header with customer context (name/phone, tags, SLA)
- [ ] Draft panel versions/diff + tone selector
- [ ] Optional: tabbed mobile inbox (Conversations / Thread / Draft)

## UX Reviewer Actions
- [x] Make approval feel like a “cockpit”
- [x] Stronger action hierarchy (“Send reply” primary, others secondary/tertiary)
- [x] Local trust banner inside Draft panel

## Frontend (General)
- [ ] Loading skeletons + robust empty states across Knowledge/Drafts
- [ ] Toast/error handling for API failures
- [ ] Sidebar styling to feel product‑grade (less admin)

## Backend / API
- [ ] Consistent error responses (standard schema)
- [ ] OpenAPI cleanup (tags, descriptions)
- [ ] Webhook idempotency + signature verification stubs
- [ ] Draft safety metadata support (citations/confidence structure)
- [ ] Celery retry policy config

## Production Readiness (Assistant side)
- [ ] Analytics event stubs (draft generated/approved/sent)
- [ ] API rate‑limit placeholders
- [ ] Docs: setup + runbook
