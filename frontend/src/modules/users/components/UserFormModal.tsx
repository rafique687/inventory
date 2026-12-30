import type { Dispatch, FormEventHandler, SetStateAction } from 'react'
import { FormField, ModalShell } from '../../../components/shared'

export type UserForm = {
  name: string
  email: string
  password: string
  password_confirmation: string
}

type Props = {
  form: UserForm
  onChange: Dispatch<SetStateAction<UserForm>>
  onClose: () => void
  onSubmit: FormEventHandler<HTMLFormElement>
  saving: boolean
  visible: boolean
}

export function UserFormModal({ form, onChange, onClose, onSubmit, saving, visible }: Props) {
  if (!visible) return null

  return (
    <ModalShell onClose={onClose} title="Create a user account">
      <form className="form-stack" onSubmit={onSubmit}>
        <FormField label="Name">
          <input autoComplete="name" className="form-control field-control" maxLength={255} onChange={(event) => onChange({ ...form, name: event.target.value })} required value={form.name} />
        </FormField>
        <FormField label="Email address">
          <input autoComplete="email" className="form-control field-control" maxLength={255} onChange={(event) => onChange({ ...form, email: event.target.value })} required type="email" value={form.email} />
        </FormField>
        <div className="form-grid">
          <FormField label="Temporary password">
            <input autoComplete="new-password" className="form-control field-control" minLength={12} onChange={(event) => onChange({ ...form, password: event.target.value })} required type="password" value={form.password} />
          </FormField>
          <FormField label="Confirm password">
            <input autoComplete="new-password" className="form-control field-control" minLength={12} onChange={(event) => onChange({ ...form, password_confirmation: event.target.value })} required type="password" value={form.password_confirmation} />
          </FormField>
        </div>
        <span className="field-help">New accounts receive standard user access. Share the temporary password securely.</span>
        <div className="modal-actions">
          <button className="btn btn-light modal-cancel" onClick={onClose} type="button">Cancel</button>
          <button className="btn btn-primary brand-button" disabled={saving} type="submit">{saving ? 'Creating…' : 'Create user'}</button>
        </div>
      </form>
    </ModalShell>
  )
}
