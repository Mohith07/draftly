# Frontend Implementation

## Files modified

### `frontend/src/admin/pages/ConnectPage.tsx`
Complete rewrite preserving all legacy functionality:

- **OAuth section (new, recommended):**
  - Loads Meta JS SDK (`connect.facebook.net/en_US/sdk.js`) via script tag on mount
  - `FB.init()` with `VITE_META_APP_ID` (public app ID, safe in browser)
  - "Connect with Meta" button triggers `FB.login()` with `response_type: 'code'`
  - On success: `POST /api/v1/accounts/meta-oauth { code }` → backend does token exchange
  - Loading spinner on button during exchange
  - Success alert shows phone number + WABA ID
  - Error alert with dismiss, covers: popup cancelled, backend error, network error
  - Warning shown when `VITE_META_APP_ID` is not configured

- **Manual setup section (legacy, preserved):**
  - Wrapped in `<Accordion>` collapsed by default — keeps legacy path fully available
  - All original fields: Business ID, WABA ID, Phone Number ID, Display Number, Access Token
  - "Save connection" button unchanged

- **Status panel (left column):**
  - Shows connected account details (phone number, WABA ID, OAuth vs Manual chip) after OAuth
  - Setup checklist updates dynamically based on OAuth or manual state

- **Webhook section:** unchanged

### `frontend/src/utils/auth.ts`
Added `getToken(): string | null` — returns the JWT from localStorage for use in fetch calls.

## New env vars required
```
VITE_META_APP_ID=1415751810028345      # public, safe to expose
VITE_META_CONFIG_ID=<Embedded Signup config ID>  # from Meta developer portal
```
