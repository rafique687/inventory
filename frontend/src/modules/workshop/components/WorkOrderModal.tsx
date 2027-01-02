import type { Dispatch, FormEventHandler, SetStateAction } from 'react'
import { Plus, X } from 'lucide-react'
import type { Artist, ArtistWorkOrder, Product, Vendor, WorkOrderForm } from '../../../types'
import { formatStock } from '../../../utils'
import { FormField, ModalShell } from '../../../components/shared'

type Props = {
  artists: Artist[]
  form: WorkOrderForm
  issueTarget: ArtistWorkOrder | null
  onChange: Dispatch<SetStateAction<WorkOrderForm>>
  onClose: () => void
  onSubmit: FormEventHandler<HTMLFormElement>
  products: Product[]
  saving: boolean
  visible: boolean
  vendors: Vendor[]
}

export function WorkOrderModal({ artists, form, issueTarget, onChange, onClose, onSubmit, products, saving, vendors, visible }: Props) {
  if (!visible) return null

  return (
    <ModalShell
      onClose={onClose}
      title={issueTarget ? `Issue materials to ${issueTarget.artist.name}` : 'Create a pending artist job'}
    >
      <form className="form-stack" onSubmit={onSubmit}>
        {!issueTarget ? (
          <>
            {form.stone_product_id && <p className="modal-intro">Submitting this pending job deducts the entered stone weight from gemstone stock. Silver stock is deducted separately when it is issued to the worker.</p>}
            <div className="form-grid">
              <FormField label="Challan number">
                <input className="form-control field-control" maxLength={100} onChange={(event) => onChange({ ...form, challan_number: event.target.value })} placeholder="Enter challan number" required value={form.challan_number} />
              </FormField>
              <FormField label="SKU / Name">
                <>
                  <select
                    aria-label="SKU / Name source"
                    className="form-select field-control"
                    onChange={(event) => {
                      onChange({
                        ...form,
                        vendor_order_id: '',
                        design_name: event.target.value || 'Stock',
                      })
                    }}
                    value={vendors.some((vendor) => vendor.name === form.design_name) ? form.design_name : ''}
                  >
                    <option value="">Stock</option>
                    {vendors.filter((vendor) => vendor.is_active).map((vendor) => (
                      <option key={vendor.id} value={vendor.name}>{vendor.name}</option>
                    ))}
                  </select>
                </>
              </FormField>
              <FormField label="Artist / worker name">
                <select className="form-select field-control" onChange={(event) => onChange({ ...form, artist_id: event.target.value })} required value={form.artist_id}>
                  <option value="">Choose an active artist or worker</option>
                  {artists.filter((artist) => artist.is_active).map((artist) => <option key={artist.id} value={artist.id}>{artist.name}</option>)}
                </select>
              </FormField>
              <FormField label="Stone name">
                <select
                  className="form-select field-control"
                  onChange={(event) => {
                    const stoneProductId = event.target.value
                    onChange({
                      ...form,
                      stone_product_id: stoneProductId,
                      ...(stoneProductId ? {} : { stone_size: '', item_shape: '', stone_weight: '' }),
                    })
                  }}
                  value={form.stone_product_id}
                >
                  <option value="">No gemstone (silver-only job)</option>
                  {products.filter((product) => product.product_type === 'gemstone').map((product) => <option key={product.id} value={product.id}>{product.name} · {formatStock(product.quantity, product.unit)}</option>)}
                </select>
              </FormField>
              <FormField label="Stone size">
                <input className="form-control field-control" maxLength={100} onChange={(event) => onChange({ ...form, stone_size: event.target.value })} placeholder="Enter manually, e.g. 4x3 mm" required={Boolean(form.stone_product_id)} value={form.stone_size} />
              </FormField>
              <FormField label="Item shape">
                <input className="form-control field-control" maxLength={100} onChange={(event) => onChange({ ...form, item_shape: event.target.value })} placeholder="e.g. Oval" required={Boolean(form.stone_product_id)} value={form.item_shape} />
              </FormField>
              <FormField label="Pieces ordered">
                <input className="form-control field-control" min="1" onChange={(event) => onChange({ ...form, quantity_ordered: event.target.value })} required type="number" value={form.quantity_ordered} />
              </FormField>
              <FormField label={`Stone weight (${products.find((product) => String(product.id) === form.stone_product_id)?.unit ?? 'ct'})`}>
                <input className="form-control field-control" min="0" onChange={(event) => onChange({ ...form, stone_weight: event.target.value })} required={Boolean(form.stone_product_id)} step="0.001" type="number" value={form.stone_weight} />
              </FormField>
              <FormField label="Due date">
                <input className="form-control field-control" onChange={(event) => onChange({ ...form, due_date: event.target.value })} type="date" value={form.due_date} />
              </FormField>
            </div>
          </>
        ) : (
          <p className="modal-intro">
            Job: <strong>{issueTarget.design_name}</strong> · {issueTarget.quantity_ordered} pieces.
            {issueTarget.stone_product_id
              ? ' The job gemstone was deducted when the pending job was created. Additional materials are deducted when this issue is confirmed; the saved gemstone and weight are included for tracking.'
              : ' Stock for the materials listed here is deducted when this issue is confirmed.'}
          </p>
        )}
        {issueTarget && (
          <>
            <div className="material-issue-heading"><strong>Materials to issue</strong><span>Silver in grams · gemstones in carats</span></div>
            {form.materials.map((material, index) => {
              const selectedProduct = products.find((product) => String(product.id) === material.product_id)
              const weightLabel = selectedProduct?.product_type === 'silver' ? 'Silver weight' : 'Stone weight'
              const isRequiredStone = Boolean(
                issueTarget.stone_product_id
                && index === 0
                && String(issueTarget.stone_product_id) === material.product_id,
              )

              return (
                <div className="material-issue-row" key={index}>
                  <select
                    aria-label={`Material ${index + 1}`}
                    className="form-select field-control"
                    disabled={isRequiredStone}
                    onChange={(event) => onChange({
                      ...form,
                      materials: form.materials.map((item, row) => row === index
                        ? { ...item, product_id: event.target.value, issued_quantity: '' }
                        : item),
                    })}
                    required
                    value={material.product_id}
                  >
                    <option value="">Choose silver or gemstone stock</option>
                    {products.filter((product) => product.product_type === 'silver' || product.product_type === 'gemstone').map((product) => (
                      <option key={product.id} value={product.id}>{product.name} · {formatStock(product.quantity, product.unit)}</option>
                    ))}
                  </select>
                  {selectedProduct && (
                    <FormField label={`${weightLabel} (${selectedProduct.unit})`}>
                      <input
                        aria-label={`${weightLabel} (${selectedProduct.unit})`}
                        className="form-control field-control"
                        min="0.001"
                        onChange={(event) => onChange({
                          ...form,
                          materials: form.materials.map((item, row) => row === index
                            ? { ...item, issued_quantity: event.target.value }
                            : item),
                        })}
                        placeholder={`Enter weight (${selectedProduct.unit})`}
                        readOnly={isRequiredStone}
                        required
                        step="0.001"
                        type="number"
                        value={material.issued_quantity}
                      />
                    </FormField>
                  )}
                  {form.materials.length > 1 && (
                    <button
                      aria-label={`Remove material ${index + 1}`}
                      className="icon-button"
                      onClick={() => onChange({ ...form, materials: form.materials.filter((_, row) => row !== index) })}
                      type="button"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
              )
            })}
            <button className="inline-add-button" onClick={() => onChange({ ...form, materials: [...form.materials, { product_id: '', issued_quantity: '' }] })} type="button">
              <Plus size={14} /> Add another material
            </button>
          </>
        )}
        <div className="modal-actions">
          <button className="btn btn-light modal-cancel" onClick={onClose} type="button">Cancel</button>
          <button className="btn btn-primary brand-button" disabled={saving || (!issueTarget && !artists.some((artist) => artist.is_active)) || (Boolean(issueTarget) && !products.some((product) => product.product_type === 'silver' || product.product_type === 'gemstone'))} type="submit">
            {saving ? 'Saving…' : issueTarget ? 'Issue stock to artist' : 'Create pending job'}
          </button>
        </div>
      </form>
    </ModalShell>
  )
}
