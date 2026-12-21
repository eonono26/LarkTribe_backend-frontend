from django.urls import path, include
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView
from .google_config import GoogleClientConfigView
from .views import (
    RegisterView, MeView, LoginView, SocialAuthView,
    PhoneOTPRequestView, PhoneOTPVerifyView,
    AddressViewSet, PaymentMethodViewSet, BodyProfileView,
)

router = DefaultRouter()
router.register("addresses", AddressViewSet, basename="address")
router.register("payment-methods", PaymentMethodViewSet, basename="payment-method")

urlpatterns = [
    path("register/", RegisterView.as_view(), name="register"),
    path("login/", LoginView.as_view(), name="login"),
    path("token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("me/body-profile/", BodyProfileView.as_view(), name="body-profile"),
    path("me/", MeView.as_view(), name="me"),
    path("social/", SocialAuthView.as_view(), name="social-auth"),
    path("google-config/", GoogleClientConfigView.as_view(), name="google-client-config"),
    path("phone/request-otp/", PhoneOTPRequestView.as_view(), name="phone-otp-request"),
    path("phone/verify-otp/", PhoneOTPVerifyView.as_view(), name="phone-otp-verify"),
    path("", include(router.urls)),
]
