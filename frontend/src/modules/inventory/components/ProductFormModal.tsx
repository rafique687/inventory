import type { Dispatch, FormEventHandler, SetStateAction } from 'react'
import { productTypeLabels } from '../../../constants'
import type { Product, ProductForm, ProductType, ProductUnit } from '../../../types'
import { FormField, ModalShell } from '../../../components/shared'

type Props = {
  product: Product | null | false
  form: ProductForm
  onChange: Dispatch<SetStateAction<ProductForm>>
  onClose: () => void
  onSubmit: FormEventHandler<HTMLFormElement>
  saving: boolean
}

export function ProductFormModal({ product, form, onChange, onClose, onSubmit, saving }: Props) {
  if (product === false) return null

  return (
    <ModalShell onClose={onClose} title={product ? 'Edit inventory item' : 'Add inventory item'}>
      <form className="form-stack" onSubmit={onSubmit}>
        <div className="form-grid">
          <FormField label="Item name">
            <input className="form-control field-control" maxLength={255} onChange={(event) => onChange({ ...form, name: event.target.value })} required value={form.name} />
          </FormField>
          <FormField label="SKU">
            <input className="form-control field-control" maxLength={80} onChange={(event) => onChange({ ...form, sku: event.target.value })} required value={form.sku} />
          </FormField>
          <FormField label="Stock type">
            <select
              className="form-select field-control"
              onChange={(event) => {
                const productType = event.target.value as ProductType
                const defaultUnit: Record<ProductType, ProductUnit> = { silver: 'g', gemstone: 'ct', finished_jewellery: 'pcs', component: 'pcs' }
                onChange({ ...form, product_type: productType, unit: defaultUnit[productType] })
              }}
              value={form.product_type}
            >
              {Object.entries(productTypeLabels)
                .filter(([value]) => product !== null || value === 'silver' || value === 'gemstone')
                .map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </FormField>
          <FormField label={`Quantity on hand (${form.unit})`}>
            <input className="form-control field-control" min="0" onChange={(event) => onChange({ ...form, quantity: event.target.value })} required step="0.001" type="number" value={form.quantity} />
          </FormField>
          <FormField label={`Low-stock alert (${form.unit})`}>
            <input className="form-control field-control" min="0" onChange={(event) => onChange({ ...form, low_stock_threshold: event.target.value })} required step="0.001" type="number" value={form.low_stock_threshold} />
          </FormField>
          <FormField label="Cost per unit (₹)">
            <input className="form-control field-control" min="0" onChange={(event) => onChange({ ...form, unit_cost: event.target.value })} required step="0.01" type="number" value={form.unit_cost} />
          </FormField>
          {form.product_type === 'silver' && (
            <FormField label="Silver purity (e.g. 925)">
              <input className="form-control field-control" max="1000" min="0" onChange={(event) => onChange({ ...form, purity: event.target.value })} step="0.001" type="number" value={form.purity} />
            </FormField>
          )}
          {form.product_type === 'gemstone' && (
            <>
              <FormField label="Stone">
                <input className="form-control field-control" maxLength={255} onChange={(event) => onChange({ ...form, stone_name: event.target.value })} placeholder="e.g. Sapphire" value={form.stone_name} />
              </FormField>
              <FormField label="Stone shape">
                <input className="form-control field-control" maxLength={64} onChange={(event) => onChange({ ...form, stone_shape: event.target.value })} placeholder="e.g. Oval" value={form.stone_shape} />
              </FormField>
            </>
          )}
        </div>
        <div className="modal-actions">
          <button className="btn btn-light modal-cancel" onClick={onClose} type="button">Cancel</button>
          <button className="btn btn-primary brand-button" disabled={saving} type="submit">{saving ? 'Saving…' : product ? 'Save changes' : 'Add to inventory'}</button>
        </div>
      </form>
    </ModalShell>
  )
}
