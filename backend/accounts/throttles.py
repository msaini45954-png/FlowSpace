import hashlib

from rest_framework.throttling import SimpleRateThrottle


class LoginAccountRateThrottle(SimpleRateThrottle):
    """
    Apply a login rate limit per normalized email address.

    The email is hashed before being used in the cache key
    to avoid storing raw email addresses in Redis.
    """

    scope = "login_account"

    def get_cache_key(self, request, view):
        email = request.data.get("email")

        if not isinstance(email, str) or not email.strip():
            return None

        normalized_email = email.strip().lower()

        email_hash = hashlib.sha256(
            normalized_email.encode("utf-8")
        ).hexdigest()

        return self.cache_format % {
            "scope": self.scope,
            "ident": email_hash,
        }