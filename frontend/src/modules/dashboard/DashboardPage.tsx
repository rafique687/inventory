import { ArrowDownRight, ArrowUpRight, Building2, Check, ChevronDown, Clock3, Gem, Hammer, Mail, Package, Sparkles, UserRound } from 'lucide-react'
import type { CompanySettings, Dashboard } from '../../types'
import { formatStock } from '../../utils'
import { StatCard } from '../../components/shared'

export function DashboardPage({
  company,
  dashboard,
  onOpenInventory,
  onOpenManufacturing,
  onOpenWorkshop,
}: {
  company: CompanySettings | null
  dashboard: Dashboard | null
  onOpenInventory: () => void
  onOpenManufacturing: () => void
  onOpenWorkshop: () => void
}) {
  const stats = dashboard

  return (
    <>
      <section className="welcome-strip">
        <div className="welcome-copy">
          <div className="eyebrow"><span className="eyebrow-line" /> YOUR ATELIER AT A GLANCE</div>
          <h1>{company?.company_name ?? 'Sobiz Designs'}<span className="heading-period">.</span></h1>
          <p>Make room for what you do best. Here’s where your studio stands today.</p>
        </div>
        <div aria-hidden="true" className="welcome-mark"><Gem size={82} strokeWidth={0.8} /></div>
        <div className="welcome-card-note"><Sparkles size={14} /> Thoughtfully made. Clearly managed.</div>
      </section>

      <section aria-label="Studio summary" className="stat-grid">
        <StatCard accent="lavender" icon={<Hammer size={19} />} label="Active orders" value={String(stats?.active_orders ?? 0)} note="Pieces in the making" />
        <StatCard accent="mint" icon={<Package size={19} />} label="Inventory items" value={String(stats?.inventory_items ?? 0)} note="Across all materials" />
        <StatCard accent="sand" icon={<Sparkles size={19} />} label="Silver on hand" value={`${Number(stats?.silver_stock_grams ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 3 })} g`} note={`${stats?.low_stock_items ?? 0} low-stock alerts`} />
        <StatCard accent="rose" icon={<Gem size={19} />} label="Gemstones" value={`${Number(stats?.gemstone_stock_carats ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 3 })} ct`} note="Available carat weight" />
      </section>

      <section className="dashboard-panels">
        <article className="panel-card stock-panel">
          <div className="panel-heading">
            <div><span className="panel-kicker">KEEP AN EYE ON</span><h2>Stock that needs a little love</h2></div>
            <button className="text-action" onClick={onOpenInventory} type="button">View inventory <ArrowUpRight size={14} /></button>
          </div>
          {stats?.low_stock.length ? (
            <div className="stock-list">
              {stats.low_stock.map((item) => (
                <div className="stock-list-row" key={item.id}>
                  <span className="stock-list-icon"><Package size={16} /></span>
                  <div className="stock-item-main"><strong>{item.name}</strong><span>{item.sku}</span></div>
                  <span className="stock-item-count">{formatStock(item.quantity, item.unit)}</span>
                  <span className="low-stock-pill"><ArrowDownRight size={12} /> Restock soon</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-panel"><span className="empty-panel-icon"><Check size={18} /></span><div><strong>All caught up.</strong><span>No items are below their restock threshold.</span></div></div>
          )}
        </article>

        <article className="panel-card workflow-panel">
          <div className="panel-heading"><div><span className="panel-kicker">YOUR WORKFLOW</span><h2>Good work, in motion</h2></div><Clock3 size={17} className="panel-heading-muted" /></div>
          <button className="workflow-row" onClick={onOpenManufacturing} type="button">
            <span className="workflow-icon workflow-icon-purple"><Hammer size={17} /></span>
            <span className="workflow-label"><strong>In the workshop</strong><span>Active manufacturing orders</span></span>
            <span className="workflow-number">{stats?.active_orders ?? 0}</span><ChevronDown className="workflow-chevron" size={16} />
          </button>
          <button className="workflow-row" onClick={onOpenManufacturing} type="button">
            <span className="workflow-icon workflow-icon-green"><Check size={17} /></span>
            <span className="workflow-label"><strong>Finished with care</strong><span>Orders completed</span></span>
            <span className="workflow-number">{stats?.completed_orders ?? 0}</span><ChevronDown className="workflow-chevron" size={16} />
          </button>
          <button className="workflow-row" onClick={onOpenWorkshop} type="button">
            <span className="workflow-icon workflow-icon-green"><UserRound size={17} /></span>
            <span className="workflow-label"><strong>With your artists</strong><span>{Number(stats?.silver_held_by_artists_grams ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 3 })} g silver · {Number(stats?.gemstones_held_by_artists_carats ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 3 })} ct stones outstanding</span></span>
            <span className="workflow-number">{stats?.active_artist_work_orders ?? 0}</span><ChevronDown className="workflow-chevron" size={16} />
          </button>
          <button className="workflow-cta" onClick={onOpenManufacturing} type="button">See manufacturing orders <ArrowUpRight size={14} /></button>
          <button className="workflow-cta workshop-dashboard-link" onClick={onOpenWorkshop} type="button">Manage artist workshop <ArrowUpRight size={14} /></button>
        </article>
      </section>

      <section className="bottom-note">
        <div className="bottom-note-icon"><Building2 size={17} /></div>
        <div><strong>Made for your business.</strong><span>Keep your studio details up to date for reports and records.</span></div>
        <div className="bottom-note-cta">{company?.contact_email ? <span><Mail size={14} /> {company.contact_email}</span> : <span>Company details can be added in settings</span>}</div>
      </section>
    </>
  )
}

