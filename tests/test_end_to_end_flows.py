"""End-to-end integration tests across accounts, inventory, suppliers, sales, and reports."""

import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from apps.accounts.models import Role, RoleName

User = get_user_model()


@pytest.mark.django_db
def test_full_supply_chain_to_sale_and_reports_lifecycle() -> None:
    admin_role, _ = Role.objects.get_or_create(name=RoleName.ADMIN)
    admin = User.objects.create_user(
        username="e2e_admin",
        email="e2e_admin@example.com",
        password="StrongPassword123!",
        role=admin_role,
    )

    admin_client = APIClient()
    admin_client.force_authenticate(user=admin)

    # 1. Admin creates Manager and Employee users.
    mgr_res = admin_client.post(
        "/api/v1/users/",
        {
            "username": "e2e_mgr",
            "email": "e2e_mgr@example.com",
            "password": "StrongPassword123!",
            "role_name": RoleName.MANAGER,
        },
        format="json",
    )
    assert mgr_res.status_code == 201

    emp_res = admin_client.post(
        "/api/v1/users/",
        {
            "username": "e2e_emp",
            "email": "e2e_emp@example.com",
            "password": "StrongPassword123!",
            "role_name": RoleName.EMPLOYEE,
        },
        format="json",
    )
    assert emp_res.status_code == 201

    # 2. Manager logs in via JWT and sets up catalog, warehouses, and supplier.
    mgr_client = APIClient()
    login_mgr = mgr_client.post(
        "/api/v1/auth/login/",
        {"username": "e2e_mgr", "password": "StrongPassword123!"},
        format="json",
    )
    assert login_mgr.status_code == 200
    mgr_client.credentials(HTTP_AUTHORIZATION=f"Bearer {login_mgr.data['access']}")

    cat = mgr_client.post("/api/v1/categories/", {"name": "Hardware"}, format="json").data
    wh1 = mgr_client.post(
        "/api/v1/warehouses/", {"name": "Main Hub", "code": "MAIN-1"}, format="json"
    ).data
    wh2 = mgr_client.post(
        "/api/v1/warehouses/", {"name": "Retail Outlet", "code": "RET-1"}, format="json"
    ).data
    product = mgr_client.post(
        "/api/v1/products/",
        {
            "category": cat["id"],
            "name": "NVMe SSD 1TB",
            "sku": "SSD-1TB",
            "cost_price": "55.00",
            "selling_price": "95.00",
            "reorder_level": 8,
        },
        format="json",
    ).data
    supplier = mgr_client.post(
        "/api/v1/suppliers/",
        {"name": "MemoryWorld", "email": "orders@memoryworld.test"},
        format="json",
    ).data

    # 3. Manager purchases 20 units into Main Hub and receives shipment.
    po = mgr_client.post(
        "/api/v1/purchases/",
        {
            "supplier": supplier["id"],
            "warehouse": wh1["id"],
            "receive_immediately": True,
            "items": [{"product": product["id"], "quantity": 20, "unit_cost": "50.00"}],
        },
        format="json",
    )
    assert po.status_code == 201
    assert po.data["status"] == "RECEIVED"

    # 4. Manager transfers 12 units from Main Hub to Retail Outlet.
    trf = mgr_client.post(
        "/api/v1/stocks/transfer/",
        {
            "product": product["id"],
            "source_warehouse": wh1["id"],
            "target_warehouse": wh2["id"],
            "quantity": 12,
        },
        format="json",
    )
    assert trf.status_code == 201

    # 5. Employee logs in and sells 5 units from Retail Outlet.
    emp_client = APIClient()
    login_emp = emp_client.post(
        "/api/v1/auth/login/",
        {"username": "e2e_emp", "password": "StrongPassword123!"},
        format="json",
    )
    assert login_emp.status_code == 200
    emp_client.credentials(HTTP_AUTHORIZATION=f"Bearer {login_emp.data['access']}")

    sale = emp_client.post(
        "/api/v1/sales/",
        {
            "warehouse": wh2["id"],
            "customer_name": "TechLab",
            "items": [{"product": product["id"], "quantity": 5}],
        },
        format="json",
    )
    assert sale.status_code == 201
    assert sale.data["total_amount"] == "475.00"

    # 6. Verify dashboard analytics match transactions.
    overview = mgr_client.get("/api/v1/reports/overview/").data
    assert overview["summary"]["total_sales_revenue"] == "475.00"
    assert overview["summary"]["total_purchases_amount"] == "1000.00"
    assert overview["summary"]["total_stock_units"] == 15
    assert overview["top_products"][0]["total_quantity_sold"] == 5

    # 7. Manager cancels the sale; stock returns to 20 units and revenue returns to 0.00.
    cancel = mgr_client.post(f"/api/v1/sales/{sale.data['id']}/cancel/")
    assert cancel.status_code == 200
    after_cancel = mgr_client.get("/api/v1/reports/overview/").data
    assert after_cancel["summary"]["total_sales_revenue"] == "0.00"
    assert after_cancel["summary"]["total_stock_units"] == 20
