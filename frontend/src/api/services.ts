import { apiRequest, buildQueryString } from "./client";
import type {
  Category,
  DashboardSummary,
  LowStockReportRow,
  MonthlySalesRow,
  PaginatedResponse,
  Product,
  Purchase,
  ReportsOverview,
  Role,
  RoleName,
  Sale,
  Stock,
  StockMovement,
  Supplier,
  TopProductRow,
  UserProfile,
  Warehouse,
} from "../types";

export const authApi = {
  login: (username: string, password: string) =>
    apiRequest<{ access: string; refresh: string; user: UserProfile }>("/auth/login/", {
      method: "POST",
      body: JSON.stringify({ username, password }),
      skipAuth: true,
    }),
  logout: (refresh: string) =>
    apiRequest<{ detail: string }>("/auth/logout/", {
      method: "POST",
      body: JSON.stringify({ refresh }),
    }),
  me: () => apiRequest<UserProfile>("/auth/me/"),
};

export const usersApi = {
  list: (params: Record<string, string | number | boolean | undefined> = {}) =>
    apiRequest<PaginatedResponse<UserProfile>>(`/users/${buildQueryString(params)}`),
  roles: () => apiRequest<Role[]>("/roles/"),
  create: (payload: {
    username: string;
    email: string;
    password: string;
    first_name?: string;
    last_name?: string;
    role_name: RoleName;
    is_active?: boolean;
  }) => apiRequest<UserProfile>("/users/", { method: "POST", body: JSON.stringify(payload) }),
  update: (
    id: number,
    payload: Partial<{
      email: string;
      first_name: string;
      last_name: string;
      role_name: RoleName;
      is_active: boolean;
      password: string;
    }>,
  ) => apiRequest<UserProfile>(`/users/${id}/`, { method: "PATCH", body: JSON.stringify(payload) }),
};

export const inventoryApi = {
  listCategories: (params: Record<string, string | number | boolean | undefined> = {}) =>
    apiRequest<PaginatedResponse<Category>>(`/categories/${buildQueryString(params)}`),
  createCategory: (payload: { name: string; description?: string }) =>
    apiRequest<Category>("/categories/", { method: "POST", body: JSON.stringify(payload) }),
  deleteCategory: (id: number) => apiRequest<void>(`/categories/${id}/`, { method: "DELETE" }),

  listProducts: (params: Record<string, string | number | boolean | undefined> = {}) =>
    apiRequest<PaginatedResponse<Product>>(`/products/${buildQueryString(params)}`),
  createProduct: (payload: {
    category: number;
    name: string;
    sku: string;
    barcode?: string | null;
    description?: string;
    cost_price: string;
    selling_price: string;
    reorder_level: number;
    is_active?: boolean;
  }) => apiRequest<Product>("/products/", { method: "POST", body: JSON.stringify(payload) }),
  updateProduct: (id: number, payload: Partial<Product>) =>
    apiRequest<Product>(`/products/${id}/`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteProduct: (id: number) => apiRequest<void>(`/products/${id}/`, { method: "DELETE" }),

  listWarehouses: (params: Record<string, string | number | boolean | undefined> = {}) =>
    apiRequest<PaginatedResponse<Warehouse>>(`/warehouses/${buildQueryString(params)}`),
  createWarehouse: (payload: { name: string; code: string; location?: string; is_active?: boolean }) =>
    apiRequest<Warehouse>("/warehouses/", { method: "POST", body: JSON.stringify(payload) }),
  updateWarehouse: (id: number, payload: Partial<Warehouse>) =>
    apiRequest<Warehouse>(`/warehouses/${id}/`, { method: "PATCH", body: JSON.stringify(payload) }),

  listStocks: (params: Record<string, string | number | boolean | undefined> = {}) =>
    apiRequest<PaginatedResponse<Stock>>(`/stocks/${buildQueryString(params)}`),
  adjustStock: (payload: {
    product: number;
    warehouse: number;
    quantity_delta: number;
    notes?: string;
  }) => apiRequest<StockMovement>("/stocks/adjust/", { method: "POST", body: JSON.stringify(payload) }),
  transferStock: (payload: {
    product: number;
    source_warehouse: number;
    target_warehouse: number;
    quantity: number;
    notes?: string;
  }) =>
    apiRequest<StockMovement>("/stocks/transfer/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listMovements: (params: Record<string, string | number | undefined> = {}) =>
    apiRequest<PaginatedResponse<StockMovement>>(`/stock-movements/${buildQueryString(params)}`),
};

export const suppliersApi = {
  listSuppliers: (params: Record<string, string | number | boolean | undefined> = {}) =>
    apiRequest<PaginatedResponse<Supplier>>(`/suppliers/${buildQueryString(params)}`),
  createSupplier: (payload: {
    name: string;
    contact_person?: string;
    email?: string;
    phone?: string;
    address?: string;
    is_active?: boolean;
  }) => apiRequest<Supplier>("/suppliers/", { method: "POST", body: JSON.stringify(payload) }),
  updateSupplier: (id: number, payload: Partial<Supplier>) =>
    apiRequest<Supplier>(`/suppliers/${id}/`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteSupplier: (id: number) => apiRequest<void>(`/suppliers/${id}/`, { method: "DELETE" }),

  listPurchases: (params: Record<string, string | number | boolean | undefined> = {}) =>
    apiRequest<PaginatedResponse<Purchase>>(`/purchases/${buildQueryString(params)}`),
  createPurchase: (payload: {
    supplier: number;
    warehouse: number;
    reference_number?: string;
    notes?: string;
    receive_immediately?: boolean;
    items: Array<{ product: number; quantity: number; unit_cost?: string }>;
  }) => apiRequest<Purchase>("/purchases/", { method: "POST", body: JSON.stringify(payload) }),
  receivePurchase: (id: number) =>
    apiRequest<Purchase>(`/purchases/${id}/receive/`, { method: "POST" }),
  cancelPurchase: (id: number) =>
    apiRequest<Purchase>(`/purchases/${id}/cancel/`, { method: "POST" }),
};

export const salesApi = {
  listSales: (params: Record<string, string | number | boolean | undefined> = {}) =>
    apiRequest<PaginatedResponse<Sale>>(`/sales/${buildQueryString(params)}`),
  createSale: (payload: {
    warehouse: number;
    customer_name?: string;
    notes?: string;
    items: Array<{ product: number; quantity: number; unit_price?: string }>;
  }) => apiRequest<Sale>("/sales/", { method: "POST", body: JSON.stringify(payload) }),
  cancelSale: (id: number) => apiRequest<Sale>(`/sales/${id}/cancel/`, { method: "POST" }),
};

export const reportsApi = {
  overview: () => apiRequest<ReportsOverview>("/reports/overview/"),
  dashboard: () => apiRequest<DashboardSummary>("/reports/dashboard/"),
  lowStock: () => apiRequest<{ results: LowStockReportRow[] }>("/reports/low-stock/"),
  topProducts: () => apiRequest<{ results: TopProductRow[] }>("/reports/top-products/"),
  monthlySales: () => apiRequest<{ results: MonthlySalesRow[] }>("/reports/monthly-sales/"),
};
