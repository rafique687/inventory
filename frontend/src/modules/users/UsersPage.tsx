import { Plus, UserRound } from 'lucide-react'
import type { User } from '../../types'

export function UsersPage({
  currentUser,
  onAdd,
  onUpdate,
  users,
}: {
  currentUser: User
  onAdd: () => void
  onUpdate: (user: User, changes: Partial<Pick<User, 'role' | 'is_active'>>) => void
  users: User[]
}) {
  return (
    <section className="module-page">
      <div className="page-heading-row">
        <div><div className="eyebrow"><span className="eyebrow-line" /> ACCESS & TEAM</div><h1>{'User accounts'}<span className="heading-period">.</span></h1><p>Invite your team and decide who can administer company settings.</p></div>
        <button className="btn btn-primary brand-button add-button" onClick={onAdd} type="button"><Plus size={15} /> Create user</button>
      </div>
      <div className="module-card">
        <div className="table-toolbar"><div className="table-intro"><strong>Studio team</strong><span>{users.length} accounts · user accounts can access inventory and the artist workshop</span></div></div>
        <div className="table-responsive">
          <table className="table inventory-table user-table align-middle mb-0">
            <thead><tr><th>TEAM MEMBER</th><th>EMAIL</th><th>ACCESS ROLE</th><th>ACCOUNT</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
            <tbody>{users.map((target) => (
              <tr key={target.id}>
                <td><div className="product-cell"><span className="product-avatar"><UserRound size={16} /></span><strong>{target.name}</strong>{target.id === currentUser.id && <span className="you-pill">You</span>}</div></td>
                <td>{target.email}</td>
                <td>
                  <select aria-label={`Role for ${target.name}`} className="form-select user-role-select" disabled={target.id === currentUser.id} onChange={(event) => onUpdate(target, { role: event.target.value as User['role'] })} value={target.role}>
                    <option value="user">User</option><option value="admin">Administrator</option>
                  </select>
                </td>
                <td><span className={`artist-active-pill ${target.is_active ? 'artist-active' : 'artist-inactive'}`}>{target.is_active ? 'Active' : 'Inactive'}</span></td>
                <td><button className={`user-toggle-button${target.is_active ? ' user-disable-button' : ''}`} disabled={target.id === currentUser.id} onClick={() => onUpdate(target, { is_active: !target.is_active })} type="button">{target.is_active ? 'Disable' : 'Enable'}</button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        <div className="table-footer"><span>ONLY ADMINISTRATORS CAN CHANGE ACCOUNTS OR COMPANY SETTINGS</span><span><span className="secure-dot" /> Public registration is disabled</span></div>
      </div>
    </section>
  )
}

