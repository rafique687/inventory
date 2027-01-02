import { ArrowUpRight, CalendarDays, CircleCheck, ClipboardList, FileSpreadsheet, Gem, Hammer, Pencil, Plus, RotateCcw, Sparkles, UserRound, Users } from 'lucide-react'
import { workOrderStatusLabels } from '../../constants'
import type { Artist, ArtistMaterial, ArtistSilverAssignment, ArtistWorkOrder, Dashboard, Product, StockMovement, WorkOrderStatus } from '../../types'
import { finishedSilverWeight, formatDate, formatStock, materialOutstanding } from '../../utils'
import { EmptyState, SilverFlowMetric, StatCard } from '../../components/shared'

type WorkerMaterialSummary = {
  artist: Artist
  completedPieces: number
  silverIssued: number
  gemstoneIssued: number
  silverWaste: number
  gemstoneWaste: number
}

type WorkshopSection = 'overview' | 'returns' | 'production-waste' | 'silver-assignments' | 'work-orders'

function escapeCsvValue(value: string | number): string {
  const text = String(value)
  const safeText = typeof value === 'string' && /^[\t\r ]*[=+\-@]/.test(value) ? `'${text}` : text
  return `"${safeText.replaceAll('"', '""')}"`
}

function exportWorkerMaterialSummary(rows: WorkerMaterialSummary[]): void {
  const totals = rows.reduce(
    (result, row) => ({
      completedPieces: result.completedPieces + row.completedPieces,
      silverIssued: result.silverIssued + row.silverIssued,
      gemstoneIssued: result.gemstoneIssued + row.gemstoneIssued,
      silverWaste: result.silverWaste + row.silverWaste,
      gemstoneWaste: result.gemstoneWaste + row.gemstoneWaste,
    }),
    { completedPieces: 0, silverIssued: 0, gemstoneIssued: 0, silverWaste: 0, gemstoneWaste: 0 },
  )
  const csvRows = [
    ['Worker', 'Items created (pcs)', 'Silver issued (g)', 'Gemstones issued (ct)', 'Silver wasted (g)', 'Gemstones wasted (ct)'],
    ...rows.map((row) => [
      row.artist.name,
      row.completedPieces,
      row.silverIssued.toFixed(3),
      row.gemstoneIssued.toFixed(3),
      row.silverWaste.toFixed(3),
      row.gemstoneWaste.toFixed(3),
    ]),
    ['Total', totals.completedPieces, totals.silverIssued.toFixed(3), totals.gemstoneIssued.toFixed(3), totals.silverWaste.toFixed(3), totals.gemstoneWaste.toFixed(3)],
  ]
  const csv = `\uFEFF${csvRows.map((row) => row.map(escapeCsvValue).join(',')).join('\r\n')}`
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `sobiz-worker-material-summary-${new Date().toISOString().slice(0, 10)}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

export function WorkshopPage({
  artists,
  dashboard,
  onAddArtist,
  onAssignSilver,
  onCreateJob,
  onIssueOrder,
  onEditReconcile,
  onReconcile,
  onReconcileSilverAssignment,
  onStatusChange,
  orders,
  products,
  returnMovements,
  section = 'overview',
  silverAssignments,
}: {
  artists: Artist[]
  dashboard: Dashboard | null
  onAddArtist: () => void
  onAssignSilver: () => void
  onCreateJob: () => void
  onIssueOrder: (order: ArtistWorkOrder) => void
  onEditReconcile: (order: ArtistWorkOrder, material: ArtistMaterial) => void
  onReconcile: (order: ArtistWorkOrder, material: ArtistMaterial | null) => void
  onReconcileSilverAssignment: (assignment: ArtistSilverAssignment) => void
  onStatusChange: (order: ArtistWorkOrder, status: WorkOrderStatus) => void
  orders: ArtistWorkOrder[]
  products: Product[]
  returnMovements: StockMovement[]
  section?: WorkshopSection
  silverAssignments: ArtistSilverAssignment[]
}) {
  const sectionDetails: Record<WorkshopSection, { title: string; description: string }> = {
    overview: { title: 'The artist workshop', description: 'Issue silver and gemstones, follow each job, and account for every return and remnant.' },
    returns: { title: 'Items returned by workers', description: 'Review material returned by workers and added back to inventory.' },
    'production-waste': { title: 'Production & material waste', description: 'Review completed production and reconciled material waste by worker.' },
    'silver-assignments': { title: 'Standalone silver assignments', description: 'Track silver issued directly to workers outside a design job.' },
    'work-orders': { title: 'Artist work orders', description: 'Create jobs, issue materials, reconcile balances, and track completion.' },
  }
  const isOverview = section === 'overview'
  const activeOrders = orders.filter((order) => order.status !== 'completed')
  const workerReturns = returnMovements
  const workerProductionSummary = artists
    .filter((artist) => artist.work_orders_count > 0 || silverAssignments.some((assignment) => assignment.artist.id === artist.id))
    .map((artist) => {
      const artistOrders = orders.filter((order) => order.artist.id === artist.id)
      const artistAssignments = silverAssignments.filter((assignment) => assignment.artist.id === artist.id)

      return {
        artist,
        completedPieces: artistOrders.reduce((total, order) => total + order.quantity_completed, 0),
        silverIssued: artistOrders.reduce((total, order) => total + order.materials.reduce(
          (materialTotal, material) => materialTotal + (material.product.product_type === 'silver' ? Number(material.issued_quantity) : 0),
          0,
        ), 0) + artistAssignments.reduce((total, assignment) => total + Number(assignment.issued_quantity), 0),
        gemstoneIssued: artistOrders.reduce((total, order) => total + order.materials.reduce(
          (materialTotal, material) => materialTotal + (material.product.product_type === 'gemstone' ? Number(material.issued_quantity) : 0),
          0,
        ), 0),
        silverWaste: artistOrders.reduce((total, order) => total + order.materials.reduce(
          (materialTotal, material) => materialTotal + (material.product.product_type === 'silver' ? Number(material.waste_quantity) : 0),
          0,
        ), 0) + artistAssignments.reduce((total, assignment) => total + Number(assignment.waste_quantity), 0),
        gemstoneWaste: artistOrders.reduce((total, order) => total + order.materials.reduce(
          (materialTotal, material) => materialTotal + (material.product.product_type === 'gemstone' ? Number(material.waste_quantity) : 0),
          0,
        ), 0),
      }
    })
  const productionTotals = workerProductionSummary.reduce(
    (totals, summary) => ({
      completedPieces: totals.completedPieces + summary.completedPieces,
      silverIssued: totals.silverIssued + summary.silverIssued,
      gemstoneIssued: totals.gemstoneIssued + summary.gemstoneIssued,
      silverWaste: totals.silverWaste + summary.silverWaste,
      gemstoneWaste: totals.gemstoneWaste + summary.gemstoneWaste,
    }),
    { completedPieces: 0, silverIssued: 0, gemstoneIssued: 0, silverWaste: 0, gemstoneWaste: 0 },
  )

  return (
    <section className="module-page">
      <div className="page-heading-row">
        <div><div className="eyebrow"><span className="eyebrow-line" /> ARTISTS, MATERIALS & MAKING</div><h1>{sectionDetails[section].title}<span className="heading-period">.</span></h1><p>{sectionDetails[section].description}</p></div>
        <div className="inventory-actions">
          {(isOverview || section === 'work-orders') && <button className="btn btn-light history-button" onClick={onAddArtist} type="button"><UserRound size={14} /> Add artist</button>}
          {(isOverview || section === 'silver-assignments') && <button className="btn btn-light history-button" disabled={!artists.some((artist) => artist.is_active) || !products.some((product) => product.product_type === 'silver')} onClick={onAssignSilver} type="button"><Sparkles size={14} /> Assign silver</button>}
          {(isOverview || section === 'work-orders') && <button className="btn btn-primary brand-button add-button" disabled={!artists.some((artist) => artist.is_active)} onClick={onCreateJob} type="button"><Plus size={15} /> New artist job</button>}
        </div>
      </div>

      {isOverview && <section aria-label="Artist workshop summary" className="stat-grid workshop-stat-grid">
        <StatCard accent="lavender" icon={<UserRound size={19} />} label="Active artists" value={String(dashboard?.active_artists ?? 0)} note="Ready to receive work" />
        <StatCard accent="mint" icon={<ClipboardList size={19} />} label="Active jobs" value={String(dashboard?.active_artist_work_orders ?? 0)} note="Issued or in progress" />
        <StatCard accent="sand" icon={<Sparkles size={19} />} label="Silver with artists" value={`${Number(dashboard?.silver_held_by_artists_grams ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 3 })} g`} note={`${Number(dashboard?.silver_returned_by_artists_grams ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 3 })} g returned to date`} />
        <StatCard accent="rose" icon={<Gem size={19} />} label="Gemstones with artists" value={`${Number(dashboard?.gemstones_held_by_artists_carats ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 3 })} ct`} note={`${Number(dashboard?.gemstones_wasted_by_artists_carats ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 3 })} ct recorded as waste`} />
      </section>}

      {isOverview && <div className="module-card silver-flow-card">
        <div className="table-toolbar">
          <div className="table-intro"><strong>Silver stock flow</strong><span>Warehouse balance and cumulative artist movement, in grams</span></div>
        </div>
        <div className="silver-flow-grid">
          <SilverFlowMetric label="Warehouse on hand" value={dashboard?.silver_stock_grams ?? 0} />
          <SilverFlowMetric label="Issued to artists" value={dashboard?.silver_issued_to_artists_grams ?? 0} />
          <SilverFlowMetric label="Returned to stock" value={dashboard?.silver_returned_by_artists_grams ?? 0} />
          <SilverFlowMetric label="Silver in items received" value={dashboard?.silver_used_by_artists_grams ?? 0} />
          <SilverFlowMetric label="Recorded as waste" value={dashboard?.silver_wasted_by_artists_grams ?? 0} />
          <SilverFlowMetric label="Still with artists" value={dashboard?.silver_held_by_artists_grams ?? 0} />
        </div>
        <div className="silver-flow-note">Receipts increase warehouse stock; issuing reduces it; only reconciled returns are added back. Used silver and waste remain separately accounted for.</div>
      </div>}

      {section === 'returns' && <div className="module-card artist-directory-card">
        <div className="table-toolbar">
          <div className="table-intro"><strong>Items returned by workers</strong><span>{workerReturns.length} recorded returns</span></div>
        </div>
        <div className="table-responsive">
          <table className="table inventory-table align-middle mb-0">
            <thead><tr><th>WORKER</th><th>ITEM</th><th>RETURNED TO STOCK</th><th>RETURN DATE</th></tr></thead>
            <tbody>{workerReturns.map((movement) => (
              <tr key={movement.id}>
                <td>{movement.artist?.name ?? 'Worker'}</td>
                <td><div className="product-cell"><span className="product-avatar"><Sparkles size={16} /></span><span><strong>{movement.product.name}</strong><span>{movement.product.sku}</span></span></div></td>
                <td><span className="quantity-value">{formatStock(movement.quantity_change, movement.product.unit)}</span></td>
                <td>{formatDate(movement.movement_date ?? movement.created_at.slice(0, 10))}</td>
              </tr>
            ))}</tbody>
          </table>
          {!workerReturns.length && <EmptyState icon={<RotateCcw size={22} />} title="No worker returns yet." description="Recorded silver and gemstone returns will appear here and be added back to inventory." />}
        </div>
      </div>}

      {section === 'production-waste' && <div className="module-card artist-directory-card">
        <div className="table-toolbar">
          <div className="table-intro"><strong>Production & material waste</strong><span>Completed pieces and recorded waste, grouped by worker</span></div>
          <button className="btn btn-light history-button" disabled={!workerProductionSummary.length} onClick={() => exportWorkerMaterialSummary(workerProductionSummary)} type="button"><FileSpreadsheet size={14} /> Export for Excel</button>
        </div>
        <div className="table-responsive">
          <table className="table inventory-table align-middle mb-0">
            <thead><tr><th>WORKER</th><th>ITEMS CREATED</th><th>SILVER ISSUED</th><th>GEMSTONES ISSUED</th><th>SILVER WASTED</th><th>GEMSTONES WASTED</th></tr></thead>
            <tbody>{workerProductionSummary.map((summary) => (
              <tr key={summary.artist.id}>
                <td><strong>{summary.artist.name}</strong></td>
                <td>{summary.completedPieces} pcs</td>
                <td>{formatStock(summary.silverIssued, 'g')}</td>
                <td>{formatStock(summary.gemstoneIssued, 'ct')}</td>
                <td>{formatStock(summary.silverWaste, 'g')}</td>
                <td>{formatStock(summary.gemstoneWaste, 'ct')}</td>
              </tr>
            ))}</tbody>
            {workerProductionSummary.length > 0 && (
              <tfoot>
                <tr>
                  <th>Total</th>
                  <th>{productionTotals.completedPieces} pcs</th>
                  <th>{formatStock(productionTotals.silverIssued, 'g')}</th>
                  <th>{formatStock(productionTotals.gemstoneIssued, 'ct')}</th>
                  <th>{formatStock(productionTotals.silverWaste, 'g')}</th>
                  <th>{formatStock(productionTotals.gemstoneWaste, 'ct')}</th>
                </tr>
              </tfoot>
            )}
          </table>
          {!workerProductionSummary.length && <EmptyState icon={<Hammer size={22} />} title="No completed production or recorded waste yet." description="Worker production totals and reconciled material waste will appear here." />}
        </div>
      </div>}

      {section === 'silver-assignments' && <div className="module-card workshop-orders-card">
        <div className="table-toolbar">
          <div className="table-intro"><strong>Standalone silver assignments</strong><span>Silver issued directly to workers, outside a design job</span></div>
        </div>
        <div className="work-order-list">
          {silverAssignments.map((assignment) => {
            const outstanding = materialOutstanding(assignment)
            return (
              <article className="artist-order-card" key={assignment.id}>
                <div className="artist-order-heading">
                  <span className="order-design-icon"><Sparkles size={16} /></span>
                  <div className="artist-order-title"><strong>{assignment.artist.name}</strong><span>{assignment.product.name} · Issued {formatDate(assignment.issue_date)}</span></div>
                  <span className="artist-order-quantity">{formatStock(assignment.issued_quantity, 'g')} issued</span>
                  <span className="artist-order-quantity">{formatStock(outstanding, 'g')} outstanding</span>
                  {outstanding > 0 && <button className="progress-button" onClick={() => onReconcileSilverAssignment(assignment)} type="button"><RotateCcw size={12} /> Reconcile</button>}
                </div>
                <div className="artist-order-footer"><span>Returned {formatStock(assignment.returned_quantity, 'g')} · Used {formatStock(assignment.used_quantity, 'g')} · Waste {formatStock(assignment.waste_quantity, 'g')}</span></div>
              </article>
            )
          })}
          {!silverAssignments.length && <EmptyState icon={<Sparkles size={22} />} title="No standalone silver assignments." description="Use Assign silver to issue stock directly to a worker without creating a design job." />}
        </div>
      </div>}

      {section === 'work-orders' && <div className="module-card workshop-orders-card">
        <div className="table-toolbar">
          <div className="table-intro"><strong>Artist work orders</strong><span>{activeOrders.length} open · {orders.length - activeOrders.length} completed</span></div>
        </div>
        <div className="work-order-list">
          {orders.map((order) => {
            const fullyReconciled = order.materials.every((material) => materialOutstanding(material) === 0)
            const silverMaterials = order.materials.filter((material) => material.product.product_type === 'silver')
            return (
              <article className="artist-order-card" key={order.id}>
                <div className="artist-order-heading">
                  <span className="order-design-icon"><Hammer size={16} /></span>
                  <div className="artist-order-title"><strong>{order.design_name}{order.challan_number && <> | Challan no: {order.challan_number}</>}</strong><span>{order.order_number}</span>{order.vendor_order && <span>Vendor order: {order.vendor_order.order_number} · {order.vendor_order.vendor.name}</span>}<span className="artist-order-worker">Worker: {order.artist.name}</span></div>
                  <span className={`status-pill status-${order.status}`}><span />{workOrderStatusLabels[order.status]}</span>
                  <span className="artist-order-quantity">{order.quantity_completed}/{order.quantity_ordered} pcs</span>
                  {order.due_date && <span className="due-date-cell"><CalendarDays size={13} />{formatDate(order.due_date)}</span>}
                  {order.status !== 'completed' && (
                    <button
                      className="progress-button"
                      onClick={() => {
                        const material = order.materials.find((item) => materialOutstanding(item) > 0) ?? order.materials[0]
                        onReconcile(order, material ?? null)
                      }}
                      type="button"
                    ><RotateCcw size={12} /> Reconcile</button>
                  )}
                </div>
                {(order.stone_name || order.stone_size || order.item_shape || order.stone_weight) && (
                  <div className="artist-order-stone-details">
                    {order.stone_name && <span>Stone <strong>{order.stone_name}</strong></span>}
                    {order.stone_size && <span>Size <strong>{order.stone_size}</strong></span>}
                    {order.item_shape && <span>Shape <strong>{order.item_shape}</strong></span>}
                    {order.stone_weight !== null && order.stone_weight !== undefined && <span>Weight <strong>{formatStock(order.stone_weight, 'ct')}</strong></span>}
                  </div>
                )}
                {order.status === 'pending' && order.materials.length > 0 && silverMaterials.length === 0 && (
                  <div className="pending-stock-note">No silver item is assigned yet. Select the silver stock item when issuing materials.</div>
                )}
                {order.materials.length > 0 ? <div className="artist-material-list">
                  {order.materials.map((material) => (
                    <div className="artist-material-row" key={material.id}>
                      <div className="artist-material-name"><strong>{material.product.product_type === 'silver' ? `Silver · ${material.product.sku} · ${material.product.name}` : `${material.product.sku} · ${material.product.name}`}</strong><span>{material.product.product_type === 'silver' ? `Remaining silver: ${formatStock(materialOutstanding(material), material.product.unit)}` : `${formatStock(material.issued_quantity, material.product.unit)} issued · ${formatStock(materialOutstanding(material), material.product.unit)} outstanding`}</span></div>
                      <div className="artist-material-totals">
                        <span>Returned <strong>{formatStock(material.returned_quantity, material.product.unit)}</strong></span>
                        <span>{material.product.product_type === 'silver' ? 'Silver in items' : 'Used'} <strong>{formatStock(material.used_quantity, material.product.unit)}</strong></span>
                        <span>Waste <strong>{formatStock(material.waste_quantity, material.product.unit)}</strong></span>
                      </div>
                      {Number(material.returned_quantity) > 0
                        || Number(material.used_quantity) > 0
                        || Number(material.waste_quantity) > 0 ? (
                        <button className="progress-button" onClick={() => onEditReconcile(order, material)} type="button"><Pencil size={12} /> Edit reconciliation</button>
                      ) : null}
                      {order.status !== 'completed' && materialOutstanding(material) === 0 && (
                        <span className="reconciled-note"><CircleCheck size={14} /> Accounted for</span>
                      )}
                    </div>
                  ))}
                </div> : order.status === 'pending' && <div className="pending-stock-note">No material has been issued. Select the silver stock item when issuing materials.</div>}
                {order.status === 'pending' && (
                  <div className="artist-order-footer">
                    <span>Pending · issue the required materials when the artist is ready to begin.</span>
                    <button className="progress-button" disabled={!products.some((product) => product.product_type === 'silver' || product.product_type === 'gemstone')} onClick={() => onIssueOrder(order)} type="button">
                      Issue materials <ArrowUpRight size={13} />
                    </button>
                  </div>
                )}
                {(order.status === 'issued' || order.status === 'in_progress') && (
                  <div className="artist-order-footer">
                    <span>{order.status === 'issued' ? 'Start this job when the artist begins work.' : fullyReconciled ? 'All materials are accounted for. This job is ready to close.' : 'Reconcile all issued material before completing this job.'}</span>
                    {order.status === 'issued' && <button className="progress-button" onClick={() => onStatusChange(order, 'in_progress')} type="button">Start work <ArrowUpRight size={13} /></button>}
                    <button className="progress-button" disabled={!fullyReconciled} onClick={() => onStatusChange(order, 'completed')} type="button">Complete job <ArrowUpRight size={13} /></button>
                  </div>
                )}
                {order.status === 'completed' && <div className="artist-order-footer"><span>Received: {order.quantity_completed} pieces · {formatStock(finishedSilverWeight(order), 'g')} silver in finished items</span><span className="reconciled-note"><CircleCheck size={14} /> Completed</span></div>}
              </article>
            )
          })}
          {!orders.length && <EmptyState icon={<ClipboardList size={22} />} title="The workshop is ready." description="Add an artist, then issue silver or gemstones to create your first tracked work order." />}
        </div>
      </div>}

      {isOverview && <div className="module-card artist-directory-card">
        <div className="table-toolbar"><div className="table-intro"><strong>Artist directory</strong><span>{artists.length} artists on file</span></div></div>
        <div className="table-responsive">
          <table className="table inventory-table align-middle mb-0">
            <thead><tr><th>ARTIST</th><th>CONTACT</th><th>ACTIVE JOBS</th><th>WORK ORDERS</th><th>STATUS</th></tr></thead>
            <tbody>{artists.map((artist) => (
              <tr key={artist.id}>
                <td><div className="product-cell"><span className="product-avatar"><UserRound size={16} /></span><span><strong>{artist.name}</strong></span></div></td>
                <td>{artist.phone || artist.email || '—'}{artist.phone && artist.email && <span className="artist-secondary-contact">{artist.email}</span>}</td>
                <td>{artist.active_work_orders_count}</td>
                <td>{artist.work_orders_count}</td>
                <td><span className={`artist-active-pill ${artist.is_active ? 'artist-active' : 'artist-inactive'}`}>{artist.is_active ? 'Active' : 'Inactive'}</span></td>
              </tr>
            ))}</tbody>
          </table>
          {!artists.length && <EmptyState icon={<Users size={22} />} title="No artists yet." description="Add your artists to keep material issues and finished work assigned to the right person." />}
        </div>
        <div className="table-footer"><span>RETURNS RESTOCK INVENTORY; USED MATERIAL AND WASTE ARE TRACKED SEPARATELY</span><span><span className="secure-dot" /> Stock movements are audited</span></div>
      </div>}
    </section>
  )
}

