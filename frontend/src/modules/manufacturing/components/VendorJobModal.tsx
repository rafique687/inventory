import type { Dispatch, FormEventHandler, SetStateAction } from 'react'
import type { ManufacturingOrder, Vendor } from '../../../types'
import { FormField, ModalShell } from '../../../components/shared'

export type VendorJobForm = {
  vendor_id: string
  quantity: string
  sent_at: string
  notes: string
}

export function VendorJobModal({ form, onChange, onClose, onSubmit, order, saving, vendors }: {
  form: VendorJobForm
  onChange: Dispatch<SetStateAction<VendorJobForm>>
  onClose: () => void
  onSubmit: FormEventHandler<HTMLFormElement>
  order: ManufacturingOrder | null
  saving: boolean
  vendors: Vendor[]
}) {
  if (!order?.product) return null
  const activeVendors = vendors.filter((vendor) => vendor.is_active)
  const available = Number(order.product.quantity)

  return (
    <ModalShell onClose={onClose} title="Send finished item to vendor">
      <p className="modal-intro"><strong>{order.product.name}</strong> Â· {order.product.sku} Â· {available} pcs in finished stock. Sent pieces are deducted from inventory until returned.</p>
      {!activeVendors.length ? <p className="field-help">Add an active vendor in the Vendor directory before sending finished stock.</p> : (
        <form className="form-stack" onSubmit={onSubmit}>
          <FormField label="Vendor">
            <select className="form-select field-control" onChange={(event) => onChange({ ...form, vendor_id: event.target.value })} required value={form.vendor_id}>
              <option value="">Choose a vendor</option>
              {activeVendors.map((vendor) => <option key={vendor.id} value={vendor.id}>{vendor.name}</option>)}
            </select>
          </FormField>
          <div className="form-grid">
            <FormField label="Pieces to send">
              <input className="form-control field-control" max={Math.floor(available)} min="1" onChange={(event) => onChange({ ...form, quantity: event.target.value })} required type="number" value={form.quantity} />
            </FormField>
            <FormField label="Date sent">
              <input className="form-control field-control" onChange={(event) => onChange({ ...form, sent_at: event.target.value })} required type="date" value={form.sent_at} />
            </FormField>
          </div>
          <FormField label="Notes">
            <textarea className="form-control field-control" maxLength={2000} onChange={(event) => onChange({ ...form, notes: event.target.value })} rows={3} value={form.notes} />
          </FormField>
          <div className="modal-actions">
            <button className="btn btn-light modal-cancel" onClick={onClose} type="button">Cancel</button>
            <button className="btn btn-primary brand-button" disabled={saving} type="submit">{saving ? 'Sending…' : 'Send to vendor'}</button>
          </div>
        </form>
      )}
    </ModalShell>
  )
}
