import type { ReactNode } from 'react'
import { Gem, X } from 'lucide-react'
import { formatStock } from '../utils'

export function DiamondLoader({ label = 'Loading', size = 20 }: { label?: string; size?: number }) {
  return (
    <span aria-label={label} className="diamond-loader" role="status">
      <Gem aria-hidden="true" size={size} strokeWidth={1.8} />
    </span>
  )
}

export function StatCard({ accent, icon, label, value, note }: { accent: string; icon: ReactNode; label: string; value: string; note: string }) {
  return (
    <article className="stat-card">
      <div className={`stat-icon stat-icon-${accent}`}>{icon}</div>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      <span className="stat-note">{note}</span>
      <span aria-hidden="true" className={`stat-spark stat-spark-${accent}`} />
    </article>
  )
}

export function SilverFlowMetric({ label, value }: { label: string; value: number }) {
  return (
    <div className="silver-flow-metric">
      <span>{label}</span>
      <strong>{formatStock(value, 'g')}</strong>
    </div>
  )
}

export function FormField({ children, label }: { children: ReactNode; label: string }) {
  return <label className="field-group"><span className="field-label">{label}</span>{children}</label>
}

export function ModalShell({ children, onClose, title }: { children: ReactNode; onClose: () => void; title: string }) {
  return (
    <div className="modal-backdrop-custom" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section aria-labelledby="modal-heading" aria-modal="true" className="modal-panel" role="dialog">
        <div className="modal-heading"><div><span className="panel-kicker">SOBIZ DESIGNS · STUDIO</span><h2 id="modal-heading">{title}</h2></div><button aria-label="Close dialog" className="modal-close" onClick={onClose} type="button"><X size={18} /></button></div>
        <div className="modal-content">{children}</div>
      </section>
    </div>
  )
}

export function EmptyState({ description, icon, title }: { description: string; icon: ReactNode; title: string }) {
  return <div className="empty-state"><span className="empty-state-icon">{icon}</span><strong>{title}</strong><span>{description}</span></div>
}
