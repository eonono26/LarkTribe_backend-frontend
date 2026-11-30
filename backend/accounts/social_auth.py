"""Google ID-token verification for LarkTribe social authentication.

The backend never trusts decoded JWT payloads: every token is verified against
Google's public signing keys and the configured OAuth client ID.
"""
from django.conf import settings


class SocialAuthError(Exception):
    pass


def verify_google_token(id_token_str):
    client_id = getattr(settings, "GOOGLE_OAUTH_CLIENT_ID", "")
    if not client_id:
        raise SocialAuthError("Google sign-in is not configured on the server.")
    try:
        from google.oauth2 import id_token as google_id_token
        from google.auth.transport import requests as google_requests
        info = google_id_token.verify_oauth2_token(
            id_token_str, google_requests.Request(), audience=client_id
        )
    except ImportError as exc:
        raise SocialAuthError("Google authentication support is not installed on the server.") from exc
    except Exception as exc:
        raise SocialAuthError("Google could not verify this sign-in. Please try again.") from exc

    if not info.get("sub") or not info.get("email"):
        raise SocialAuthError("Google did not return a verified account email.")
    if info.get("email_verified") is not True:
        raise SocialAuthError("Please verify your Google email address before continuing.")
    return {
        "sub": info["sub"],
        "email": info["email"].strip().lower(),
        "first_name": info.get("given_name", ""),
        "last_name": info.get("family_name", ""),
    }


def verify_provider_token(provider, id_token_str):
    if provider != "google":
        raise SocialAuthError("Unsupported sign-in provider.")
    return verify_google_token(id_token_str)
