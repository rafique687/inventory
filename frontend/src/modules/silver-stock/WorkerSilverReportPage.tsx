import { useState } from 'react'
import { ClipboardList, Search, Sparkles } from 'lucide-react'
import { workOrderStatusLabels } from '../../constants'
import { EmptyState, StatCard } from '../../components/shared'
import type { ArtistSilverReport } from '../../types'
import { formatDate, formatStock } from '../../utils'

const money = (value: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value)
const formatSilver = (value: number) => `${value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 3 })} g`

export function WorkerSilverReportPage({ report }: { report: ArtistSilverReport | null }) {
  const workers = report?.workers ?? []
  const jobs = report?.jobs ?? []
  const challans = report?.challans ?? []
  const [workerSearch, setWorkerSearch] = useState('')
  const [challanSearch, setChallanSearch] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const normalizedWorkerSearch = workerSearch.trim().toLocaleLowerCase()
  const visibleWorkers = workers.filter((worker) => worker.name.toLocaleLowerCase().includes(normalizedWorkerSearch))
  const visibleJobs = jobs.filter((job) => {
    if (!job.artist_name.toLocaleLowerCase().includes(normalizedWorkerSearch)) return false
    if (challanSearch.trim() && !(job.challan_number ?? '').toLocaleLowerCase().includes(challanSearch.trim().toLocaleLowerCase())) return false
    const reconciledDate = job.reconciled_at?.slice(0, 10) ?? ''
    if ((fromDate || toDate) && !reconciledDate) return false
    if (fromDate && reconciledDate < fromDate) return false
    if (toDate && reconciledDate > toDate) return false
    return true
  }).sort((a, b) => {
    const challanOrder = (a.challan_number ?? '').localeCompare(b.challan_number ?? '', undefined, { numeric: true, sensitivity: 'base' })
    if (challanOrder !== 0) return challanOrder
    if (!a.reconciled_at) return b.reconciled_at ? 1 : a.id - b.id
    if (!b.reconciled_at) return -1
    return a.reconciled_at.localeCompare(b.reconciled_at) || a.id - b.id
  })
  const jobGroups = visibleJobs.reduce<Array<{ challanNumber: string; jobs: typeof visibleJobs }>>((groups, job) => {
    const challanNumber = job.challan_number || 'No challan number'
    const group = groups.find((item) => item.challanNumber === challanNumber)
    if (group) group.jobs.push(job)
    else groups.push({ challanNumber, jobs: [job] })
    return groups
  }, [])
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
            <label className="search-control"><Search size={16} /><input aria-label="Filter report by challan number" onChange={(event) => setChallanSearch(event.target.value)} placeholder="Filter by challan no..." value={challanSearch} /></label>
            <label><span className="visually-hidden">From date</span><input aria-label="Reconciled from date" className="form-control report-date-control" onChange={(event) => setFromDate(event.target.value)} type="date" value={fromDate} /></label>
            <label><span className="visually-hidden">To date</span><input aria-label="Reconciled to date" className="form-control report-date-control" onChange={(event) => setToDate(event.target.value)} type="date" value={toDate} /></label>
          </div>
        </div>
        <div className="table-responsive">
          <table className="table inventory-table align-middle mb-0">
            <thead><tr><th>JOB</th><th>ITEM NAME</th><th>STONE NAME</th><th>ITEM SHAPE</th><th>PIECES ORDERED</th><th>WORKER</th><th>STATUS</th><th>RECONCILED DATE</th><th>ISSUED STONE</th><th>RETURN WEIGHT</th><th>SILVER USED</th></tr></thead>
            <tbody>{jobGroups.flatMap((group) => [
              <tr className="silver-report-challan-group" key={`challan-${group.challanNumber}`}>
                <th colSpan={11}>Challan no: {group.challanNumber}<span>{group.jobs.length} jobs · {formatSilver(group.jobs.reduce((total, job) => total + job.silver_used, 0))} silver used · {formatStock(group.jobs.reduce((total, job) => total + job.stone_issued_weight, 0), 'ct')} stone issued</span></th>
              </tr>,
              ...group.jobs.map((job) => (
              <tr key={job.id}>
                <td><strong>{job.order_number}</strong></td>
                <td>{job.item_name || 'Unnamed item'}</td>
                <td>{job.stone_name || '—'}</td>
                <td>{job.item_shape || '—'}</td>
                <td>{job.quantity_ordered} pcs</td>
                <td>{job.artist_name}</td>
                <td>{workOrderStatusLabels[job.status]}</td>
                <td>{job.reconciled_at ? formatDate(job.reconciled_at) : '—'}</td>
                <td>{formatStock(job.stone_issued_weight, 'ct')}</td>
                <td>{formatStock(job.return_weight, job.return_unit ?? 'g')}</td>
                <td><strong>{formatSilver(job.silver_used)}</strong></td>
              </tr>
              )),
              ...challans.filter((summary) => summary.challan_number === group.challanNumber).map((summary) => (
                <tr className="silver-report-summary-row" key={`summary-${group.challanNumber}-${summary.artist_id}`}>
                  <td colSpan={11}>
                    <div className="silver-report-summary-grid">
                      <div><strong>{summary.artist_name} · Silver balance</strong><b>Last balance: {formatSilver(summary.last_silver_balance)}</b><span>Deposit silver: {formatSilver(summary.silver_used)}</span><b>Current balance: {formatSilver(summary.current_silver_balance)}</b><span>Used stone: {formatStock(summary.stone_issued_weight, 'ct')}</span></div>
                      <div><strong>Labour</strong><span>Last labour: {money(summary.last_labour_amount)}</span><span>Recent labour: {money(summary.recent_labour_amount)}</span><b>Total labour: {money(summary.total_labour)}</b></div>
                      <div><strong>Payments and dates</strong>{summary.payments.length ? summary.payments.map((payment, index) => <span key={`${payment.date}-${index}`}>{money(payment.amount)} · {payment.date ? formatDate(payment.date) : '—'}</span>) : <span>No payments recorded</span>}</div>
                    </div>
                  </td>
                </tr>
              )),
            ])}</tbody>
          </table>
          {!visibleJobs.length && <EmptyState icon={<ClipboardList size={22} />} title={jobs.length ? 'No matching reconciliations.' : 'No silver has been issued to jobs.'} description={jobs.length ? 'Change the worker name or date range.' : 'Silver use by job will appear after materials are issued and reconciled.'} />}
        </div>
      </div>
    </section>
  )
}
