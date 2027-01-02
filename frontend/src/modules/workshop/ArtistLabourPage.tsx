import type { FormEvent } from 'react'
import { Banknote, CalendarDays, Coins } from 'lucide-react'
import { EmptyState, FormField, StatCard } from '../../components/shared'
import type { ArtistLabourEntry } from '../../types'
import { formatDate } from '../../utils'

function money(value: number | string): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(value) || 0)
}

export function ArtistLabourPage({
  challans,
  entries,
  form,
  onChange,
  onSubmit,
  saving,
}: {
  challans: string[]
  entries: ArtistLabourEntry[]
  form: { challan_number: string; labour_amount: string; payment_amount: string; entry_date: string; notes: string }
  onChange: (form: { challan_number: string; labour_amount: string; payment_amount: string; entry_date: string; notes: string }) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  saving: boolean
}) {
  const totalLabour = entries.reduce((total, entry) => total + Number(entry.labour_amount), 0)
  const totalPaid = entries.reduce((total, entry) => total + Number(entry.payment_amount), 0)
  const recentLabour = entries[0]
  const labourGroups = entries.reduce<Array<{ challanNumber: string; entries: ArtistLabourEntry[] }>>((groups, entry) => {
    const group = groups.find((item) => item.challanNumber === entry.challan_number)
    if (group) group.entries.push(entry)
    else groups.push({ challanNumber: entry.challan_number, entries: [entry] })
    return groups
  }, [])

  return (
    <section className="module-page">
      <div className="page-heading-row">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" /> WORKSHOP COSTS</div>
          <h1>Labour<span className="heading-period">.</span></h1>
          <p>Record labour and payments against artist job challan numbers.</p>
        </div>
      </div>

      <section aria-label="Labour totals" className="stat-grid workshop-stat-grid">
        <StatCard accent="sand" icon={<Coins size={19} />} label="Last labour amount" value={recentLabour ? money(recentLabour.labour_amount) : money(0)} note={recentLabour ? `Challan ${recentLabour.challan_number}` : 'No labour recorded yet'} />
        <StatCard accent="mint" icon={<Banknote size={19} />} label="Total labour" value={money(totalLabour)} note="Across all recorded challans" />
        <StatCard accent="mint" icon={<Banknote size={19} />} label="Total payments" value={money(totalPaid)} note="Payments recorded so far" />
      </section>

      <div className="module-card artist-directory-card">
        <div className="table-toolbar"><div className="table-intro"><strong>Add labour</strong><span>Choose a challan already entered on an artist job</span></div></div>
        <form className="form-stack labour-entry-form" onSubmit={onSubmit}>
          <div className="form-grid">
            <FormField label="Challan number">
              <select className="form-select field-control" onChange={(event) => onChange({ ...form, challan_number: event.target.value })} required value={form.challan_number}>
                <option value="">Select challan number</option>
                <optgroup label="Artist work order challans">
                  {challans.map((challan) => <option key={challan} value={challan}>{challan}</option>)}
                </optgroup>
              </select>
            </FormField>
            <FormField label="Labour amount">
              <input className="form-control field-control" min="0.01" onChange={(event) => onChange({ ...form, labour_amount: event.target.value })} required step="0.01" type="number" value={form.labour_amount} />
            </FormField>
            <FormField label="Payment">
              <input className="form-control field-control" min="0" onChange={(event) => onChange({ ...form, payment_amount: event.target.value })} step="0.01" type="number" value={form.payment_amount} />
            </FormField>
            <FormField label="Date">
              <input className="form-control field-control" onChange={(event) => onChange({ ...form, entry_date: event.target.value })} required type="date" value={form.entry_date} />
            </FormField>
            <FormField label="Notes">
              <input className="form-control field-control" maxLength={2000} onChange={(event) => onChange({ ...form, notes: event.target.value })} placeholder="Optional details" value={form.notes} />
            </FormField>
          </div>
          <div className="modal-actions">
            <button className="btn btn-primary brand-button" disabled={saving || !challans.length} type="submit">{saving ? 'Saving…' : 'Save labour'}</button>
          </div>
          {!challans.length && <p className="field-help">Create an artist job with a challan number before recording labour.</p>}
        </form>
      </div>

      <div className="module-card artist-directory-card">
        <div className="table-toolbar"><div className="table-intro"><strong>Recent labour</strong><span>{entries.length} entries</span></div></div>
        <div className="table-responsive">
          <table className="table inventory-table align-middle mb-0">
            <thead><tr><th>CHALLAN NO.</th><th>LABOUR AMOUNT</th><th>PAYMENT</th><th>BALANCE</th><th>DATE</th><th>NOTES</th></tr></thead>
            <tbody>{labourGroups.flatMap((group) => [
              <tr className="silver-report-challan-group" key={`labour-${group.challanNumber}`}>
                <th colSpan={6}>Challan no: {group.challanNumber}<span>{money(group.entries.reduce((total, entry) => total + Number(entry.labour_amount), 0))} labour · {money(group.entries.reduce((total, entry) => total + Number(entry.payment_amount), 0))} paid</span></th>
              </tr>,
              ...group.entries.map((entry) => (
                <tr key={entry.id}>
                  <td><strong>{entry.challan_number}</strong></td>
                  <td>{money(entry.labour_amount)}</td>
                  <td>{money(entry.payment_amount)}</td>
                  <td>{money(Number(entry.labour_amount) - Number(entry.payment_amount))}</td>
                  <td><CalendarDays aria-hidden="true" size={13} /> {formatDate(entry.entry_date)}</td>
                  <td>{entry.notes || '—'}</td>
                </tr>
              )),
            ])}</tbody>
          </table>
          {!entries.length && <EmptyState icon={<Coins size={22} />} title="No labour entries yet." description="Select a challan and save a labour amount to start the ledger." />}
        </div>
      </div>
    </section>
  )
}
