import { useState } from 'react'
import { PackageCheck } from 'lucide-react'
import { EmptyState } from '../../components/shared'
import type { ArtistWorkOrder } from '../../types'

export type ManufacturedStockAction = 'increase' | 'decrease' | 'sold_out' | 'in_stock'

export function ManufacturedItemsPage({
  orders,
  onAdjustStock,
  saving,
}: {
  orders: ArtistWorkOrder[]
  onAdjustStock: (orderId: number, action: ManufacturedStockAction, quantity?: number) => void
  saving: boolean
}) {
  const [adjustments, setAdjustments] = useState<Record<number, string>>({})
  const completedOrders = orders.filter((order) => order.status === 'completed')

  return (
    <section className="module-page">
      <div className="page-heading-row">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" /> FINISHED PRODUCTION</div>
          <h1>Manufactured items<span className="heading-period">.</span></h1>
          <p>Review completed items, vendor details, and current stock.</p>
        </div>
      </div>

      <div className="module-card">
        <div className="table-toolbar">
          <div className="table-intro"><strong>Completed items</strong><span>{completedOrders.length} records</span></div>
        </div>
        <div className="table-responsive">
          <table className="table inventory-table align-middle mb-0 manufactured-items-table">
            <thead><tr><th>JOB</th><th>CHALLAN NO.</th><th>ITEM NAME</th><th>STONE NAME</th><th>VENDOR</th><th>COMPLETED QTY</th><th>IN STOCK</th><th>STATUS</th><th>ADJUST QTY</th><th>ACTIONS</th></tr></thead>
            <tbody>{completedOrders.map((order) => {
              const vendorName = order.design_name || order.vendor_order?.vendor.name || '—'
              const currentQuantity = order.available_quantity
              const adjustment = adjustments[order.id] ?? ''

              return (
                <tr key={order.id}>
                  <td><strong>{order.order_number}</strong></td>
                  <td>{order.challan_number || '—'}</td>
                  <td><strong>{order.item_shape || order.design_name}</strong></td>
                  <td>{order.stone_name || '—'}</td>
                  <td>{vendorName}</td>
                  <td>{order.quantity_completed} pcs</td>
                  <td>{currentQuantity} pcs</td>
                  <td><span className={`status-pill ${currentQuantity > 0 ? 'status-completed' : 'status-pending'}`}><span />{currentQuantity > 0 ? 'In stock' : 'Sold out'}</span></td>
                  <td><input aria-label={`Quantity adjustment for ${order.design_name}`} className="form-control manufactured-quantity-input" min="1" onChange={(event) => setAdjustments((current) => ({ ...current, [order.id]: event.target.value }))} step="1" type="number" value={adjustment} /></td>
                  <td>
                    <div className="manufactured-item-actions">
                      <button className="progress-button" disabled={saving || Number(adjustment) <= 0} onClick={() => onAdjustStock(order.id, 'increase', Number(adjustment))} type="button">Increase</button>
                      <button className="progress-button" disabled={saving || Number(adjustment) <= 0} onClick={() => onAdjustStock(order.id, 'decrease', Number(adjustment))} type="button">Decrease</button>
                      {currentQuantity > 0 ? (
                        <button className="progress-button manufactured-sold-out-button" disabled={saving} onClick={() => onAdjustStock(order.id, 'sold_out')} type="button">Sold out</button>
                      ) : (
                        <button className="progress-button" disabled={saving || Number(adjustment) <= 0} onClick={() => onAdjustStock(order.id, 'in_stock', Number(adjustment))} type="button">In stock</button>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}</tbody>
          </table>
          {!completedOrders.length && <EmptyState icon={<PackageCheck size={22} />} title="No completed items yet." description="Completed production orders will appear here with their stock and vendor details." />}
        </div>
      </div>
    </section>
  )
}
