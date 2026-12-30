import type { FormEvent } from 'react'
import { Building2, Check, Gem, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react'
import type { CompanySettings } from '../../types'
import { FormField } from '../../components/shared'

export function CompanyPage({
  company,
  form,
  onChange,
  onSave,
  saving,
}: {
  company: CompanySettings | null
  form: CompanySettings
  onChange: (value: CompanySettings) => void
  onSave: (event: FormEvent<HTMLFormElement>) => void
  saving: boolean
}) {
  return (
    <section className="module-page settings-page">
      <div className="page-heading-row">
        <div><div className="eyebrow"><span className="eyebrow-line" /> YOUR BUSINESS, YOUR DETAILS</div><h1>{'Company settings'}<span className="heading-period">.</span></h1><p>One place for the information that makes your studio yours.</p></div>
      </div>
      <div className="settings-layout">
        <form className="module-card settings-card" onSubmit={onSave}>
          <div className="settings-card-heading"><span className="settings-emblem"><Building2 size={20} /></span><div><h2>Company information</h2><p>Update your details whenever things change.</p></div></div>
          <div className="settings-fields">
            <FormField label="Company name"><input className="form-control field-control" maxLength={255} onChange={(event) => onChange({ ...form, company_name: event.target.value })} placeholder="Sobiz Designs" required value={form.company_name} /></FormField>
            <FormField label="Business address"><textarea className="form-control field-control address-control" maxLength={2000} onChange={(event) => onChange({ ...form, address: event.target.value })} placeholder="Street address, city, state, postal code" rows={3} value={form.address ?? ''} /></FormField>
            <div className="form-grid">
              <FormField label="Contact phone"><div className="input-with-icon"><Phone size={15} /><input autoComplete="tel" className="form-control field-control" maxLength={50} onChange={(event) => onChange({ ...form, contact_phone: event.target.value })} placeholder="+91 00000 00000" type="tel" value={form.contact_phone ?? ''} /></div></FormField>
              <FormField label="Contact email"><div className="input-with-icon"><Mail size={15} /><input autoComplete="email" className="form-control field-control" maxLength={255} onChange={(event) => onChange({ ...form, contact_email: event.target.value })} placeholder="hello@sobizdesigns.com" type="email" value={form.contact_email ?? ''} /></div></FormField>
            </div>
            <FormField label="GST number"><input className="form-control field-control gst-input" maxLength={32} onChange={(event) => onChange({ ...form, gst_number: event.target.value.toUpperCase() })} placeholder="Enter your GST registration number" value={form.gst_number ?? ''} /><span className="field-help">Your business GST registration. Leave blank if you are not registered.</span></FormField>
          </div>
          <div className="settings-actions"><span>Changes are saved to your company profile.</span><button className="btn btn-primary brand-button" disabled={saving || !company} type="submit">{saving ? 'Saving…' : <><Check size={15} /> Save company details</>}</button></div>
        </form>
        <aside className="settings-aside">
          <div className="settings-aside-card"><span className="settings-aside-icon"><ShieldCheck size={20} /></span><h3>One home for your details.</h3><p>Your company profile is stored separately so updates stay simple and all your business information stays together.</p></div>
          <div className="settings-preview-card"><span className="panel-kicker">YOUR BUSINESS CARD</span><div className="preview-mark"><Gem size={18} /> {form.company_name || 'Sobiz Designs'}</div>{form.address && <div className="preview-detail"><MapPin size={14} /><span>{form.address.split('\n')[0]}</span></div>}{form.contact_phone && <div className="preview-detail"><Phone size={14} /><span>{form.contact_phone}</span></div>}{form.contact_email && <div className="preview-detail"><Mail size={14} /><span>{form.contact_email}</span></div>}{form.gst_number && <div className="preview-gst">GSTIN <strong>{form.gst_number}</strong></div>}</div>
          {company && <span className="settings-saved-note"><Check size={13} /> Company profile is ready</span>}
        </aside>
      </div>
    </section>
  )
}

