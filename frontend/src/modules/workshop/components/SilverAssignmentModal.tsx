import type { Dispatch, FormEventHandler, SetStateAction } from 'react'
import type { Artist, Product } from '../../../types'
import { formatStock } from '../../../utils'
import { FormField, ModalShell } from '../../../components/shared'

export type SilverAssignmentForm = {
  artist_id: string
  product_id: string
  issued_quantity: string
  issue_date: string
}

type Props = {
  artists: Artist[]
  form: SilverAssignmentForm
  onChange: Dispatch<SetStateAction<SilverAssignmentForm>>
  onClose: () => void
  onSubmit: FormEventHandler<HTMLFormElement>
  products: Product[]
  saving: boolean
  visible: boolean
}

export function SilverAssignmentModal({ artists, form, onChange, onClose, onSubmit, products, saving, visible }: Props) {
  if (!visible) return null

  return (
    <ModalShell onClose={onClose} title="Assign silver to worker">
      <form className="form-stack" onSubmit={onSubmit}>
        <div className="form-grid">
          <FormField label="Worker">
            <select className="form-select field-control" onChange={(event) => onChange({ ...form, artist_id: event.target.value })} required value={form.artist_id}>
              <option value="">Choose an active worker</option>
              {artists.filter((artist) => artist.is_active).map((artist) => <option key={artist.id} value={artist.id}>{artist.name}</option>)}
            </select>
          </FormField>
          <FormField label="Silver stock item">
            <select className="form-select field-control" onChange={(event) => onChange({ ...form, product_id: event.target.value })} required value={form.product_id}>
              <option value="">Choose silver inventory</option>
              {products.filter((product) => product.product_type === 'silver').map((product) => <option key={product.id} value={product.id}>{product.name} · {formatStock(product.quantity, product.unit)}</option>)}
            </select>
          </FormField>
          <FormField label="Silver weight to issue (g)">
            <input className="form-control field-control" max="999999999" min="0.001" onChange={(event) => onChange({ ...form, issued_quantity: event.target.value })} required step="0.001" type="number" value={form.issued_quantity} />
          </FormField>
          <FormField label="Issue date">
            <input className="form-control field-control" onChange={(event) => onChange({ ...form, issue_date: event.target.value })} required type="date" value={form.issue_date} />
          </FormField>
        </div>
        <div className="modal-actions">
          <button className="btn btn-light modal-cancel" onClick={onClose} type="button">Cancel</button>
          <button className="btn btn-primary brand-button" disabled={saving} type="submit">{saving ? 'Saving…' : 'Issue silver'}</button>
        </div>
      </form>
    </ModalShell>
  )
}
