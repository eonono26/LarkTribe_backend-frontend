from django.urls import path
from .views import (
    TryOnConfigView, TryOnAvatarStatusView, TryOnCreateView, TryOnDetailView,
    TryOnLooksView, TryOnSaveView, TryOnShareView, SharedTryOnView,
)

urlpatterns = [
    path("config/", TryOnConfigView.as_view(), name="tryon-config"),
    path("avatar/", TryOnAvatarStatusView.as_view(), name="tryon-avatar-status"),
    path("looks/", TryOnLooksView.as_view(), name="tryon-looks"),
    path("shared/<uuid:token>/", SharedTryOnView.as_view(), name="tryon-shared"),
    path("<int:pk>/save/", TryOnSaveView.as_view(), name="tryon-save"),
    path("<int:pk>/share/", TryOnShareView.as_view(), name="tryon-share"),
    path("<int:pk>/", TryOnDetailView.as_view(), name="tryon-detail"),
    path("", TryOnCreateView.as_view(), name="tryon-create"),
]
