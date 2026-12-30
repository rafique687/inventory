import type { Dispatch, FormEventHandler, SetStateAction } from 'react'
import type { Product, SilverReceiptForm } from '../../../types'
import { formatStock } from '../../../utils'
import { FormField, ModalShell } from '../../../components/shared'

type Props = {
  form: SilverReceiptForm
  onChange: Dispatch<SetStateAction<SilverReceiptForm>>
  onClose: () => void
  onSubmit: FormEventHandler<HTMLFormElement>
  product: Product | null
  saving: boolean
}

export function SilverReceiptModal({ form, onChange, onClose, onSubmit, product, saving }: Props) {
  if (!product) return null

  const stockLabel = product.product_type === 'gemstone' ? 'stone' : 'silver'

  return (
    <ModalShell onClose={onClose} title={`Add ${stockLabel} stock · ${product.name}`}>
      <form className="form-stack" onSubmit={onSubmit}>
        <p className="modal-intro">Current stock: <strong>{formatStock(product.quantity, product.unit)}</strong>. The receipt will be added to inventory and recorded in stock activity.</p>
        <FormField label={`${stockLabel === 'stone' ? 'Stone' : 'Silver'} received (${product.unit})`}>
          <input autoFocus className="form-control field-control" max="999999999" min="0.001" onChange={(event) => onChange({ ...form, quantity: event.target.value })} required step="0.001" type="number" value={form.quantity} />
        </FormField>
        <FormField label="Supplier reference or note">
          <input className="form-control field-control" maxLength={255} onChange={(event) => onChange({ ...form, description: event.target.value })} placeholder="e.g. Supplier invoice number" value={form.description} />
        </FormField>
        <div className="modal-actions">
          <button className="btn btn-light modal-cancel" onClick={onClose} type="button">Cancel</button>
          <button className="btn btn-primary brand-button" disabled={saving} type="submit">{saving ? 'Saving…' : `Receive ${stockLabel} stock`}</button>
        </div>
      </form>
    </ModalShell>
  )
}
