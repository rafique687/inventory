export type Page = 'dashboard' | 'inventory' | 'silver-stock' | 'worker-silver-report' | 'stone-stock' | 'manufacturing' | 'manufactured-items' | 'workshop' | 'worker-returns' | 'production-waste' | 'silver-assignments' | 'artist-work-orders' | 'artist-labour' | 'vendors' | 'users' | 'company'
export type ProductType = 'silver' | 'gemstone' | 'finished_jewellery' | 'component'
export type ProductUnit = 'g' | 'ct' | 'pcs'
export type OrderStatus = 'pending' | 'in_progress' | 'completed'
export type WorkOrderStatus = 'pending' | 'issued' | 'in_progress' | 'completed'

export interface User {
  id: number
  name: string
  email: string
  role: 'admin' | 'user'
  is_active: boolean
}

export interface Artist {
  id: number
  name: string
  phone: string | null
  email: string | null
  is_active: boolean
  work_orders_count: number
  active_work_orders_count: number
}

export interface ArtistSilverAssignment {
  id: number
  product_id: number
  issue_date: string
  issued_quantity: string
  returned_quantity: string
  used_quantity: string
  waste_quantity: string
  artist: Pick<Artist, 'id' | 'name' | 'phone'>
  product: Pick<Product, 'id' | 'sku' | 'name' | 'product_type' | 'unit' | 'quantity'>
}

export interface ArtistMaterial {
  id: number
  product_id: number
  issued_quantity: string
  returned_quantity: string
  used_quantity: string
  waste_quantity: string
  product: Pick<Product, 'id' | 'sku' | 'name' | 'product_type' | 'unit' | 'quantity'>
}

export interface ArtistWorkOrder {
  id: number
  order_number: string
  challan_number: string | null
  design_name: string
  vendor_order_id: number | null
  vendor_order: VendorOrder | null
  stone_product_id: number | null
  stone_name: string | null
  stone_size: string | null
  item_shape: string | null
  stone_weight: string | null
  quantity_ordered: number
  quantity_completed: number
  available_quantity: number
  status: WorkOrderStatus
  due_date: string | null
  notes: string | null
  artist: Pick<Artist, 'id' | 'name' | 'phone'>
  materials: ArtistMaterial[]
}

export interface ArtistLabourEntry {
  id: number
  challan_number: string
  labour_amount: string
  payment_amount: string
  entry_date: string
  notes: string | null
}

export interface ArtistLabourReport {
  entries: ArtistLabourEntry[]
  challans: string[]
}

export interface ArtistSilverReport {
  workers: Array<{
    id: number
    name: string
    is_active: boolean
    silver_issued: number
    silver_returned: number
    silver_used: number
    silver_waste: number
    silver_remaining: number
  }>
  jobs: Array<{
    id: number
    order_number: string
    challan_number: string | null
    item_name: string
    stone_name: string | null
    item_shape: string | null
    quantity_ordered: number
    status: WorkOrderStatus
    artist_id: number
    artist_name: string
    silver_assignment_id: number | null
    reconciled_at: string | null
    silver_issued: number
    silver_returned: number
    silver_used: number
    stone_issued_weight: number
    silver_waste: number
    return_weight: number
    return_unit: ProductUnit | null
  }>
  challans: Array<{
    artist_id: number
    artist_name: string
    challan_number: string
    last_silver_balance: number
    silver_used: number
    stone_issued_weight: number
    current_silver_balance: number
    last_labour_amount: number
    recent_labour_amount: number
    total_labour: number
    payments: Array<{ amount: number; date: string | null }>
  }>
}

export interface CompanySettings {
  company_name: string
  address: string | null
  contact_phone: string | null
  contact_email: string | null
  gst_number: string | null
}

export interface Product {
  id: number
  sku: string
  name: string
  product_type: ProductType
  unit: ProductUnit
  quantity: string
  low_stock_threshold: string
  purity: string | null
  stone_name: string | null
  stone_shape: string | null
  unit_cost: string
}

