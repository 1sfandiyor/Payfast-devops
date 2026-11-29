"""Seed default RBAC roles idempotently."""

from django.db import migrations


def seed_default_roles(apps, schema_editor):
    Role = apps.get_model("accounts", "Role")
    defaults = [
        ("ADMIN", "Full system administrator access"),
        ("MANAGER", "Inventory, warehouse, supplier, purchase, and sales manager"),
        ("EMPLOYEE", "Sales and inventory viewer role"),
    ]
    for name, description in defaults:
        Role.objects.get_or_create(name=name, defaults={"description": description})


class Migration(migrations.Migration):
    dependencies = [
        ("accounts", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(seed_default_roles, migrations.RunPython.noop),
    ]
