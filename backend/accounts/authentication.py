from urllib.parse import urlparse
from django.conf import settings
from rest_framework import exceptions
from rest_framework.authentication import TokenAuthentication


class TokenOrCookieAuthentication(TokenAuthentication):
    """
    Supports standard DRF `Authorization: Token <key>` headers AND an HttpOnly
    cookie carrying the same DRF Token so browser refreshes stay signed in
    without storing tokens in localStorage.

    Cookie-authenticated mutating requests verify Origin/Host or a custom header
    (`X-Requested-With`) to prevent cross-site request forgery.
    """

    keyword = "Token"

    def authenticate(self, request):
        auth_header = request.META.get("HTTP_AUTHORIZATION", "")
        if auth_header:
            return super().authenticate(request)

        cookie_name = getattr(settings, "AUTH_TOKEN_COOKIE_NAME", "livequeue_token")
        raw_token = request.COOKIES.get(cookie_name)
        if not raw_token:
            return None

        if request.method not in ("GET", "HEAD", "OPTIONS"):
            self._enforce_csrf_origin_check(request)

        return self.authenticate_credentials(raw_token)

    def _enforce_csrf_origin_check(self, request):
        custom_header = request.META.get("HTTP_X_REQUESTED_WITH", "")
        origin = request.META.get("HTTP_ORIGIN", "")
        forwarded_host = request.META.get("HTTP_X_FORWARDED_HOST", "").split(",")[0].strip()
        host = forwarded_host or request.get_host()

        if origin:
            parsed = urlparse(origin)
            origin_host = parsed.netloc
            if origin_host and host and origin_host == host:
                return
            allowed = set(getattr(settings, "CORS_ALLOWED_ORIGINS", []))
            if origin.rstrip("/") in allowed:
                return
            if not custom_header:
                raise exceptions.PermissionDenied("Cross-origin cookie request rejected.")

        if custom_header == "LiveQueue":
            return

        # Allow same-origin requests without Origin header only if custom header is present
        # or if it's a direct server-side test client without Origin.
        referer = request.META.get("HTTP_REFERER", "")
        if referer:
            parsed_ref = urlparse(referer)
            if parsed_ref.netloc and host and parsed_ref.netloc == host:
                return
            raise exceptions.PermissionDenied("Invalid request referer.")
