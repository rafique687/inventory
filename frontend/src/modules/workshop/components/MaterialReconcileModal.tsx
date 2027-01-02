import type { Dispatch, FormEventHandler, SetStateAction } from 'react'
import type { ArtistMaterial, ArtistSilverAssignment, ArtistWorkOrder } from '../../../types'
import { formatStock, materialOutstanding } from '../../../utils'
import { FormField, ModalShell } from '../../../components/shared'

export type MaterialReconcileForm = {
  returned_quantity: string
  finished_weight: string
  returned_stone_weight: string
  silver_assignment_id: string
  next_status: '' | 'pending' | 'issued' | 'completed'
  quantity_completed: string
}

type Props = {
  form: MaterialReconcileForm
  onChange: Dispatch<SetStateAction<MaterialReconcileForm>>
  onClose: () => void
  onSubmit: FormEventHandler<HTMLFormElement>
  editing: boolean
  saving: boolean
  silverAssignments: ArtistSilverAssignment[]
  target: { order: ArtistWorkOrder; material: ArtistMaterial | null } | null
}

export function MaterialReconcileModal({ editing, form, onChange, onClose, onSubmit, saving, silverAssignments, target }: Props) {
  if (!target) return null

  const material = target.material
  const hasJobStone = Boolean(
    target.order.stone_product_id
    && target.order.materials.some((item) => item.product_id === target.order.stone_product_id),
  )
  const isSilver = material?.product.product_type === 'silver'
  const isJobStone = Boolean(material && target.order.stone_product_id === material.product_id)
  const orderSilverMaterialCount = target.order.materials.filter((material) => material.product.product_type === 'silver').length
  const workerSilverAssignments = silverAssignments.filter((assignment) =>
    assignment.artist.id === target.order.artist.id
      && (materialOutstanding(assignment) > 0 || String(assignment.id) === form.silver_assignment_id),
  )
  const canCalculateSilver = isSilver || orderSilverMaterialCount === 1 || workerSilverAssignments.length > 0
  const needsSilverAssignment = orderSilverMaterialCount === 0 || (!isSilver && orderSilverMaterialCount > 1)
  const selectedWorkerAssignment = workerSilverAssignments.some(
    (assignment) => String(assignment.id) === form.silver_assignment_id,
  )

  return (
    <ModalShell onClose={onClose} title={`${editing ? 'Update' : 'Reconcile'} ${material?.product.name ?? target.order.design_name}`}>
      <p className="modal-intro">
        Challan no: <strong className="reconcile-challan-number">{target.order.challan_number || '—'}</strong>.{' '}
        Originally issued: <strong>{formatStock(material?.issued_quantity ?? 0, material?.product.unit ?? 'g')}</strong>.
        Still with artist: <strong>{formatStock(material ? materialOutstanding(material) : 0, material?.product.unit ?? 'g')}</strong>.
      </p>
      {!material && <p className="field-help">This job has no material row. Select a silver assignment for this worker to reconcile the silver directly.</p>}
      <form className="form-stack" onSubmit={onSubmit}>
        <div className="form-grid">
          {isJobStone ? (
            <FormField label="Return Weight">
              <input className="form-control field-control" min={editing ? '0' : '0.001'} onChange={(event) => onChange({ ...form, returned_stone_weight: event.target.value })} step="0.001" type="number" value={form.returned_stone_weight} />
            </FormField>
          ) : (
            <FormField label="Return Weight">
              <input className="form-control field-control" min={editing ? '0' : '0.001'} onChange={(event) => onChange({ ...form, returned_quantity: event.target.value })} step="0.001" type="number" value={form.returned_quantity} />
            </FormField>
          )}
          <FormField label="Silver assigned to worker">
            {workerSilverAssignments.length > 0 ? (
              <select
                className="form-control field-control"
                disabled={editing}
                onChange={(event) => onChange({ ...form, silver_assignment_id: event.target.value })}
                required={needsSilverAssignment}
                value={form.silver_assignment_id}
              >
                <option value="">Select silver assigned to this worker</option>
                {workerSilverAssignments.map((assignment) => (
                  <option key={assignment.id} value={assignment.id}>
                    {assignment.product.name} · {formatStock(materialOutstanding(assignment), 'g')} available
                  </option>
                ))}
              </select>
            ) : (
              <input
                aria-label="Remaining silver assigned to worker"
                className="form-control field-control"
                readOnly
                value={formatStock(0, 'g')}
              />
            )}
          </FormField>
          <FormField label="Total Weight">
            <input className="form-control field-control" min="0.001" onChange={(event) => onChange({ ...form, finished_weight: event.target.value })} step="0.001" type="number" value={form.finished_weight} />
          </FormField>
        </div>
        <span className="field-help">
          {selectedWorkerAssignment
            ? hasJobStone
              ? 'Subtract stone weight from Total Weight. The difference is added to the selected silver product stock and the assignment returned quantity.'
              : 'Total Weight is recorded as silver used. The amount is added to the selected silver product stock and assignment returned quantity.'
            : needsSilverAssignment && workerSilverAssignments.length > 0
              ? `Select the worker silver assignment. ${hasJobStone ? 'Stone weight is subtracted from Total Weight before silver is returned.' : 'Total Weight is calculated as silver returned.'}`
            : canCalculateSilver && isJobStone
              ? 'Return Weight is added back to gemstone stock. Subtract stone weight from Total Weight to calculate silver returned.'
              : canCalculateSilver
                ? `${isSilver ? 'Return Weight is added back to silver stock.' : 'Return Weight is added back to this material’s stock.'} ${hasJobStone ? 'Subtract stone weight from Total Weight to calculate silver returned.' : 'Total Weight is used as silver weight.'}`
                : orderSilverMaterialCount > 1
                  ? 'Total Weight is the finished-item weight. Reconcile the silver material row that should receive calculated silver use.'
                  : 'Total Weight is the finished-item weight. Assign silver to this worker or include a silver material on the job before calculating silver used.'}
        </span>
        <div className="form-grid">
            <FormField label="Job status after reconciliation">
            <select
              className="form-select field-control"
              onChange={(event) => onChange({
                ...form,
                next_status: event.target.value as MaterialReconcileForm['next_status'],
                quantity_completed: event.target.value === 'completed'
                  ? (form.quantity_completed || String(target.order.quantity_ordered))
                  : form.quantity_completed,
              })}
              value={form.next_status}
            >
              <option value="">Keep current status</option>
              <option value="pending">Pending</option>
              <option value="issued">Reissue (mark as issued)</option>
              <option value="completed">Completed</option>
            </select>
            </FormField>
            {form.next_status === 'completed' && (
              <FormField label="Finished pieces received">
              <input
                className="form-control field-control"
                max={target.order.quantity_ordered}
                min="1"
                onChange={(event) => onChange({ ...form, quantity_completed: event.target.value })}
                required
                type="number"
                value={form.quantity_completed}
              />
              </FormField>
            )}
        </div>
        <span className="field-help">Reissue sets the job to Issued so work can start again. It does not issue additional stock.</span>
        <div className="modal-actions">
          <button className="btn btn-light modal-cancel" onClick={onClose} type="button">Cancel</button>
          <button className="btn btn-primary brand-button" disabled={saving || (!material && !form.silver_assignment_id)} type="submit">
            {saving ? 'Saving…' : editing ? 'Update reconciliation' : 'Save reconciliation'}
          </button>
        </div>
      </form>
    </ModalShell>
  )
}
