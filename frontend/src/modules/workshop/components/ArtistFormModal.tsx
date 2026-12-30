import type { Dispatch, FormEventHandler, SetStateAction } from 'react'
import type { ArtistForm } from '../../../types'
import { FormField, ModalShell } from '../../../components/shared'

type Props = {
  form: ArtistForm
  onChange: Dispatch<SetStateAction<ArtistForm>>
  onClose: () => void
  onSubmit: FormEventHandler<HTMLFormElement>
  saving: boolean
  visible: boolean
}

export function ArtistFormModal({ form, onChange, onClose, onSubmit, saving, visible }: Props) {
  if (!visible) return null

  return (
    <ModalShell onClose={onClose} title="Add an artist">
      <form className="form-stack" onSubmit={onSubmit}>
        <FormField label="Artist name">
          <input autoComplete="name" className="form-control field-control" maxLength={255} onChange={(event) => onChange({ ...form, name: event.target.value })} required value={form.name} />
        </FormField>
        <div className="form-grid">
          <FormField label="Phone">
            <input autoComplete="tel" className="form-control field-control" maxLength={50} onChange={(event) => onChange({ ...form, phone: event.target.value })} type="tel" value={form.phone} />
          </FormField>
          <FormField label="Email">
            <input autoComplete="email" className="form-control field-control" maxLength={255} onChange={(event) => onChange({ ...form, email: event.target.value })} type="email" value={form.email} />
          </FormField>
        </div>
        <div className="modal-actions">
          <button className="btn btn-light modal-cancel" onClick={onClose} type="button">Cancel</button>
          <button className="btn btn-primary brand-button" disabled={saving} type="submit">{saving ? 'Saving…' : 'Add artist'}</button>
        </div>
      </form>
    </ModalShell>
  )
}