export interface ManufacturingOrder {
  id: number
  product_id: number | null
  silver_product_id: number | null
  gemstone_product_id: number | null
  order_number: string
  product_name: string
  metal_type: string
  quantity: number
  silver_weight: string | null
  gemstone_weight: string | null
  status: OrderStatus
  due_date: string | null
  product: Pick<Product, 'id' | 'sku' | 'name' | 'quantity' | 'unit'> | null
  silver_product: Pick<Product, 'id' | 'sku' | 'name' | 'quantity' | 'unit'> | null
  gemstone_product: Pick<Product, 'id' | 'sku' | 'name' | 'quantity' | 'unit'> | null
  vendor_jobs: Array<{ id: number; vendor: Pick<Vendor, 'id' | 'name'> }>
}

export interface Vendor {
  id: number
  name: string
  contact_name: string | null
  phone: string | null
  email: string | null
  address: string | null
  notes: string | null
  is_active: boolean
  jobs_count: number
  open_jobs_count: number
}

export interface VendorJob {
  id: number
  order_number: string
  quantity_sent: number
  quantity_returned: number
  status: 'with_vendor' | 'returned'
  sent_at: string
  completed_at: string | null
  notes: string | null
  vendor: Pick<Vendor, 'id' | 'name' | 'contact_name' | 'phone' | 'email'>
  product: Pick<Product, 'id' | 'sku' | 'name' | 'product_type' | 'unit' | 'quantity'>
  manufacturing_order: Pick<ManufacturingOrder, 'id' | 'order_number' | 'product_name'> | null
}

export interface VendorOrder {
  id: number
  order_number: string
  sku_name: string
  quantity_ordered: number
  quantity_assigned: number
  quantity_remaining: number
  due_date: string | null
  notes: string | null
  vendor: Pick<Vendor, 'id' | 'name'>
}

export interface StockMovement {
  id: number
  movement_date: string | null
  movement_type:
    | 'received'
    | 'adjustment'
    | 'manufacturing_use'
    | 'manufacturing_output'
    | 'artist_issue'
    | 'artist_return'
    | 'artist_use'
    | 'artist_waste'
    | 'vendor_issue'
    | 'vendor_return'
  quantity_change: string
  quantity_after: string
  description: string
  created_at: string
  product: Pick<Product, 'id' | 'sku' | 'name' | 'unit'>
  artist: Pick<Artist, 'id' | 'name'> | null
  manufacturing_order: { id: number; order_number: string } | null
  vendor_job: { id: number; order_number: string; vendor_id: number } | null
  user: { id: number; name: string } | null
}

export interface Dashboard {
  inventory_items: number
  low_stock_items: number
  silver_stock_grams: number
  gemstone_stock_carats: number
  active_orders: number
  completed_orders: number
  active_artists: number
  active_artist_work_orders: number
  completed_artist_work_orders: number
  silver_held_by_artists_grams: number
  gemstones_held_by_artists_carats: number
  gemstones_issued_to_artists_carats: number
  gemstones_returned_by_artists_carats: number
  gemstones_used_by_artists_carats: number
  silver_issued_to_artists_grams: number
  silver_returned_by_artists_grams: number
  silver_used_by_artists_grams: number
  silver_wasted_by_artists_grams: number
  gemstones_wasted_by_artists_carats: number
  stock_by_type: Record<string, number>
  low_stock: Array<Pick<Product, 'id' | 'sku' | 'name' | 'quantity' | 'unit'>>
  recent_orders: ManufacturingOrder[]
}

export interface ArtistForm {
  name: string
  phone: string
  email: string
}

export interface WorkOrderForm {
  challan_number: string
  artist_id: string
  vendor_order_id: string
  design_name: string
  stone_product_id: string
  stone_size: string
  item_shape: string
  stone_weight: string
  quantity_ordered: string
  due_date: string
  materials: Array<{ product_id: string; issued_quantity: string }>
}

export interface SilverReceiptForm {
  quantity: string
  description: string
}
export interface ProductForm {
  sku: string
  name: string
  product_type: ProductType
  unit: ProductUnit
  quantity: string
  low_stock_threshold: string
  purity: string
  stone_name: string
  stone_shape: string
  unit_cost: string
}

export interface OrderForm {
  product_id: string
  silver_product_id: string
  gemstone_product_id: string
  product_name: string
  metal_type: 'silver' | 'gold' | 'mixed'
  quantity: string
  silver_weight: string
  gemstone_weight: string
  due_date: string
}

export interface Envelope<T> {
  data: T
}

export interface Paginated<T> {
  data: T[]
}
