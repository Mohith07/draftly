# Requirements: WhatsApp Embedded Signup (Meta OAuth Flow)

## Problem Statement

Currently, connecting a WhatsApp number to Draftly requires users to manually find and copy
5 separate credentials from Meta's developer dashboard (Business ID, WABA ID, Phone Number ID,
Display Number, Access Token) and paste them into a form. This is error-prone, intimidating
for non-technical users, and creates support burden. Meta's Embedded Signup provides a
one-click OAuth flow where users authenticate with their Meta Business Manager account and
Draftly receives all credentials programmatically — zero manual copy/paste.

## Acceptance Criteria

- [ ] A "Connect with Meta" button appears on the Connect WhatsApp page
- [ ] Clicking the button launches Meta's Embedded Signup popup (Facebook Login JS SDK)
- [ ] After the user authorizes, the frontend receives a short-lived OAuth `code`
- [ ] The backend exchanges the `code` for a User Access Token via Meta Graph API
- [ ] The backend queries Meta Graph API to retrieve the WABA ID and Phone Number ID
- [ ] All credentials (access_token, phone_number_id, waba_id, business_id) are stored
      securely in the `whatsapp_accounts` table
- [ ] The account `status` is set to `connected` after successful OAuth exchange
- [ ] The legacy manual form remains fully functional (backward compat)
- [ ] Error states are handled: user cancels, Meta returns error, token exchange fails
- [ ] The Connect page shows which method was used (OAuth vs manual) per account

## Scope

### In Scope
- Meta Embedded Signup JS SDK integration on the frontend
- Backend OAuth callback endpoint: `POST /api/v1/accounts/meta-oauth`
- Fetching WABA + phone details from Meta Graph API after token exchange
- Storing `access_token`, `waba_id`, `business_id` on `whatsapp_accounts`
- Per-account credential storage (replacing the current global env-var approach)
- Updated `ConnectPage.tsx` with both "Connect with Meta" and legacy manual form sections
- New env vars: `META_APP_ID`, `META_APP_SECRET`

### Out of Scope
- Token refresh / long-lived token management (Meta's permanent tokens don't expire)
- Multi-phone-number selection during OAuth (scope: first phone number on the WABA)
- Webhook re-subscription after OAuth (already handled by existing webhook router)
- Billing / subscription gating of the OAuth flow
- React Native / mobile app

## Technical Constraints
- Existing `WhatsAppAccount` model must be extended, not replaced — legacy manual accounts
  must continue to work
- Meta Embedded Signup requires the Meta JS SDK loaded in the browser (not Node)
- The OAuth `code` → token exchange **must happen server-side** (client_secret must never
  be exposed to the browser)
- Backend is FastAPI (Python); HTTP calls to Meta Graph API use `httpx`
- Frontend is React + MUI + react-admin; the SDK popup is triggered from a button click
- `access_token` must be stored encrypted at rest (or at minimum not returned in API
  responses — it is write-only from the frontend's perspective)
- Existing `WHATSAPP_ACCESS_TOKEN` / `WHATSAPP_PHONE_NUMBER_ID` env vars remain for
  accounts created via the legacy flow

## Technology Stack
- **Frontend**: React 18, TypeScript, MUI v5, react-admin, Vite
- **Backend**: FastAPI, SQLAlchemy 2.0, Alembic, Python 3.11+
- **Database**: PostgreSQL (via psycopg3)
- **HTTP client (backend)**: httpx (already used transitively; add explicitly)
- **Meta SDK**: `@meta/business-sdk` is not needed — browser-only JS SDK loaded via CDN script tag

## Dependencies
- Existing `accounts_router` and `WhatsAppAccount` model are the primary touch points
- The webhook router already handles inbound messages per `phone_number_id` — no change needed
- The send router uses `account.phone_number_id` + per-account token — will benefit from
  per-account token storage once the feature lands

## Configuration
- Stack: FastAPI + React/MUI + PostgreSQL
- API Style: REST
- Complexity: medium
