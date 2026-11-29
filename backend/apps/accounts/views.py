"""Views for JWT auth, user profile, roles, and admin user management."""

from django.contrib.auth import get_user_model
from rest_framework import generics, status, viewsets
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from apps.accounts.models import Role
from apps.accounts.permissions import IsAdminRole
from apps.accounts.serializers import (
    LoginTokenSerializer,
    LogoutSerializer,
    MeSerializer,
    RoleSerializer,
    UserSerializer,
)

User = get_user_model()


class LoginView(TokenObtainPairView):
    """Authenticate with username and password to receive JWT tokens."""

    permission_classes = [AllowAny]
    serializer_class = LoginTokenSerializer


class LogoutView(APIView):
    """Blacklist the provided refresh token."""

    permission_classes = [IsAuthenticated]
    serializer_class = LogoutSerializer

    def post(self, request):
        serializer = LogoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({"detail": "Successfully logged out."}, status=status.HTTP_200_OK)


class MeView(generics.RetrieveUpdateAPIView):
    """Retrieve or update the current user's profile."""

    permission_classes = [IsAuthenticated]
    serializer_class = MeSerializer

    def get_object(self):
        return self.request.user


class RoleViewSet(viewsets.ReadOnlyModelViewSet):
    """Read-only endpoint listing available RBAC roles."""

    queryset = Role.objects.all()
    serializer_class = RoleSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = None


class UserViewSet(viewsets.ModelViewSet):
    """Admin-only user management CRUD."""

    queryset = User.objects.select_related("role").all()
    serializer_class = UserSerializer
    permission_classes = [IsAdminRole]
    search_fields = ["username", "email", "first_name", "last_name"]
    filterset_fields = ["is_active", "role__name"]
