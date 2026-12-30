import { Plus, Sparkles } from 'lucide-react'
import type { Product, StockMovement } from '../../types'
import { formatDate, formatStock } from '../../utils'
import { EmptyState, SilverFlowMetric } from '../../components/shared'

export function SilverStockPage({
  onAddItem,
  onReceiveStock,
  products,
  silverIssued,
  silverOnHand,
  silverOutstanding,
  silverReturned,
  silverUsed,
  silverWaste,
  movements,
}: {
  onAddItem: () => void
  onReceiveStock: (product: Product) => void
  products: Product[]
  silverIssued: number
  silverOnHand: number
  silverOutstanding: number
  silverReturned: number
  silverUsed: number
  silverWaste: number
  movements: StockMovement[]
}) {
  return (
    <section className="module-page">
      <div className="page-heading-row">
        <div><div className="eyebrow"><span className="eyebrow-line" /> SILVER INVENTORY & RECEIPTS</div><h1>{'Silver stock'}<span className="heading-period">.</span></h1><p>Receive silver, view warehouse quantities, and follow what is with your artists.</p></div>
        <button className="btn btn-primary brand-button add-button" onClick={onAddItem} type="button"><Plus size={15} /> Add silver item</button>
      </div>

      <div className="module-card silver-flow-card">
        <div className="table-toolbar">
          <div className="table-intro"><strong>Silver stock flow</strong><span>Remaining warehouse stock after manufacturing and all worker issues and returns</span></div>
        </div>
        <div className="silver-flow-grid">
          <SilverFlowMetric label="Remaining silver stock" value={silverOnHand} />
          <SilverFlowMetric label="Issued to artists" value={silverIssued} />
          <SilverFlowMetric label="Returned to stock" value={silverReturned} />
          <SilverFlowMetric label="Silver in items received" value={silverUsed} />
          <SilverFlowMetric label="Recorded as waste" value={silverWaste} />
          <SilverFlowMetric label="Still with artists" value={silverOutstanding} />
        </div>
      </div>

      <div className="module-card artist-directory-card">
        <div className="table-toolbar">
          <div className="table-intro"><strong>Silver inventory items</strong><span>{products.length} silver items · receive new stock against an item</span></div>
        </div>
        <div className="table-responsive">
          <table className="table inventory-table silver-stock-table align-middle mb-0">
            <thead><tr><th>SILVER ITEM</th><th>PURITY</th><th>WAREHOUSE ON HAND</th><th>STATUS</th><th>LOW-STOCK ALERT</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
            <tbody>{products.map((product) => {
              const isLow = Number(product.low_stock_threshold) > 0 && Number(product.quantity) <= Number(product.low_stock_threshold)
              return (
                <tr key={product.id}>
                  <td><div className="product-cell"><span className="product-avatar"><Sparkles size={16} /></span><span><strong>{product.name}</strong><span>{product.sku}</span></span></div></td>
                  <td>{product.purity ? `${Number(product.purity)} purity` : '—'}</td>
                  <td><strong className={`quantity-value${isLow ? ' quantity-low' : ''}`}>{formatStock(product.quantity, 'g')}</strong></td>
                  <td><span className={`quantity-value${isLow ? ' quantity-low' : ''}`}>{isLow ? 'Low stock' : 'In stock'}</span></td>
                  <td>{formatStock(product.low_stock_threshold, 'g')}</td>
                  <td><button aria-label={`Add stock to ${product.name}`} className="row-action-button stock-receipt-button" onClick={() => onReceiveStock(product)} type="button"><Plus size={12} /> Add stock</button></td>
                </tr>
              )
            })}</tbody>
          </table>
          {!products.length && <EmptyState icon={<Sparkles size={22} />} title="No silver items yet." description="Add a silver item to start receiving stock and tracking artist issues." />}
        </div>
        <div className="table-footer"><span>ONLY RECEIVED AND RETURNED SILVER INCREASES WAREHOUSE STOCK</span><span><span className="secure-dot" /> Stock receipts are audited</span></div>
      </div>

      <div className="module-card artist-directory-card">
        <div className="table-toolbar"><div className="table-intro"><strong>Silver stock movement report</strong><span>Remaining across all silver items: {formatStock(silverOnHand, 'g')} after manufacturing and worker activity · latest {movements.length} entries</span></div></div>
        <div className="table-responsive">
          <table className="table inventory-table align-middle mb-0">
            <thead><tr><th>DATE</th><th>ITEM</th><th>MOVEMENT</th><th>CHANGE</th><th>STOCK AFTER</th><th>WORKER / REFERENCE</th><th>DETAIL</th></tr></thead>
            <tbody>{movements.map((movement) => (
              <tr key={movement.id}>
                <td>{formatDate(movement.movement_date ?? movement.created_at)}</td>
                <td><strong>{movement.product.name}</strong><span className="d-block text-muted">{movement.product.sku}</span></td>
                <td>{movement.movement_type.replaceAll('_', ' ')}</td>
                <td>{formatStock(movement.quantity_change, movement.product.unit)}</td>
                <td><strong>{formatStock(movement.quantity_after, movement.product.unit)}</strong></td>
                <td>{movement.artist?.name ?? movement.user?.name ?? movement.manufacturing_order?.order_number ?? '—'}</td>
                <td>{movement.description}</td>
              </tr>
            ))}</tbody>
          </table>
          {!movements.length && <EmptyState icon={<Sparkles size={22} />} title="No silver movements yet." description="Silver receipts and artist or manufacturing activity will appear here." />}
        </div>
      </div>
    </section>
  )
}

