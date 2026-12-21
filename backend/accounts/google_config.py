from django.conf import settings
from rest_framework import permissions, views
from rest_framework.response import Response


class GoogleClientConfigView(views.APIView):
    """Expose only Google's public OAuth client ID to the storefront."""

    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def get(self, request):
        return Response({
            "client_id": getattr(settings, "GOOGLE_OAUTH_CLIENT_ID", ""),
        })
