import { ArrowUpRight, CalendarDays, Hammer, Plus, Search } from 'lucide-react'
import { statusLabels } from '../../constants'
import type { ManufacturingOrder, OrderStatus } from '../../types'
import { formatDate, formatStock } from '../../utils'
import { EmptyState } from '../../components/shared'

export function ManufacturingPage({
  filter,
  onAdd,
  onFilterChange,
  onSearch,
  onSendToVendor,
  onStatusChange,
  orders,
  search,
}: {
  filter: string
  onAdd: () => void
  onFilterChange: (value: string) => void
  onSearch: (value: string) => void
  onSendToVendor: (order: ManufacturingOrder) => void
  onStatusChange: (order: ManufacturingOrder, status: OrderStatus) => void
  orders: ManufacturingOrder[]
  search: string
}) {
  return (
    <section className="module-page">
      <div className="page-heading-row">
        <div><div className="eyebrow"><span className="eyebrow-line" /> FROM BENCH TO BEAUTIFUL</div><h1>{'Made with intention'}<span className="heading-period">.</span></h1><p>Follow every piece from the first sketch to the finishing touch.</p></div>
        <button className="btn btn-primary brand-button add-button" onClick={onAdd} type="button"><Plus size={16} /> New order</button>
      </div>
      <div className="module-card">
        <div className="table-toolbar">
          <div className="table-intro"><strong>Production orders</strong><span>{orders.length} orders in this view</span></div>
          <div className="table-controls">
            <label className="search-control"><Search size={16} /><input aria-label="Search orders" onChange={(event) => onSearch(event.target.value)} placeholder="Find an order..." value={search} /></label>
            <select aria-label="Filter manufacturing orders" className="form-select filter-control" onChange={(event) => onFilterChange(event.target.value)} value={filter}>
              <option value="all">All orders</option><option value="pending">Awaiting start</option><option value="in_progress">In production</option><option value="completed">Completed</option>
            </select>
          </div>
        </div>
        <div className="table-responsive">
          <table className="table inventory-table order-table align-middle mb-0">
            <thead><tr><th>ORDER / DESIGN</th><th>FINISHED ITEM</th><th>QUANTITY</th><th>VENDOR</th><th>MATERIALS</th><th>DUE DATE</th><th>STATUS</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
            <tbody>{orders.map((order) => (
              <tr key={order.id}>
                <td><div className="order-name-cell"><span className="order-design-icon"><Hammer size={16} /></span><span><strong>{order.product_name}</strong><span>{order.order_number}</span></span></div></td>
                <td><div className="product-cell"><span><strong>{order.product?.name ?? order.product_name}</strong>{order.product?.sku && <span>{order.product.sku}</span>}</span></div></td>
                <td><strong className="quantity-value">{order.quantity} pcs</strong></td>
                <td>{[...new Set(order.vendor_jobs.map((job) => job.vendor.name))].join(', ') || '—'}</td>
                <td><span className="material-pills"><span>{order.metal_type}</span>{Number(order.silver_weight) > 0 && <span title={order.silver_product?.name ?? 'Silver source'}>{order.silver_product?.name ?? 'Silver'} · {formatStock(order.silver_weight ?? 0, 'g')}</span>}{Number(order.gemstone_weight) > 0 && <span title={order.gemstone_product?.name ?? 'Gemstone source'}>{order.gemstone_product?.name ?? 'Stones'} · {formatStock(order.gemstone_weight ?? 0, 'ct')}</span>}</span></td>
                <td className="due-date-cell"><CalendarDays size={14} /> {formatDate(order.due_date)}</td>
                <td><span className={`status-pill status-${order.status}`}><span />{statusLabels[order.status]}</span></td>
                <td>{order.status === 'completed' && order.product && Number(order.product.quantity) > 0 ? (
                  <button className="progress-button" onClick={() => onSendToVendor(order)} type="button">Send to vendor <ArrowUpRight size={13} /></button>
                ) : order.status !== 'completed' && (
                  <button className="progress-button" onClick={() => onStatusChange(order, order.status === 'pending' ? 'in_progress' : 'completed')} type="button">
                    {order.status === 'pending' ? 'Start' : 'Complete'} <ArrowUpRight size={13} />
                  </button>
                )}</td>
              </tr>
            ))}</tbody>
          </table>
          {!orders.length && <EmptyState icon={<Hammer size={22} />} title="Nothing on the bench just yet." description="Create your first manufacturing order to keep every piece in motion." />}
        </div>
        <div className="table-footer"><span>PRODUCTION ORDERS ARE KEPT WITH THEIR ORIGINAL DETAILS</span><span><span className="secure-dot" /> Just for your studio</span></div>
      </div>
    </section>
  )
}

