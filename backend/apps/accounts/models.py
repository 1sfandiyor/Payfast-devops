"""User and Role models for role-based access control."""

from django.contrib.auth.base_user import BaseUserManager
from django.contrib.auth.models import AbstractUser
from django.db import models

from apps.common.models import TimeStampedModel


class RoleName(models.TextChoices):
    """Supported application RBAC roles."""

    ADMIN = "ADMIN", "Admin"
    MANAGER = "MANAGER", "Manager"
    EMPLOYEE = "EMPLOYEE", "Employee"


class Role(TimeStampedModel):
    """Application role assigned to users."""

    name = models.CharField(max_length=32, unique=True, choices=RoleName.choices)
    description = models.TextField(blank=True)

    class Meta:
        ordering = ["name"]

    def __str__(self) -> str:
        return self.name


class UserManager(BaseUserManager):
    """Custom manager ensuring email and role defaults."""

    use_in_migrations = True

    def _create_user(self, username: str, email: str, password: str | None, **extra_fields):
        if not username:
            raise ValueError("Username must be set.")
        if not email:
            raise ValueError("Email must be set.")

        email = self.normalize_email(email)
        role = extra_fields.pop("role", None)
        if role is None:
            default_role_name = (
                RoleName.ADMIN if extra_fields.get("is_superuser") else RoleName.EMPLOYEE
            )
            role, _ = Role.objects.get_or_create(name=default_role_name)

        user = self.model(username=username, email=email, role=role, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_user(self, username: str, email: str, password: str | None = None, **extra_fields):
        extra_fields.setdefault("is_staff", False)
        extra_fields.setdefault("is_superuser", False)
        return self._create_user(username, email, password, **extra_fields)

    def create_superuser(
        self, username: str, email: str, password: str | None = None, **extra_fields
    ):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        if extra_fields.get("is_staff") is not True:
            raise ValueError("Superuser must have is_staff=True.")
        if extra_fields.get("is_superuser") is not True:
            raise ValueError("Superuser must have is_superuser=True.")
        admin_role, _ = Role.objects.get_or_create(
            name=RoleName.ADMIN,
            defaults={"description": "Full system administrator access"},
        )
        extra_fields["role"] = admin_role
        return self._create_user(username, email, password, **extra_fields)


class User(AbstractUser, TimeStampedModel):
    """Custom user model with unique email and RBAC role."""

    email = models.EmailField(unique=True, db_index=True)
    role = models.ForeignKey(
        Role,
        on_delete=models.PROTECT,
        related_name="users",
        null=True,
        blank=True,
    )

    objects = UserManager()

    REQUIRED_FIELDS = ["email"]

    class Meta:
        ordering = ["id"]

    @property
    def role_name(self) -> str:
        """Return effective role name, treating Django superusers as ADMIN."""
        if self.is_superuser:
            return RoleName.ADMIN
        return self.role.name if self.role else RoleName.EMPLOYEE

    @property
    def is_admin_role(self) -> bool:
        return self.role_name == RoleName.ADMIN

    @property
    def is_manager_role(self) -> bool:
        return self.role_name == RoleName.MANAGER

    @property
    def is_employee_role(self) -> bool:
        return self.role_name == RoleName.EMPLOYEE

    def __str__(self) -> str:
        return f"{self.username} ({self.role_name})"
