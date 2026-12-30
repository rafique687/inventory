import { useState, type FormEvent } from 'react'
import { ArrowUpRight, Store } from 'lucide-react'
import { EmptyState, FormField, ModalShell } from '../../components/shared'
import type { Vendor, VendorJob, VendorOrder } from '../../types'
import { formatDate } from '../../utils'

export type VendorFormData = { name: string; contact_name: string; phone: string; email: string; address: string }
export type VendorOrderFormData = { vendor_id: string; sku_name: string; quantity_ordered: string; due_date: string; notes: string }

export function VendorPage({ isAdmin, jobs, onAddVendor, onAddVendorOrder, onReceive, onToggleVendor, saving, vendorOrders, vendors }: {
  isAdmin: boolean
  jobs: VendorJob[]
  onAddVendor: (form: VendorFormData) => Promise<boolean>
  onAddVendorOrder: (form: VendorOrderFormData) => Promise<boolean>
  onReceive: (job: VendorJob, quantity: number) => Promise<boolean>
  onToggleVendor: (vendor: Vendor) => void
  saving: boolean
  vendorOrders: VendorOrder[]
  vendors: Vendor[]
}) {
  const [form, setForm] = useState<VendorFormData>({ name: '', contact_name: '', phone: '', email: '', address: '' })
  const [orderForm, setOrderForm] = useState<VendorOrderFormData>({ vendor_id: '', sku_name: '', quantity_ordered: '1', due_date: '', notes: '' })
  const [returnTarget, setReturnTarget] = useState<VendorJob | null>(null)
  const [returnQuantity, setReturnQuantity] = useState('')

  async function submitVendor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (await onAddVendor(form)) setForm({ name: '', contact_name: '', phone: '', email: '', address: '' })
  }

  async function submitReturn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!returnTarget) return
    if (await onReceive(returnTarget, Number(returnQuantity))) {
      setReturnTarget(null)
      setReturnQuantity('')
    }
  }

  async function submitVendorOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (await onAddVendorOrder(orderForm)) {
      setOrderForm({ vendor_id: '', sku_name: '', quantity_ordered: '1', due_date: '', notes: '' })
    }
  }

  return (
    <section className="module-page">
      <div className="page-heading-row">
        <div><div className="eyebrow"><span className="eyebrow-line" /> OUTSIDE PRODUCTION</div><h1>Vendor directory<span className="heading-period">.</span></h1><p>Track finished pieces sent out for further work and returned to stock.</p></div>
      </div>
      <div className="module-card">
        <div className="table-toolbar"><div className="table-intro"><strong>Finished items with vendors</strong><span>{jobs.filter((job) => job.status === 'with_vendor').length} active handoffs</span></div></div>
        <div className="table-responsive">
          <table className="table inventory-table align-middle mb-0">
            <thead><tr><th>VENDOR JOB</th><th>VENDOR</th><th>FINISHED ITEM</th><th>SENT</th><th>RETURNED</th><th>DATE</th><th>STATUS</th><th /></tr></thead>
            <tbody>{jobs.map((job) => {
              const outstanding = job.quantity_sent - job.quantity_returned
              return <tr key={job.id}>
                <td><strong>{job.order_number}</strong><span className="movement-description">{job.manufacturing_order?.order_number ?? 'Completed stock item'}</span></td>
                <td>{job.vendor.name}</td>
                <td><div className="product-cell"><span><strong>{job.product.name}</strong><span>{job.product.sku}</span></span></div></td>
                <td>{job.quantity_sent} pcs</td>
                <td>{job.quantity_returned} pcs <span className="movement-description">{outstanding} still out</span></td>
                <td>{formatDate(job.sent_at)}</td>
                <td><span className={`status-pill status-${job.status === 'returned' ? 'completed' : 'in_progress'}`}><span />{job.status === 'returned' ? 'Returned' : job.quantity_returned ? 'Partially returned' : 'With vendor'}</span></td>
                <td>{outstanding > 0 && <button className="progress-button" onClick={() => { setReturnTarget(job); setReturnQuantity(String(outstanding)) }} type="button">Record return <ArrowUpRight size={13} /></button>}</td>
              </tr>
            })}</tbody>
          </table>
          {!jobs.length && <EmptyState icon={<Store size={22} />} title="No vendor handoffs yet." description="Complete a manufacturing order linked to a finished item, then choose Send to vendor." />}
        </div>
      </div>

      <div className="module-card">
        <div className="table-toolbar"><div className="table-intro"><strong>Orders received from vendors</strong><span>Assign these items to workers in Artist workshop</span></div></div>
        {isAdmin && <form className="form-stack vendor-create-form" onSubmit={submitVendorOrder}>
          <div className="form-grid">
            <FormField label="Vendor"><select className="form-select field-control" onChange={(event) => setOrderForm({ ...orderForm, vendor_id: event.target.value })} required value={orderForm.vendor_id}><option value="">Choose a vendor</option>{vendors.filter((vendor) => vendor.is_active).map((vendor) => <option key={vendor.id} value={vendor.id}>{vendor.name}</option>)}</select></FormField>
            <FormField label="SKU / Name from vendor"><input className="form-control field-control" maxLength={255} onChange={(event) => setOrderForm({ ...orderForm, sku_name: event.target.value })} required value={orderForm.sku_name} /></FormField>
            <FormField label="Pieces ordered"><input className="form-control field-control" min="1" onChange={(event) => setOrderForm({ ...orderForm, quantity_ordered: event.target.value })} required type="number" value={orderForm.quantity_ordered} /></FormField>
            <FormField label="Due date"><input className="form-control field-control" onChange={(event) => setOrderForm({ ...orderForm, due_date: event.target.value })} type="date" value={orderForm.due_date} /></FormField>
          </div>
          <div><button className="btn btn-primary brand-button" disabled={saving || !vendors.some((vendor) => vendor.is_active)} type="submit">{saving ? 'Saving…' : 'Record vendor order'}</button></div>
        </form>}
        <div className="table-responsive">
          <table className="table inventory-table align-middle mb-0">
            <thead><tr><th>VENDOR ORDER</th><th>VENDOR</th><th>SKU / NAME</th><th>ORDERED</th><th>ASSIGNED TO WORKERS</th><th>REMAINING</th><th>DUE DATE</th></tr></thead>
            <tbody>{vendorOrders.map((order) => <tr key={order.id}>
              <td><strong>{order.order_number}</strong></td>
              <td>{order.vendor.name}</td>
              <td><strong>{order.sku_name}</strong></td>
              <td>{order.quantity_ordered} pcs</td>
              <td>{order.quantity_assigned} pcs</td>
              <td>{order.quantity_remaining} pcs</td>
              <td>{formatDate(order.due_date)}</td>
            </tr>)}</tbody>
          </table>
          {!vendorOrders.length && <EmptyState icon={<Store size={22} />} title="No vendor orders recorded." description={isAdmin ? 'Record an incoming vendor order to make its SKU / Name available in artist jobs.' : 'An administrator can record incoming vendor orders here.'} />}
        </div>
      </div>

      <div className="module-card">
        <div className="table-toolbar"><div className="table-intro"><strong>Vendors</strong><span>{vendors.length} listed</span></div></div>
        {isAdmin && <form className="form-stack vendor-create-form" onSubmit={submitVendor}>
          <div className="form-grid">
            <FormField label="Vendor name"><input className="form-control field-control" maxLength={255} onChange={(event) => setForm({ ...form, name: event.target.value })} required value={form.name} /></FormField>
            <FormField label="Contact person"><input className="form-control field-control" maxLength={255} onChange={(event) => setForm({ ...form, contact_name: event.target.value })} value={form.contact_name} /></FormField>
            <FormField label="Phone"><input className="form-control field-control" maxLength={50} onChange={(event) => setForm({ ...form, phone: event.target.value })} type="tel" value={form.phone} /></FormField>
            <FormField label="Email"><input className="form-control field-control" maxLength={255} onChange={(event) => setForm({ ...form, email: event.target.value })} type="email" value={form.email} /></FormField>
            <FormField label="Address"><input className="form-control field-control" maxLength={2000} onChange={(event) => setForm({ ...form, address: event.target.value })} value={form.address} /></FormField>
          </div>
          <div><button className="btn btn-primary brand-button" disabled={saving} type="submit">{saving ? 'Saving…' : 'Add vendor'}</button></div>
        </form>}
        <div className="table-responsive">
          <table className="table inventory-table align-middle mb-0">
            <thead><tr><th>VENDOR</th><th>CONTACT</th><th>PHONE / EMAIL</th><th>OPEN JOBS</th><th>STATUS</th><th /></tr></thead>
            <tbody>{vendors.map((vendor) => <tr key={vendor.id}>
              <td><strong>{vendor.name}</strong>{vendor.address && <span className="movement-description">{vendor.address}</span>}</td>
              <td>{vendor.contact_name || '—'}</td>
              <td>{vendor.phone || '—'}{vendor.email && <span className="movement-description">{vendor.email}</span>}</td>
              <td>{vendor.open_jobs_count}</td>
              <td>{vendor.is_active ? 'Active' : 'Inactive'}</td>
              <td>{isAdmin && <button className="progress-button" onClick={() => onToggleVendor(vendor)} type="button">{vendor.is_active ? 'Deactivate' : 'Activate'}</button>}</td>
            </tr>)}</tbody>
          </table>
          {!vendors.length && <EmptyState icon={<Store size={22} />} title="No vendors added." description={isAdmin ? 'Add your first outside vendor above.' : 'Ask an administrator to add a vendor.'} />}
        </div>
      </div>

      {returnTarget && <ModalShell onClose={() => setReturnTarget(null)} title="Record vendor return">
        <form className="form-stack" onSubmit={submitReturn}>
          <p className="modal-intro">{returnTarget.vendor.name} · {returnTarget.product.name} · {returnTarget.quantity_sent - returnTarget.quantity_returned} pcs still out.</p>
          <FormField label="Pieces returned"><input autoFocus className="form-control field-control" max={returnTarget.quantity_sent - returnTarget.quantity_returned} min="1" onChange={(event) => setReturnQuantity(event.target.value)} required type="number" value={returnQuantity} /></FormField>
          <div className="modal-actions"><button className="btn btn-light modal-cancel" onClick={() => setReturnTarget(null)} type="button">Cancel</button><button className="btn btn-primary brand-button" disabled={saving} type="submit">{saving ? 'Saving…' : 'Add returned pieces to stock'}</button></div>
        </form>
      </ModalShell>}
    </section>
  )
}
