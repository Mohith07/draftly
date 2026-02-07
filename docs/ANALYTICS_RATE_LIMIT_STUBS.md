# Draftly — Analytics + Rate Limit Stubs

## Analytics Events (proposed)
- draft_generated
- draft_edited
- draft_approved
- draft_sent

## Suggested Integration Points
- Backend: emit events on draft creation/approval/send
- Frontend: emit events on user actions (approve, regenerate)

## Rate Limit Stubs
- Apply per-user limits on:
  - draft generation
  - webhook processing
  - send requests

## Placeholder Interfaces
- analytics.track(eventName, payload)
- rateLimiter.check(userId, action)
