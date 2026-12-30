import type { Dispatch, FormEventHandler, SetStateAction } from 'react'
import type { ArtistSilverAssignment } from '../../../types'
import { formatDate, formatStock, materialOutstanding } from '../../../utils'
import { FormField, ModalShell } from '../../../components/shared'

export type SilverAssignmentReconcileForm = {
  returned_quantity: string
  used_quantity: string
  waste_quantity: string
}

type Props = {
  assignment: ArtistSilverAssignment | null
  form: SilverAssignmentReconcileForm
  onChange: Dispatch<SetStateAction<SilverAssignmentReconcileForm>>
  onClose: () => void
  onSubmit: FormEventHandler<HTMLFormElement>
  saving: boolean
}

export function SilverAssignmentReconcileModal({ assignment, form, onChange, onClose, onSubmit, saving }: Props) {
  if (!assignment) return null

  return (
    <ModalShell onClose={onClose} title={`Reconcile silver for ${assignment.artist.name}`}>
      <p className="modal-intro">
        Issued {formatStock(assignment.issued_quantity, 'g')} on {formatDate(assignment.issue_date)}.
        Outstanding: {formatStock(materialOutstanding(assignment), 'g')}.
      </p>
      <form className="form-stack" onSubmit={onSubmit}>
        <div className="form-grid">
          <FormField label="Return Weight">
            <input className="form-control field-control" max={materialOutstanding(assignment)} min="0.001" onChange={(event) => onChange({ ...form, returned_quantity: event.target.value })} step="0.001" type="number" value={form.returned_quantity} />
          </FormField>
          <FormField label="Total Weight">
            <input className="form-control field-control" max={materialOutstanding(assignment)} min="0.001" onChange={(event) => onChange({ ...form, used_quantity: event.target.value })} step="0.001" type="number" value={form.used_quantity} />
          </FormField>
          <FormField label="Waste (g)">
            <input className="form-control field-control" max={materialOutstanding(assignment)} min="0.001" onChange={(event) => onChange({ ...form, waste_quantity: event.target.value })} step="0.001" type="number" value={form.waste_quantity} />
          </FormField>
        </div>
        <div className="modal-actions">
          <button className="btn btn-light modal-cancel" onClick={onClose} type="button">Cancel</button>
          <button className="btn btn-primary brand-button" disabled={saving} type="submit">{saving ? 'Saving…' : 'Save silver balance'}</button>
        </div>
      </form>
    </ModalShell>
  )
}
