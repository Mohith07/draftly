# Architecture: WhatsApp Embedded Signup

## Flow Overview

```
User clicks "Connect with Meta"
        |
        v
[Frontend] Launch FB.login() popup
        |
        v
User authenticates with Meta Business Manager + authorizes Draftly
        |
        v
Meta redirects back → JS SDK returns { code, ...session }
        |
        v
[Frontend] POST /api/v1/accounts/meta-oauth  { code, account_id? }
        |
        v
[Backend] Exchange code → User Access Token  (Meta /oauth/access_token)
        |
        v
[Backend] Fetch WABA subscriptions           (Meta /me/businesses → /owned_whatsapp_business_accounts)
        |
        v
[Backend] Fetch phone number                 (Meta /{waba_id}/phone_numbers)
        |
        v
[Backend] Upsert WhatsAppAccount row + return account details (no token)
        |
        v
[Frontend] Show success state / update connection chip
```

---

## Backend Architecture

### New endpoint

```
POST /api/v1/accounts/meta-oauth
Authorization: Bearer <jwt>
Content-Type: application/json

{
  "code": "<short-lived oauth code from Meta SDK>",
  "account_id": 42          // optional: update existing account; omit to create new
}

Response 200:
{
  "id": 42,
  "phone_number_id": "123456789",
  "phone_number": "+1 415 555 0119",
  "waba_id": "987654321",
  "business_id": "111222333",
  "status": "connected",
  "connection_method": "oauth",
  ...
}

Response 400: { "error": "oauth_failed", "message": "..." }
Response 502: { "error": "meta_api_error", "message": "..." }
```

### Service layer: `MetaOAuthService` (new file `backend/app/services/meta_oauth_service.py`)

Responsibilities:
1. `exchange_code_for_token(code) -> str` — POST to `https://graph.facebook.com/v19.0/oauth/access_token`
2. `get_waba_and_business(token) -> (waba_id, business_id)` — GET `/me?fields=id` then `/me/businesses` → extract first WABA
3. `get_phone_number(token, waba_id) -> (phone_number_id, display_number)` — GET `/{waba_id}/phone_numbers`
4. All calls use `httpx.AsyncClient` with a 10s timeout

Error handling:
- Meta returns non-200 → raise `MetaAPIError` (custom exception) → router catches → 502
- `code` already used or expired → Meta returns `{ error: { code: 100 } }` → 400
- Missing env vars `META_APP_ID` / `META_APP_SECRET` → 500 with clear message

### Config additions (`backend/app/core/config.py`)

```python
META_APP_ID = os.getenv("META_APP_ID", "")
META_APP_SECRET = os.getenv("META_APP_SECRET", "")
META_GRAPH_API_VERSION = os.getenv("META_GRAPH_API_VERSION", "v19.0")
```

### Schema additions (`backend/app/db/schemas.py`)

```python
class MetaOAuthRequest(BaseModel):
    code: str
    account_id: Optional[int] = None

# WhatsAppAccountOut — add waba_id, business_id, connection_method (NO access_token)
class WhatsAppAccountOut(WhatsAppAccountBase):
    id: int
    tenant_id: int
    user_id: int
    waba_id: Optional[str] = None
    business_id: Optional[str] = None
    connection_method: Optional[str] = None
    created_at: datetime
```

### Auth
- The new endpoint is authenticated via the existing `get_current_active_user` dependency
- No additional auth — the JWT identifies the tenant; tenant_id is injected server-side

### httpx dependency
- Add `httpx` to `requirements.txt` (it may already be a transitive dep; add explicitly)

---

## Frontend Architecture

### Updated `ConnectPage.tsx`

**Two-section layout:**

```
┌─────────────────────────────────────────────────────┐
│  Section A: Connect with Meta (Recommended)         │
│  ┌─────────────────────────────────────────────┐    │
│  │  [Connect with Meta] button                  │    │
│  │  Launches OAuth popup — no copy/paste needed │    │
│  └─────────────────────────────────────────────┘    │
│                                                     │
│  Section B: Manual setup (Advanced)                 │
│  [Collapsible / secondary]                          │
│  Business ID, WABA ID, Phone Number ID, Token…      │
└─────────────────────────────────────────────────────┘
```

**Meta JS SDK integration:**

```tsx
// Load FB SDK once on mount
useEffect(() => {
  window.fbAsyncInit = () => {
    FB.init({ appId: META_APP_ID, version: 'v19.0', xfbml: false, cookie: true });
  };
  const script = document.createElement('script');
  script.src = 'https://connect.facebook.net/en_US/sdk.js';
  document.body.appendChild(script);
}, []);

// Trigger Embedded Signup
const handleConnectMeta = () => {
  FB.login((response) => {
    if (response.authResponse?.code) {
      // POST to backend
      exchangeCode(response.authResponse.code);
    }
  }, {
    config_id: META_CONFIG_ID,   // from env VITE_META_CONFIG_ID
    response_type: 'code',
    override_default_response_type: true,
    extras: { setup: {} }
  });
};
```

**State:**
- `oauthStatus`: `'idle' | 'loading' | 'success' | 'error'`
- `connectedAccount`: account data returned from backend
- Error message from backend

**API call:**
```tsx
const exchangeCode = async (code: string) => {
  setOauthStatus('loading');
  const res = await fetch('/api/v1/accounts/meta-oauth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ code }),
  });
  if (res.ok) {
    setConnectedAccount(await res.json());
    setOauthStatus('success');
  } else {
    setOauthStatus('error');
  }
};
```

**New env var:** `VITE_META_APP_ID` (for `FB.init`) and `VITE_META_CONFIG_ID` (Embedded Signup config ID from Meta developer dashboard).

### Component structure (no new files needed)
- All changes live in the existing `ConnectPage.tsx`
- The `ConnectPage` component grows to handle SDK loading + OAuth state

---

## Cross-Cutting Concerns

### Error handling
| Scenario | Backend response | Frontend display |
|---|---|---|
| User closes popup | No request sent | Button returns to idle |
| Code expired / reused | 400 + `oauth_failed` | Alert: "Connection failed, please try again" |
| Meta API down | 502 + `meta_api_error` | Alert: "Meta is unavailable, try again later" |
| Missing env vars | 500 | Alert: generic error |
| Account already connected | 200 (upsert) | Success — updates existing account |

### Security
- `access_token` is never returned in any API response
- `META_APP_SECRET` lives only in backend env — never in frontend
- `VITE_META_APP_ID` is public (all Meta app IDs are public by design)
- `code` is short-lived (Meta codes expire in minutes) — not a stored secret

### Backward compatibility
- All existing accounts (manual entry) continue to work unchanged
- `access_token` column is nullable — existing rows have NULL; send service falls back to `config.WHATSAPP_ACCESS_TOKEN`
- `WhatsAppAccountOut` gains `waba_id`, `business_id`, `connection_method` — all nullable, no breaking change

### Risk
- Meta's Embedded Signup requires the app to be in "Live" mode (not Development) for production use — this is a Meta dashboard config step, not a code change
- The `config_id` for Embedded Signup must be created in Meta's developer portal — document in README
