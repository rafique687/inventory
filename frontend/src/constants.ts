import { Banknote, ClipboardList, Hammer, LayoutDashboard, Package, PackageCheck, RotateCcw, Sparkles, Store } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ArtistForm, OrderForm, Page, ProductForm, ProductType, WorkOrderForm, OrderStatus, WorkOrderStatus } from './types'

export const emptyProduct: ProductForm = {
  sku: '',
  name: '',
  product_type: 'silver',
  unit: 'g',
  quantity: '0',
  low_stock_threshold: '0',
  purity: '',
  stone_name: '',
  stone_shape: '',
  unit_cost: '0',
}

export const emptyOrder: OrderForm = {
  product_id: '',
  silver_product_id: '',
  gemstone_product_id: '',
  product_name: '',
  metal_type: 'silver',
  quantity: '1',
  silver_weight: '',
  gemstone_weight: '',
  due_date: '',
}

export const emptyArtist: ArtistForm = { name: '', phone: '', email: '' }
export const emptyWorkOrder: WorkOrderForm = {
  challan_number: '',
  artist_id: '',
  vendor_order_id: '',
  design_name: 'Stock',
  stone_product_id: '',
  stone_size: '',
  item_shape: '',
  stone_weight: '',
  quantity_ordered: '1',
  due_date: '',
  materials: [{ product_id: '', issued_quantity: '' }],
}

export const pages: Array<{ id: Page; label: string; icon: LucideIcon }> = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { id: 'inventory', label: 'Inventory', icon: Package },
  { id: 'silver-stock', label: 'Silver stock', icon: Sparkles },
  { id: 'worker-silver-report', label: 'Worker silver report', icon: Sparkles },
  { id: 'stone-stock', label: 'Stone stock', icon: Sparkles },
  { id: 'manufacturing', label: 'Manufacturing', icon: Hammer },
  { id: 'manufactured-items', label: 'Manufactured items', icon: PackageCheck },
  { id: 'vendors', label: 'Vendor directory', icon: Store },
  { id: 'workshop', label: 'Artist workshop', icon: ClipboardList },
  { id: 'worker-returns', label: 'Items returned by workers', icon: RotateCcw },
  { id: 'production-waste', label: 'Production & material waste', icon: Hammer },
  { id: 'silver-assignments', label: 'Standalone silver assignments', icon: Sparkles },
  { id: 'artist-work-orders', label: 'Artist work orders', icon: ClipboardList },
  { id: 'artist-labour', label: 'Labour', icon: Banknote },
]

export const productTypeLabels: Record<ProductType, string> = {
  silver: 'Silver',
  gemstone: 'Gemstones',
  finished_jewellery: 'Finished jewellery',
  component: 'Components',
}

export const statusLabels: Record<OrderStatus, string> = {
  pending: 'Awaiting start',
  in_progress: 'In production',
  completed: 'Completed',
}

export const workOrderStatusLabels: Record<WorkOrderStatus, string> = {
  pending: 'Pending',
  issued: 'Issued',
  in_progress: 'In process',
  completed: 'Completed',
}
