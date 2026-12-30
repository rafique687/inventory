import { useState } from 'react'
import { ClipboardList, Search, Sparkles } from 'lucide-react'
import { workOrderStatusLabels } from '../../constants'
import { EmptyState, StatCard } from '../../components/shared'
import type { ArtistSilverReport } from '../../types'
import { formatDate, formatStock } from '../../utils'

export function WorkerSilverReportPage({ report }: { report: ArtistSilverReport | null }) {
  const workers = report?.workers ?? []
  const jobs = report?.jobs ?? []
  const [workerSearch, setWorkerSearch] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const normalizedWorkerSearch = workerSearch.trim().toLocaleLowerCase()
  const visibleWorkers = workers.filter((worker) => worker.name.toLocaleLowerCase().includes(normalizedWorkerSearch))
  const visibleJobs = jobs.filter((job) => {
    if (!job.artist_name.toLocaleLowerCase().includes(normalizedWorkerSearch)) return false
    const reconciledDate = job.reconciled_at?.slice(0, 10) ?? ''
    if ((fromDate || toDate) && !reconciledDate) return false
    if (fromDate && reconciledDate < fromDate) return false
    if (toDate && reconciledDate > toDate) return false
    return true
  }).sort((a, b) => {
    if (!a.reconciled_at) return b.reconciled_at ? 1 : a.id - b.id
    if (!b.reconciled_at) return -1
    return a.reconciled_at.localeCompare(b.reconciled_at) || a.id - b.id
  })
  const totalRemaining = workers.reduce((total, worker) => total + worker.silver_remaining, 0)
  const totalUsed = workers.reduce((total, worker) => total + worker.silver_used, 0)

  return (
    <section className="module-page">
      <div className="page-heading-row">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" /> WORKER SILVER ACCOUNTING</div>
          <h1>Worker silver report<span className="heading-period">.</span></h1>
          <p>See each worker’s remaining silver and silver used on every job.</p>
        </div>
      </div>

      <section aria-label="Worker silver totals" className="stat-grid workshop-stat-grid">
        <StatCard accent="sand" icon={<Sparkles size={19} />} label="Silver with workers" value={formatStock(totalRemaining, 'g')} note="Current outstanding balance" />
        <StatCard accent="mint" icon={<ClipboardList size={19} />} label="Silver used" value={formatStock(totalUsed, 'g')} note="Across worker assignments and jobs" />
      </section>

      <div className="module-card artist-directory-card">
        <div className="table-toolbar">
          <div className="table-intro"><strong>Worker silver balances</strong><span>Issued silver less returned, used, and waste</span></div>
          <label className="search-control"><Search size={16} /><input aria-label="Search workers by name" onChange={(event) => setWorkerSearch(event.target.value)} placeholder="Find worker..." value={workerSearch} /></label>
        </div>
        <div className="table-responsive">
          <table className="table inventory-table align-middle mb-0">
            <thead><tr><th>WORKER</th><th>STATUS</th><th>ISSUED</th><th>RETURNED</th><th>USED</th><th>WASTE</th><th>REMAINING WITH WORKER</th></tr></thead>
            <tbody>{visibleWorkers.map((worker) => (
              <tr key={worker.id}>
                <td><strong>{worker.name}</strong></td>
                <td>{worker.is_active ? 'Active' : 'Inactive'}</td>
                <td>{formatStock(worker.silver_issued, 'g')}</td>
                <td>{formatStock(worker.silver_returned, 'g')}</td>
                <td>{formatStock(worker.silver_used, 'g')}</td>
                <td>{formatStock(worker.silver_waste, 'g')}</td>
                <td><strong>{formatStock(worker.silver_remaining, 'g')}</strong></td>
              </tr>
            ))}</tbody>
          </table>
          {!visibleWorkers.length && <EmptyState icon={<Sparkles size={22} />} title={workers.length ? 'No matching workers.' : 'No workers to report.'} description={workers.length ? 'Try another worker name.' : 'Add a worker and issue silver to begin tracking balances.'} />}
        </div>
      </div>

      <div className="module-card artist-directory-card">
        <div className="table-toolbar">
          <div className="table-intro"><strong>Silver used by job</strong><span>Silver material use plus worker-assignment use; dates filter by latest reconciliation</span></div>
          <div className="table-controls">
            <label><span className="visually-hidden">From date</span><input aria-label="Reconciled from date" className="form-control report-date-control" onChange={(event) => setFromDate(event.target.value)} type="date" value={fromDate} /></label>
            <label><span className="visually-hidden">To date</span><input aria-label="Reconciled to date" className="form-control report-date-control" onChange={(event) => setToDate(event.target.value)} type="date" value={toDate} /></label>
          </div>
        </div>
        <div className="table-responsive">
          <table className="table inventory-table align-middle mb-0">
            <thead><tr><th>JOB</th><th>ITEM NAME</th><th>STONE NAME</th><th>ITEM SHAPE</th><th>PIECES ORDERED</th><th>WORKER</th><th>STATUS</th><th>RECONCILED DATE</th><th>RETURN WEIGHT</th><th>SILVER USED</th></tr></thead>
            <tbody>{visibleJobs.map((job) => (
              <tr key={job.id}>
                <td><strong>{job.order_number}</strong></td>
                <td>{job.item_name || 'Unnamed item'}</td>
                <td>{job.stone_name || '—'}</td>
                <td>{job.item_shape || '—'}</td>
                <td>{job.quantity_ordered} pcs</td>
                <td>{job.artist_name}</td>
                <td>{workOrderStatusLabels[job.status]}</td>
                <td>{job.reconciled_at ? formatDate(job.reconciled_at) : '—'}</td>
                <td>{formatStock(job.return_weight, job.return_unit ?? 'g')}</td>
                <td><strong>{formatStock(job.silver_used, 'g')}</strong></td>
              </tr>
            ))}</tbody>
          </table>
          {!visibleJobs.length && <EmptyState icon={<ClipboardList size={22} />} title={jobs.length ? 'No matching reconciliations.' : 'No silver has been issued to jobs.'} description={jobs.length ? 'Change the worker name or date range.' : 'Silver use by job will appear after materials are issued and reconciled.'} />}
        </div>
      </div>
    </section>
  )
}
