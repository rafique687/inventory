import { Gem, Plus } from 'lucide-react'
import type { Product, StockMovement } from '../../types'
import { formatDate, formatStock } from '../../utils'
import { EmptyState, SilverFlowMetric } from '../../components/shared'

type Props = {
  onAddItem: () => void
  onReceiveStock: (product: Product) => void
  products: Product[]
  issued: number
  onHand: number
  outstanding: number
  returned: number
  used: number
  waste: number
  movements: StockMovement[]
}

export function StoneStockPage({ onAddItem, onReceiveStock, products, issued, onHand, outstanding, returned, used, waste, movements }: Props) {
  return (
    <section className="module-page">
      <div className="page-heading-row">
        <div><div className="eyebrow"><span className="eyebrow-line" /> STONE INVENTORY & RECEIPTS</div><h1>Stone stock<span className="heading-period">.</span></h1><p>Receive stones, view warehouse quantities, and follow what is with your artists.</p></div>
        <button className="btn btn-primary brand-button add-button" onClick={onAddItem} type="button"><Plus size={15} /> Add stone item</button>
      </div>

      <div className="module-card silver-flow-card">
        <div className="table-toolbar"><div className="table-intro"><strong>Stone stock flow</strong><span>Remaining warehouse stock after manufacturing and all worker issues and returns</span></div></div>
        <div className="silver-flow-grid">
          <SilverFlowMetric label="Remaining stone stock" value={onHand} />
          <SilverFlowMetric label="Issued to artists" value={issued} />
          <SilverFlowMetric label="Returned to stock" value={returned} />
          <SilverFlowMetric label="Used in items" value={used} />
          <SilverFlowMetric label="Recorded as waste" value={waste} />
          <SilverFlowMetric label="Still with artists" value={outstanding} />
        </div>
      </div>

      <div className="module-card artist-directory-card">
        <div className="table-toolbar"><div className="table-intro"><strong>Stone inventory items</strong><span>{products.length} stone items · receive new stock against an item</span></div></div>
        <div className="table-responsive">
          <table className="table inventory-table silver-stock-table align-middle mb-0">
            <thead><tr><th>STONE ITEM</th><th>SHAPE</th><th>WAREHOUSE ON HAND</th><th>STATUS</th><th>LOW-STOCK ALERT</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
            <tbody>{products.map((product) => {
              const isLow = Number(product.low_stock_threshold) > 0 && Number(product.quantity) <= Number(product.low_stock_threshold)
              return (
                <tr key={product.id}>
                  <td><div className="product-cell"><span className="product-avatar"><Gem size={16} /></span><span><strong>{product.name}</strong><span>{product.sku}</span></span></div></td>
                  <td>{product.stone_shape || '—'}</td>
                  <td><strong className={`quantity-value${isLow ? ' quantity-low' : ''}`}>{formatStock(product.quantity, product.unit)}</strong></td>
                  <td><span className={`quantity-value${isLow ? ' quantity-low' : ''}`}>{isLow ? 'Low stock' : 'In stock'}</span></td>
                  <td>{formatStock(product.low_stock_threshold, product.unit)}</td>
                  <td><button aria-label={`Add stock to ${product.name}`} className="row-action-button stock-receipt-button" onClick={() => onReceiveStock(product)} type="button"><Plus size={12} /> Add stock</button></td>
                </tr>
              )
            })}</tbody>
          </table>
          {!products.length && <EmptyState icon={<Gem size={22} />} title="No stone items yet." description="Add a stone item to start receiving stock and tracking artist issues." />}
        </div>
        <div className="table-footer"><span>RECEIPTS AND RETURNS INCREASE WAREHOUSE STOCK</span><span><span className="secure-dot" /> Stock receipts are audited</span></div>
      </div>

      <div className="module-card artist-directory-card">
        <div className="table-toolbar"><div className="table-intro"><strong>Stone stock movement report</strong><span>Remaining across all stone items: {formatStock(onHand, 'ct')} after manufacturing and worker activity · latest {movements.length} entries</span></div></div>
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
          {!movements.length && <EmptyState icon={<Gem size={22} />} title="No stone movements yet." description="Stone receipts and artist or manufacturing activity will appear here." />}
        </div>
      </div>
    </section>
  )
}
