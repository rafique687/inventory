import type { Dispatch, FormEventHandler, SetStateAction } from 'react'
import { ShieldCheck } from 'lucide-react'
import type { OrderForm, Product } from '../../../types'
import { formatStock } from '../../../utils'
import { FormField, ModalShell } from '../../../components/shared'

type Props = {
  form: OrderForm
  onChange: Dispatch<SetStateAction<OrderForm>>
  onClose: () => void
  onSubmit: FormEventHandler<HTMLFormElement>
  products: Product[]
  saving: boolean
  visible: boolean
}

export function ManufacturingOrderModal({ form, onChange, onClose, onSubmit, products, saving, visible }: Props) {
  if (!visible) return null

  return (
    <ModalShell onClose={onClose} title="Start a manufacturing order">
      <form className="form-stack" onSubmit={onSubmit}>
        <FormField label="Finished inventory item (optional)">
          <select
            className="form-select field-control"
            onChange={(event) => {
              const product = products.find((item) => item.id === Number(event.target.value))
              onChange({
                ...form,
                product_id: event.target.value,
                product_name: product?.name ?? form.product_name,
              })
            }}
            value={form.product_id}
          >
            <option value="">Record a design without adding finished stock</option>
            {products.filter((product) => product.product_type === 'finished_jewellery').map((product) => (
              <option key={product.id} value={product.id}>{product.name} · {product.sku}</option>
            ))}
          </select>
          <span className="field-help">Finished pieces are added to this item when the order is completed.</span>
        </FormField>
        <FormField label="Piece or design">
          <input className="form-control field-control" maxLength={255} onChange={(event) => onChange({ ...form, product_name: event.target.value })} placeholder="e.g. Silver floral pendant" required value={form.product_name} />
        </FormField>
        <div className="form-grid">
          <FormField label="Primary metal">
            <select className="form-select field-control" onChange={(event) => onChange({ ...form, metal_type: event.target.value as OrderForm['metal_type'] })} value={form.metal_type}>
              <option value="silver">Silver</option><option value="gold">Gold</option><option value="mixed">Mixed metals</option>
            </select>
          </FormField>
          <FormField label="Pieces to make">
            <input className="form-control field-control" min="1" onChange={(event) => onChange({ ...form, quantity: event.target.value })} required type="number" value={form.quantity} />
          </FormField>
          <FormField label="Silver required (grams)">
            <select
              className="form-select field-control material-select"
              onChange={(event) => onChange({ ...form, silver_product_id: event.target.value })}
              value={form.silver_product_id}
            >
              <option value="">No silver stock linked</option>
              {products.filter((product) => product.product_type === 'silver').map((product) => (
                <option key={product.id} value={product.id}>{product.name} · {formatStock(product.quantity, 'g')}</option>
              ))}
            </select>
            <input className="form-control field-control" min="0" onChange={(event) => onChange({ ...form, silver_weight: event.target.value })} placeholder="Optional" step="0.001" type="number" value={form.silver_weight} />
          </FormField>
          <FormField label="Gemstones required (carats)">
            <select
              className="form-select field-control material-select"
              onChange={(event) => onChange({ ...form, gemstone_product_id: event.target.value })}
              value={form.gemstone_product_id}
            >
              <option value="">No gemstone stock linked</option>
              {products.filter((product) => product.product_type === 'gemstone').map((product) => (
                <option key={product.id} value={product.id}>{product.name} · {formatStock(product.quantity, 'ct')}</option>
              ))}
            </select>
            <input className="form-control field-control" min="0" onChange={(event) => onChange({ ...form, gemstone_weight: event.target.value })} placeholder="Optional" step="0.001" type="number" value={form.gemstone_weight} />
          </FormField>
          <FormField label="Delivery due">
            <input className="form-control field-control" onChange={(event) => onChange({ ...form, due_date: event.target.value })} type="date" value={form.due_date} />
          </FormField>
          <div className="production-note"><ShieldCheck size={14} /><span>Linked raw materials are deducted when the order is completed. Finished pieces are added to their selected inventory item.</span></div>
        </div>
        <div className="modal-actions">
          <button className="btn btn-light modal-cancel" onClick={onClose} type="button">Cancel</button>
          <button className="btn btn-primary brand-button" disabled={saving} type="submit">{saving ? 'Creating…' : 'Create order'}</button>
        </div>
      </form>
    </ModalShell>
  )
}
