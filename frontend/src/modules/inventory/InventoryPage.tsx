import { ArrowDownRight, Check, Clock3, Gem, Package, Plus, Search } from 'lucide-react'
import { productTypeLabels } from '../../constants'
import type { Product, StockMovement } from '../../types'
import { formatDate, formatStock } from '../../utils'
import { EmptyState } from '../../components/shared'

export function InventoryPage({
  filter,
  movements,
  onAdd,
  onDelete,
  onEdit,
  onFilterChange,
  onReceiveStock,
  onSearch,
  onViewChange,
  products,
  search,
  view,
}: {
  filter: string
  movements: StockMovement[]
  onAdd: () => void
  onDelete: (product: Product) => void
  onEdit: (product: Product) => void
  onFilterChange: (value: string) => void
  onReceiveStock: (product: Product) => void
  onSearch: (value: string) => void
  onViewChange: (value: 'items' | 'activity') => void
  products: Product[]
  search: string
  view: 'items' | 'activity'
}) {
  return (
    <section className="module-page">
      <div className="page-heading-row">
        <div><div className="eyebrow"><span className="eyebrow-line" /> MATERIALS & FINISHED PIECES</div><h1>{'The inventory'}<span className="heading-period">.</span></h1><p>Silver, stones, and every piece your studio keeps close.</p></div>
        <div className="inventory-actions">
          <button aria-pressed={view === 'activity'} className={`btn btn-light history-button${view === 'activity' ? ' history-button-active' : ''}`} onClick={() => onViewChange(view === 'activity' ? 'items' : 'activity')} type="button">
            {view === 'activity' ? <Package size={14} /> : <Clock3 size={14} />}
            {view === 'activity' ? 'View inventory' : 'Stock activity'}
          </button>
          {view === 'items' && <button className="btn btn-primary brand-button add-button" onClick={onAdd} type="button"><Plus size={16} /> Add inventory item</button>}
        </div>
      </div>
      {view === 'activity' ? <StockActivityPage movements={movements} /> : (
      <div className="module-card">
        <div className="table-toolbar">
          <div className="table-intro"><strong>Everything in its place</strong><span>{products.length} items in this view</span></div>
          <div className="table-controls">
            <label className="search-control"><Search size={16} /><input aria-label="Search inventory" onChange={(event) => onSearch(event.target.value)} placeholder="Find an item..." value={search} /></label>
            <select aria-label="Filter by item category" className="form-select filter-control" onChange={(event) => onFilterChange(event.target.value)} value={filter}>
              <option value="all">All categories</option>
              {Object.entries(productTypeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
        </div>
        <div className="table-responsive">
          <table className="table inventory-table align-middle mb-0">
            <thead><tr><th>ITEM</th><th>CATEGORY</th><th>ON HAND</th><th>UNIT COST</th><th>STATUS</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
            <tbody>
              {products.map((product) => {
                const lowStock = Number(product.low_stock_threshold) > 0 && Number(product.quantity) <= Number(product.low_stock_threshold)
                return (
                  <tr key={product.id}>
                    <td><div className="product-cell"><span className={`product-avatar ${product.product_type === 'gemstone' ? 'gem-product-avatar' : ''}`}>{product.product_type === 'gemstone' ? <Gem size={17} /> : <Package size={17} />}</span><span><strong>{product.name}</strong><span>{product.sku}{product.stone_name ? ` · ${product.stone_name}` : product.purity ? ` · ${Number(product.purity)} purity` : ''}</span></span></div></td>
                    <td><span className={`type-pill type-${product.product_type}`}>{productTypeLabels[product.product_type]}</span></td>
                    <td><span className={`quantity-value${lowStock ? ' quantity-low' : ''}`}>{formatStock(product.quantity, product.unit)}</span><span className="quantity-threshold">Alert at {formatStock(product.low_stock_threshold, product.unit)}</span></td>
                    <td className="price-cell">{new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(product.unit_cost))}<span>per {product.unit}</span></td>
                    <td>{lowStock ? <span className="low-stock-pill"><ArrowDownRight size={12} /> Restock soon</span> : <span className="in-stock-pill"><Check size={12} /> In stock</span>}</td>
                    <td><div className="row-actions">
                      {product.product_type === 'silver' && <button aria-label={`Add stock to ${product.name}`} className="row-action-button stock-receipt-button" onClick={() => onReceiveStock(product)} type="button"><Plus size={12} /> Add stock</button>}
                      <button aria-label={`Edit ${product.name}`} className="row-action-button" onClick={() => onEdit(product)} type="button">Edit</button>
                      <button aria-label={`Delete ${product.name}`} className="delete-action-button" onClick={() => onDelete(product)} type="button">Delete</button>
                    </div></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!products.length && <EmptyState icon={<Package size={22} />} title="A fresh canvas." description={search ? 'No items match that search. Try another name or SKU.' : 'Your inventory is waiting for its first silver, stone, or finished piece.'} />}
        </div>
        <div className="table-footer"><span>STOCK QUANTITIES ARE TRACKED TO THREE DECIMAL PLACES</span><span><span className="secure-dot" /> Just for your studio</span></div>
      </div>
      )}
    </section>
  )
}

export function StockActivityPage({ movements }: { movements: StockMovement[] }) {
  const movementLabels: Record<StockMovement['movement_type'], string> = {
    received: 'Stock received',
    adjustment: 'Inventory adjustment',
    manufacturing_use: 'Materials used',
    manufacturing_output: 'Finished pieces',
    artist_issue: 'Issued to artist',
    artist_return: 'Artist return',
    artist_use: 'Artist material used',
    artist_waste: 'Artist production waste',
    vendor_issue: 'Sent to vendor',
    vendor_return: 'Returned by vendor',
  }

  return (
    <div className="module-card">
      <div className="table-toolbar">
        <div className="table-intro"><strong>Every change, accounted for</strong><span>{movements.length} recorded stock movements</span></div>
      </div>
      <div className="table-responsive">
        <table className="table inventory-table movement-table align-middle mb-0">
          <thead><tr><th>INVENTORY ITEM</th><th>MOVEMENT</th><th>CHANGE</th><th>ON HAND AFTER</th><th>RECORDED</th></tr></thead>
          <tbody>{movements.map((movement) => {
            const positive = Number(movement.quantity_change) > 0

            return (
              <tr key={movement.id}>
                <td><div className="product-cell"><span className="product-avatar"><Package size={16} /></span><span><strong>{movement.product.name}</strong><span>{movement.product.sku}</span></span></div></td>
                <td><span className={`movement-type movement-type-${movement.movement_type}`}>{movementLabels[movement.movement_type]}</span><span className="movement-description">{movement.description}</span></td>
                <td><strong className={`movement-quantity${positive ? ' movement-positive' : ' movement-negative'}`}>{positive ? '+' : ''}{formatStock(movement.quantity_change, movement.product.unit)}</strong></td>
                <td className="quantity-value">{formatStock(movement.quantity_after, movement.product.unit)}</td>
                <td className="movement-time">{movement.movement_date ? formatDate(movement.movement_date) : new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(movement.created_at))}<span>{movement.user?.name ?? 'Studio administrator'}</span></td>
              </tr>
            )
          })}</tbody>
        </table>
        {!movements.length && <EmptyState icon={<Clock3 size={22} />} title="The story starts with your first item." description="Opening stock, inventory adjustments and production will each be recorded here." />}
      </div>
      <div className="table-footer"><span>STOCK MOVEMENTS ARE KEPT WITH THEIR INVENTORY RECORDS</span><span><span className="secure-dot" /> Just for your studio</span></div>
    </div>
  )
}

