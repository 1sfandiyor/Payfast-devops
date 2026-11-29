"""API tests for JWT authentication, profile, and RBAC user management."""

import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from apps.accounts.models import Role, RoleName

User = get_user_model()


@pytest.mark.django_db
def test_login_me_and_logout_flow() -> None:
    client = APIClient()
    manager_role, _ = Role.objects.get_or_create(name=RoleName.MANAGER)
    User.objects.create_user(
        username="ops_mgr",
        email="ops@example.com",
        password="StrongPassword123!",
        role=manager_role,
    )

    login_res = client.post(
        "/api/v1/auth/login/",
        {"username": "ops_mgr", "password": "StrongPassword123!"},
        format="json",
    )
    assert login_res.status_code == 200
    assert "access" in login_res.data
    assert "refresh" in login_res.data
    assert login_res.data["user"]["role_display"] == RoleName.MANAGER

    client.credentials(HTTP_AUTHORIZATION=f"Bearer {login_res.data['access']}")
    me_res = client.get("/api/v1/auth/me/")
    assert me_res.status_code == 200
    assert me_res.data["username"] == "ops_mgr"

    logout_res = client.post(
        "/api/v1/auth/logout/",
        {"refresh": login_res.data["refresh"]},
        format="json",
    )
    assert logout_res.status_code == 200

    refresh_res = client.post(
        "/api/v1/auth/refresh/",
        {"refresh": login_res.data["refresh"]},
        format="json",
    )
    assert refresh_res.status_code == 401


@pytest.mark.django_db
def test_only_admin_can_manage_users() -> None:
    admin_role, _ = Role.objects.get_or_create(name=RoleName.ADMIN)
    manager_role, _ = Role.objects.get_or_create(name=RoleName.MANAGER)
    admin = User.objects.create_user(
        username="admin_u",
        email="admin_u@example.com",
        password="StrongPassword123!",
        role=admin_role,
    )
    manager = User.objects.create_user(
        username="mgr_u",
        email="mgr_u@example.com",
        password="StrongPassword123!",
        role=manager_role,
    )

    client = APIClient()
    client.force_authenticate(user=manager)
    assert client.get("/api/v1/users/").status_code == 403

    client.force_authenticate(user=admin)
    create_res = client.post(
        "/api/v1/users/",
        {
            "username": "staff1",
            "email": "staff1@example.com",
            "password": "StrongPassword123!",
            "role_name": RoleName.EMPLOYEE,
        },
        format="json",
    )
    assert create_res.status_code == 201
    assert create_res.data["role_display"] == RoleName.EMPLOYEE
