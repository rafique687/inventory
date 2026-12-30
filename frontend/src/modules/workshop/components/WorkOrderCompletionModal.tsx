import type { Dispatch, FormEventHandler, SetStateAction } from 'react'
import type { ArtistWorkOrder } from '../../../types'
import { FormField, ModalShell } from '../../../components/shared'

type Props = {
  completedPieceCount: string
  completedDate: string
  onChange: Dispatch<SetStateAction<string>>
  onDateChange: Dispatch<SetStateAction<string>>
  onClose: () => void
  onSubmit: FormEventHandler<HTMLFormElement>
  order: ArtistWorkOrder | null
  saving: boolean
}

export function WorkOrderCompletionModal({ completedDate, completedPieceCount, onChange, onDateChange, onClose, onSubmit, order, saving }: Props) {
  if (!order) return null

  return (
    <ModalShell onClose={onClose} title="Receive completed items">
      <p className="modal-intro">
        <strong>{order.design_name}</strong> · {order.quantity_ordered} pieces ordered.
        Confirm the actual number of finished pieces received. Silver weight is recorded in the material reconciliation.
      </p>
      <form className="form-stack" onSubmit={onSubmit}>
        <FormField label="Finished items received (pieces)">
          <input
            autoFocus
            className="form-control field-control"
            max={order.quantity_ordered}
            min="1"
            onChange={(event) => onChange(event.target.value)}
            required
            type="number"
            value={completedPieceCount}
          />
        </FormField>
        <FormField label="Completion date">
          <input className="form-control field-control" onChange={(event) => onDateChange(event.target.value)} required type="date" value={completedDate} />
        </FormField>
        <span className="field-help">You must reconcile all silver as returned, included in the finished items, or wasted before closing this job.</span>
        <div className="modal-actions">
          <button className="btn btn-light modal-cancel" onClick={onClose} type="button">Cancel</button>
          <button className="btn btn-primary brand-button" disabled={saving} type="submit">{saving ? 'Saving…' : 'Confirm items received'}</button>
        </div>
      </form>
    </ModalShell>
  )
}
