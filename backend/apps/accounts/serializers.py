"""Serializers for authentication, roles, and user management."""

from django.contrib.auth import get_user_model
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.tokens import RefreshToken, TokenError

from apps.accounts.models import Role, RoleName

User = get_user_model()


class RoleSerializer(serializers.ModelSerializer):
    """Serializer for RBAC roles."""

    class Meta:
        model = Role
        fields = ["id", "name", "description"]


class UserSerializer(serializers.ModelSerializer):
    """Serializer for listing, creating, and updating users."""

    role_name = serializers.ChoiceField(
        choices=RoleName.choices,
        write_only=True,
        required=False,
    )
    role_display = serializers.CharField(source="role_name", read_only=True)
    password = serializers.CharField(write_only=True, required=False, min_length=8)

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "role",
            "role_name",
            "role_display",
            "is_active",
            "password",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at", "role_display"]

    def validate(self, attrs):
        if self.instance is None and not attrs.get("password"):
            raise serializers.ValidationError({"password": "Password is required when creating a user."})
        return attrs

    def _resolve_role(self, validated_data):
        role = validated_data.pop("role", None)
        role_name = validated_data.pop("role_name", None)
        if role is not None:
            return role
        if role_name is not None:
            resolved, _ = Role.objects.get_or_create(name=role_name)
            return resolved
        return None

    def create(self, validated_data):
        password = validated_data.pop("password")
        role = self._resolve_role(validated_data)
        if role is not None:
            validated_data["role"] = role
        return User.objects.create_user(password=password, **validated_data)

    def update(self, instance, validated_data):
        password = validated_data.pop("password", None)
        role = self._resolve_role(validated_data)
        if role is not None:
            validated_data["role"] = role

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        if password:
            instance.set_password(password)
        instance.save()
        return instance


class MeSerializer(serializers.ModelSerializer):
    """Serializer for the authenticated user's own profile."""

    role_display = serializers.CharField(source="role_name", read_only=True)

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "role_display",
            "is_active",
        ]
        read_only_fields = ["id", "username", "role_display", "is_active"]


class LoginTokenSerializer(TokenObtainPairSerializer):
    """Return JWT pair along with authenticated user profile."""

    def validate(self, attrs):
        data = super().validate(attrs)
        data["user"] = MeSerializer(self.user).data
        return data


class LogoutSerializer(serializers.Serializer):
    """Validate and blacklist a refresh token on logout."""

    refresh = serializers.CharField()

    def save(self, **kwargs):
        try:
            token = RefreshToken(self.validated_data["refresh"])
            token.blacklist()
        except TokenError as exc:
            raise serializers.ValidationError({"refresh": "Invalid or expired refresh token."}) from exc
