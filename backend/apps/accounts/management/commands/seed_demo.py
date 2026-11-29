"""Idempotent management command to seed default roles and optional sample catalog."""

import os
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction

from apps.accounts.models import Role, RoleName
from apps.inventory.models import Category, MovementType, Product, Stock, Warehouse
from apps.inventory.services import adjust_stock
from apps.suppliers.models import Supplier

User = get_user_model()


class Command(BaseCommand):
    help = "Seed required RBAC roles and optionally bootstrap sample inventory catalog."

    def add_arguments(self, parser) -> None:
        parser.add_argument(
            "--with-sample-catalog",
            action="store_true",
            help="Also create sample categories, warehouses, products, suppliers, and stock.",
        )

    @transaction.atomic
    def handle(self, *args, **options) -> None:
        role_descriptions = {
            RoleName.ADMIN: "Full system administration, user management, and reporting access.",
            RoleName.MANAGER: "Manage inventory, warehouses, suppliers, purchases, and sales.",
            RoleName.EMPLOYEE: "View inventory and create sales transactions.",
        }
        for role_name, desc in role_descriptions.items():
            Role.objects.get_or_create(name=role_name, defaults={"description": desc})

        self.stdout.write(self.style.SUCCESS("Ensured default roles: ADMIN, MANAGER, EMPLOYEE."))

        admin_username = os.getenv("DJANGO_SUPERUSER_USERNAME", "").strip()
        admin_email = os.getenv("DJANGO_SUPERUSER_EMAIL", "").strip()
        admin_password = os.getenv("DJANGO_SUPERUSER_PASSWORD", "").strip()
        if (
            admin_username
            and admin_email
            and admin_password
            and not admin_password.startswith("replace-with")
            and not User.objects.filter(username=admin_username).exists()
        ):
            User.objects.create_superuser(
                username=admin_username,
                email=admin_email,
                password=admin_password,
            )
            self.stdout.write(self.style.SUCCESS(f"Created initial admin user '{admin_username}'."))

        if not options["with_sample_catalog"]:
            return

        actor = User.objects.filter(is_active=True).order_by("id").first()
        if actor is None:
            self.stdout.write(
                self.style.WARNING(
                    "Skipped sample stock movements because no user exists yet to attribute audit logs."
                )
            )
            return

        electronics, _ = Category.objects.get_or_create(
            name="Electronics",
            defaults={"description": "Computers, accessories, and peripherals"},
        )
        office, _ = Category.objects.get_or_create(
            name="Office Supplies",
            defaults={"description": "Desks, chairs, and daily office consumables"},
        )

        main_wh, _ = Warehouse.objects.get_or_create(
            code="WH-MAIN",
            defaults={"name": "Central Warehouse", "location": "Tashkent Hub A"},
        )
        branch_wh, _ = Warehouse.objects.get_or_create(
            code="WH-EAST",
            defaults={"name": "East Distribution Center", "location": "Tashkent Hub B"},
        )

        Supplier.objects.get_or_create(
            name="TechSupply Global",
            defaults={
                "contact_person": "Aziz Karimov",
                "email": "orders@techsupply.example",
                "phone": "+998901234567",
                "address": "12 Amir Temur Ave, Tashkent",
            },
        )
        Supplier.objects.get_or_create(
            name="ErgoWork Distributors",
            defaults={
                "contact_person": "Dilnoza Rakhimova",
                "email": "sales@ergowork.example",
                "phone": "+998907654321",
                "address": "45 Navoi St, Tashkent",
            },
        )

        sample_products = [
            {
                "sku": "ELEC-LAP-001",
                "barcode": "890100000001",
                "name": "ProBook 14 Laptop",
                "category": electronics,
                "cost_price": Decimal("650.00"),
                "selling_price": Decimal("899.00"),
                "reorder_level": 10,
                "initial_qty": 25,
            },
            {
                "sku": "ELEC-MON-002",
                "barcode": "890100000002",
                "name": "UltraView 27 4K Monitor",
                "category": electronics,
                "cost_price": Decimal("240.00"),
                "selling_price": Decimal("349.00"),
                "reorder_level": 8,
                "initial_qty": 6,
            },
            {
                "sku": "OFF-CHR-003",
                "barcode": "890100000003",
                "name": "ErgoMesh Office Chair",
                "category": office,
                "cost_price": Decimal("110.00"),
                "selling_price": Decimal("179.00"),
                "reorder_level": 5,
                "initial_qty": 15,
            },
        ]

        for spec in sample_products:
            initial_qty = spec.pop("initial_qty")
            product, created = Product.objects.get_or_create(
                sku=spec["sku"],
                defaults=spec,
            )
            if created and not Stock.objects.filter(product=product, warehouse=main_wh).exists():
                adjust_stock(
                    product=product,
                    warehouse=main_wh,
                    quantity_delta=initial_qty,
                    movement_type=MovementType.IN,
                    user=actor,
                    reference_type="SEED",
                    notes="Initial sample catalog stock",
                )
                Stock.objects.get_or_create(product=product, warehouse=branch_wh, defaults={"quantity": 0})

        self.stdout.write(self.style.SUCCESS("Sample catalog seeded successfully."))
