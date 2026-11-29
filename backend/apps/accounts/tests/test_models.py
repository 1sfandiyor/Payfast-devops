"""Tests for accounts Role and User models."""

import pytest
from django.contrib.auth import get_user_model
from django.core.management import call_command

from apps.accounts.models import Role, RoleName
from apps.inventory.models import Product, Warehouse
from apps.suppliers.models import Supplier

User = get_user_model()


@pytest.mark.django_db
def test_create_user_defaults_to_employee_role() -> None:
    user = User.objects.create_user(
        username="cashier1",
        email="cashier1@example.com",
        password="StrongPassword123!",
    )
    assert user.role is not None
    assert user.role.name == RoleName.EMPLOYEE
    assert user.is_employee_role
    assert not user.is_admin_role


@pytest.mark.django_db
def test_create_superuser_assigns_admin_role() -> None:
    admin = User.objects.create_superuser(
        username="rootadmin",
        email="rootadmin@example.com",
        password="StrongPassword123!",
    )
    assert admin.is_superuser
    assert admin.is_staff
    assert admin.role.name == RoleName.ADMIN
    assert admin.is_admin_role
    assert Role.objects.filter(name=RoleName.ADMIN).exists()


@pytest.mark.django_db
def test_seed_demo_command_is_idempotent() -> None:
    User.objects.create_superuser(
        username="seedadmin",
        email="seedadmin@example.com",
        password="StrongPassword123!",
    )
    call_command("seed_demo", "--with-sample-catalog")
    call_command("seed_demo", "--with-sample-catalog")

    assert Role.objects.count() == 3
    assert Product.objects.count() == 3
    assert Warehouse.objects.count() == 2
    assert Supplier.objects.count() == 2
