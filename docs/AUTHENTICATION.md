# Authentication Architecture (Google OIDC + SimpleJWT)

## Sign-In Flow

1. User clicks **Continue with Google** on `/login`.
2. Google Identity Services authenticates the user and returns a signed OIDC ID token (`credential`) to the React app.
3. The frontend sends **only** `{ "credential": "<id_token>" }` to `POST /api/auth/google/`.
4. Django (`accounts/services.py`) verifies the token using `google.oauth2.id_token.verify_oauth2_token`:
   - Cryptographic signature against Google's public JWKS
   - Audience (`aud`) strictly matches `GOOGLE_OAUTH_CLIENT_ID`
   - Issuer (`iss`) is `accounts.google.com` or `https://accounts.google.com`
   - Token is not expired (`exp`)
   - `email_verified` is `true`
5. Backend resolves or provisions `User` + `UserProfile` keyed by immutable `google_sub` (inside `transaction.atomic()`). Frontend-supplied user fields are never trusted.
6. Backend issues a short-lived SimpleJWT `access` token (15 minutes) in the JSON response and a `refresh` token (7 days) in an `httpOnly` `SameSite=Lax` cookie (`filevault_refresh`).
7. On browser reload or access token expiration, the Axios interceptor silently calls `POST /api/auth/refresh/` to rotate the refresh token, blacklist the previous refresh token, and obtain a fresh in-memory `access` token.

## Google Cloud Console Setup

1. Open Google Cloud Console → **APIs & Services** → **Credentials**.
2. Configure the **OAuth consent screen** (External or Internal) with `openid`, `email`, and `profile` scopes.
3. Create an **OAuth 2.0 Client ID** of type **Web application**.
4. Add **Authorized JavaScript origins**:
   - Local development: `http://localhost:8080`, `http://localhost:5173`
   - Production: `http://3.110.168.84` (or your HTTPS domain once attached)
5. Place the Client ID in `.env` (`GOOGLE_OAUTH_CLIENT_ID` and `VITE_GOOGLE_CLIENT_ID`). No Google Client Secret is required for the OIDC ID token flow.
