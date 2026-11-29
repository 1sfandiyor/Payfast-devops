export type RoleName = "ADMIN" | "MANAGER" | "EMPLOYEE";

export interface UserProfile {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role?: number | null;
  role_display: RoleName;
  is_active: boolean;
  created_at?: string;
}

export interface Role {
  id: number;
  name: RoleName;
  description: string;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface Category {
  id: number;
  name: string;
  description: string;
  product_count: number;
}

export interface Product {
  id: number;
  category: number;
  category_name: string;
  name: string;
  sku: string;
  barcode: string | null;
  description: string;
  cost_price: string;
  selling_price: string;
  reorder_level: number;
  is_active: boolean;
  total_stock: number;
  is_low_stock: boolean;
  created_at: string;
  updated_at: string;
}

export interface Warehouse {
  id: number;
  name: string;
  code: string;
  location: string;
  is_active: boolean;
  total_units: number;
}

export interface Stock {
  id: number;
  product: number;
  product_name: string;
  product_sku: string;
  reorder_level: number;
  warehouse: number;
  warehouse_name: string;
  warehouse_code: string;
  quantity: number;
  is_low_stock: boolean;
  updated_at: string;
}

export interface StockMovement {
  id: number;
  product: number;
  product_name: string;
  product_sku: string;
  warehouse: number;
  warehouse_name: string;
  target_warehouse: number | null;
  target_warehouse_name: string | null;
  movement_type: "IN" | "OUT" | "TRANSFER" | "ADJUSTMENT";
  quantity_change: number;
  reference_type: string;
  reference_id: number | null;
  notes: string;
  performed_by_username: string;
  created_at: string;
}

export interface Supplier {
  id: number;
  name: string;
  contact_person: string;
  email: string;
  phone: string;
  address: string;
  is_active: boolean;
  purchase_count: number;
}

export interface PurchaseItem {
  id: number;
  product: number;
  product_name: string;
  product_sku: string;
  quantity: number;
  unit_cost: string;
  line_total: string;
}

export interface Purchase {
  id: number;
  reference_number: string;
  supplier: number;
  supplier_name: string;
  warehouse: number;
  warehouse_name: string;
  status: "PENDING" | "RECEIVED" | "CANCELLED";
  total_amount: string;
  notes: string;
  purchased_by_username: string;
  received_at: string | null;
  items: PurchaseItem[];
  created_at: string;
}

export interface SaleItem {
  id: number;
  product: number;
  product_name: string;
  product_sku: string;
  quantity: number;
  unit_price: string;
  line_total: string;
}

export interface Sale {
  id: number;
  invoice_number: string;
  warehouse: number;
  warehouse_name: string;
  customer_name: string;
  status: "COMPLETED" | "CANCELLED";
  total_amount: string;
  notes: string;
  sold_by_username: string;
  sold_at: string;
  items: SaleItem[];
}

export interface DashboardSummary {
  total_sales_revenue: string;
  total_sales_count: number;
  total_purchases_amount: string;
  total_products: number;
  total_warehouses: number;
  total_suppliers: number;
  total_stock_units: number;
  inventory_valuation: string;
  low_stock_count: number;
}

export interface LowStockReportRow {
  id: number;
  name: string;
  sku: string;
  category_name: string;
  total_stock: number;
  reorder_level: number;
  deficit: number;
}

export interface TopProductRow {
  product_id: number;
  name: string;
  sku: string;
  category_name: string;
  total_quantity_sold: number;
  total_revenue: string;
}

export interface MonthlySalesRow {
  month: string;
  revenue: string;
  orders_count: number;
}

export interface WarehouseStockRow {
  warehouse_id: number;
  name: string;
  code: string;
  total_units: number;
}

export interface ReportsOverview {
  summary: DashboardSummary;
  low_stock: LowStockReportRow[];
  top_products: TopProductRow[];
  monthly_sales: MonthlySalesRow[];
  warehouses: WarehouseStockRow[];
}
