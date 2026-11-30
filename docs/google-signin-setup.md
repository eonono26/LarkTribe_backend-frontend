# Google sign-in configuration

LarkTribe uses Google Identity Services on the website and the Google Sign-In
Flutter plugin in the Android app. Both clients send Google's signed ID token
to Django, which verifies the token and issues the normal LarkTribe JWT session.
Firebase Authentication is not required for this implementation.

## 1. Create the Google OAuth clients

In Google Cloud Console, configure the OAuth consent screen and create:

- A **Web application** OAuth client. Add `https://larktribe.com` and
  `https://www.larktribe.com` as authorized JavaScript origins.
- An **Android** OAuth client using the Android package ID and SHA-1 signing
  certificate fingerprints for the debug and production signing keys.

The Android Gradle file currently declares `com.example.duka` as its
`applicationId`. Confirm or change that to the final Play Store application ID
before creating the Android OAuth client. The package ID and SHA-1 must match
the app that is actually installed. The current Android Gradle file also uses
the debug signing config for release builds; configure the real release signing
key and register its SHA-1 (and the Play App Signing SHA-1, if applicable)
before enabling production sign-in.

## 2. Configure the website and API

Use the Web application client ID (it is a public client identifier, not a
secret) in both places:

- On the production host, add `NEXT_PUBLIC_GOOGLE_CLIENT_ID=<web-client-id>`
  to the root `/opt/larktribe/.env` file. Docker Compose passes this value to
  the Next.js build.
- Add `GOOGLE_OAUTH_CLIENT_ID=<web-client-id>` to
  `/etc/larktribe/larktribe.env` for Django.

Then rebuild/recreate the services from `/opt/larktribe`:

```bash
docker compose up -d --build frontend backend
```

## 3. Configure Flutter builds

Pass the same Web application client ID as the server client ID when building
the Android app:

```bash
flutter pub get
flutter build appbundle --release \
  --dart-define=API_BASE_URL=https://api.larktribe.com/api \
  --dart-define=GOOGLE_SERVER_CLIENT_ID=<web-client-id>
```

The Android OAuth client must match the final `applicationId` and the
release-signing SHA-1 fingerprint. Also register the debug SHA-1 if you test
Google sign-in from debug builds.

## 4. Verify

- Website: visit `/login` and `/register`; the Google button should render.
- App: open Sign in or Create account and tap Continue with Google.
- API: the server rejects invalid, unverified, or wrong-audience Google ID
  tokens. The API does not accept Apple as a social-auth provider.
