import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  CalendarDays,
  Gem,
  LogOut,
  Settings,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import { ApiError, api } from './api'
import './App.css'
import { emptyArtist, emptyOrder, emptyProduct, emptyWorkOrder, pages, statusLabels } from './constants'
import type { Artist, ArtistForm, ArtistLabourEntry, ArtistMaterial, ArtistSilverAssignment, ArtistSilverReport, ArtistWorkOrder, CompanySettings, Dashboard, Envelope, ManufacturingOrder, OrderForm, OrderStatus, Paginated, Product, ProductForm, SilverReceiptForm, StockMovement, User, Vendor, VendorJob, VendorOrder, WorkOrderForm, WorkOrderStatus, Page } from './types'
import { CompanyPage } from './modules/company/CompanyPage'
import { DashboardPage } from './modules/dashboard/DashboardPage'
import { InventoryPage } from './modules/inventory/InventoryPage'
import { ProductFormModal } from './modules/inventory/components/ProductFormModal'
import { SilverReceiptModal } from './modules/inventory/components/SilverReceiptModal'
import { ManufacturingPage } from './modules/manufacturing/ManufacturingPage'
import { ManufacturedItemsPage, type ManufacturedStockAction } from './modules/manufacturing/ManufacturedItemsPage'
import { ManufacturingOrderModal } from './modules/manufacturing/components/ManufacturingOrderModal'
import { VendorJobModal, type VendorJobForm } from './modules/manufacturing/components/VendorJobModal'
import { VendorPage, type VendorFormData, type VendorOrderFormData } from './modules/vendors/VendorPage'
import { SilverStockPage } from './modules/silver-stock/SilverStockPage'
import { WorkerSilverReportPage } from './modules/silver-stock/WorkerSilverReportPage'
import { StoneStockPage } from './modules/stone-stock/StoneStockPage'
import { UsersPage } from './modules/users/UsersPage'
import { UserFormModal } from './modules/users/components/UserFormModal'
import type { UserForm } from './modules/users/components/UserFormModal'
import { WorkshopPage } from './modules/workshop/WorkshopPage'
import { ArtistLabourPage } from './modules/workshop/ArtistLabourPage'
import { ArtistFormModal } from './modules/workshop/components/ArtistFormModal'
import { MaterialReconcileModal } from './modules/workshop/components/MaterialReconcileModal'
import type { MaterialReconcileForm } from './modules/workshop/components/MaterialReconcileModal'
import { SilverAssignmentModal } from './modules/workshop/components/SilverAssignmentModal'
import type { SilverAssignmentForm } from './modules/workshop/components/SilverAssignmentModal'
import { SilverAssignmentReconcileModal } from './modules/workshop/components/SilverAssignmentReconcileModal'
import type { SilverAssignmentReconcileForm } from './modules/workshop/components/SilverAssignmentReconcileModal'
import { WorkOrderCompletionModal } from './modules/workshop/components/WorkOrderCompletionModal'
import { WorkOrderModal } from './modules/workshop/components/WorkOrderModal'
import { LoginForm } from './modules/auth/LoginForm'
import { materialOutstanding } from './utils'
import { DiamondLoader } from './components/shared'

function errorText(error: unknown): string {
  if (error instanceof ApiError) {
    return Object.values(error.fieldErrors).flat()[0] ?? error.message
  }

  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

function dateInputValue(): string {
  const date = new Date()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function App() {
  const [token, setToken] = useState(() => sessionStorage.getItem('sobiz-token'))
  const [user, setUser] = useState<User | null>(null)
  const [page, setPage] = useState<Page>('dashboard')
  const [company, setCompany] = useState<CompanySettings | null>(null)
  const [companyForm, setCompanyForm] = useState<CompanySettings>({
    company_name: 'Sobiz Designs',
    address: '',
    contact_phone: '',
    contact_email: '',
    gst_number: '',
  })
  const [products, setProducts] = useState<Product[]>([])
  const [orders, setOrders] = useState<ManufacturingOrder[]>([])
  const [manufacturedItems, setManufacturedItems] = useState<ArtistWorkOrder[]>([])
  const [vendors, setVendors] = useState<Vendor[]>([])
  const [vendorJobs, setVendorJobs] = useState<VendorJob[]>([])
  const [vendorOrders, setVendorOrders] = useState<VendorOrder[]>([])
  const [artists, setArtists] = useState<Artist[]>([])
  const [artistWorkOrders, setArtistWorkOrders] = useState<ArtistWorkOrder[]>([])
  const [artistLabourEntries, setArtistLabourEntries] = useState<ArtistLabourEntry[]>([])
  const [labourChallans, setLabourChallans] = useState<string[]>([])
  const [labourForm, setLabourForm] = useState({ challan_number: '', labour_amount: '', payment_amount: '0', entry_date: dateInputValue(), notes: '' })
  const [artistSilverAssignments, setArtistSilverAssignments] = useState<ArtistSilverAssignment[]>([])
  const [artistReturnMovements, setArtistReturnMovements] = useState<StockMovement[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [stockMovements, setStockMovements] = useState<StockMovement[]>([])
  const [silverReportMovements, setSilverReportMovements] = useState<StockMovement[]>([])
  const [artistSilverReport, setArtistSilverReport] = useState<ArtistSilverReport | null>(null)
  const [stoneReportMovements, setStoneReportMovements] = useState<StockMovement[]>([])
  const [dashboard, setDashboard] = useState<Dashboard | null>(null)
  const [search, setSearch] = useState('')
  const [inventoryView, setInventoryView] = useState<'items' | 'activity'>('items')
  const [productFilter, setProductFilter] = useState('all')
  const [orderFilter, setOrderFilter] = useState('all')
  const [productModal, setProductModal] = useState<Product | null | false>(false)
  const [productForm, setProductForm] = useState<ProductForm>(emptyProduct)
  const [orderForm, setOrderForm] = useState<OrderForm>(emptyOrder)
  const [showOrderModal, setShowOrderModal] = useState(false)
  const [vendorOrderTarget, setVendorOrderTarget] = useState<ManufacturingOrder | null>(null)
  const [vendorJobForm, setVendorJobForm] = useState<VendorJobForm>({ vendor_id: '', quantity: '', sent_at: dateInputValue(), notes: '' })
  const [artistForm, setArtistForm] = useState<ArtistForm>(emptyArtist)
  const [showArtistModal, setShowArtistModal] = useState(false)
  const [workOrderForm, setWorkOrderForm] = useState<WorkOrderForm>(emptyWorkOrder)
  const [showWorkOrderModal, setShowWorkOrderModal] = useState(false)
  const [issueTarget, setIssueTarget] = useState<ArtistWorkOrder | null>(null)
  const [silverAssignmentForm, setSilverAssignmentForm] = useState<SilverAssignmentForm>({
    artist_id: '',
    product_id: '',
    issued_quantity: '',
    issue_date: dateInputValue(),
  })
  const [showSilverAssignmentModal, setShowSilverAssignmentModal] = useState(false)
  const [silverAssignmentTarget, setSilverAssignmentTarget] = useState<ArtistSilverAssignment | null>(null)
  const [silverAssignmentReconcileForm, setSilverAssignmentReconcileForm] = useState<SilverAssignmentReconcileForm>({
    returned_quantity: '',
    used_quantity: '',
    waste_quantity: '',
  })
  const [silverReceiptTarget, setSilverReceiptTarget] = useState<Product | null>(null)
  const [silverReceiptForm, setSilverReceiptForm] = useState<SilverReceiptForm>({ quantity: '', description: '' })
  const [reconcileTarget, setReconcileTarget] = useState<{ order: ArtistWorkOrder; material: ArtistMaterial | null } | null>(null)
  const [reconcileForm, setReconcileForm] = useState<MaterialReconcileForm>({
    returned_quantity: '',
    finished_weight: '',
    returned_stone_weight: '',
    silver_assignment_id: '',
    next_status: '',
    quantity_completed: '',
  })
  const [editingMaterialReconcile, setEditingMaterialReconcile] = useState(false)
  const [completionTarget, setCompletionTarget] = useState<ArtistWorkOrder | null>(null)
  const [completedPieceCount, setCompletedPieceCount] = useState('')
  const [completedDate, setCompletedDate] = useState(dateInputValue)
  const [userForm, setUserForm] = useState<UserForm>({ name: '', email: '', password: '', password_confirmation: '' })
  const [showUserModal, setShowUserModal] = useState(false)
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [loading, setLoading] = useState(() => Boolean(sessionStorage.getItem('sobiz-token')))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [todayLabel] = useState(() => new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date()))

  const loadWorkspace = useCallback(async (accessToken: string) => {
    const userResponse = await api<Envelope<User>>('/auth/user', accessToken)
    const isAdmin = userResponse.data.role === 'admin'
    const [dashboardResponse, productResponse, orderResponse, manufacturedItemsResponse, vendorResponse, vendorJobResponse, vendorOrderResponse, movementResponse, silverReportResponse, stoneReportResponse, artistResponse, workOrderResponse, silverAssignmentResponse, artistSilverReportResponse, labourResponse, returnMovementResponse, settingsResponse, usersResponse] =
      await Promise.all([
        api<Envelope<Dashboard>>('/dashboard', accessToken),
        api<Paginated<Product>>('/products?per_page=100', accessToken),
        api<Paginated<ManufacturingOrder>>('/manufacturing-orders?per_page=100', accessToken),
        api<Envelope<ArtistWorkOrder[]>>('/artist-manufactured-items', accessToken),
        api<Paginated<Vendor>>('/vendors?per_page=100', accessToken),
        api<Paginated<VendorJob>>('/vendor-jobs?per_page=100', accessToken),
        api<Paginated<VendorOrder>>('/vendor-orders?per_page=100', accessToken),
        api<Paginated<StockMovement>>('/stock-movements?pagination=cursor', accessToken),
        api<Paginated<StockMovement>>('/stock-movements?product_type=silver&per_page=100&pagination=cursor', accessToken),
        api<Paginated<StockMovement>>('/stock-movements?product_type=gemstone&per_page=100&pagination=cursor', accessToken),
        api<Paginated<Artist>>('/artists?per_page=100', accessToken),
        api<Paginated<ArtistWorkOrder>>('/artist-work-orders?per_page=100', accessToken),
        api<Paginated<ArtistSilverAssignment>>('/artist-silver-assignments?per_page=100', accessToken),
        api<Envelope<ArtistSilverReport>>('/artist-silver-report', accessToken),
        api<Envelope<{ entries: ArtistLabourEntry[]; challans: string[] }>>('/artist-labour', accessToken),
        api<Paginated<StockMovement>>('/stock-movements?movement_type=artist_return&per_page=100&pagination=cursor', accessToken),
        isAdmin ? api<Envelope<CompanySettings>>('/company-settings', accessToken) : Promise.resolve(null),
        isAdmin ? api<Paginated<User>>('/users?per_page=100', accessToken) : Promise.resolve(null),
      ])

    setDashboard(dashboardResponse.data)
    setProducts(productResponse.data)
    setOrders(orderResponse.data)
    setManufacturedItems(manufacturedItemsResponse.data)
    setVendors(vendorResponse.data)
    setVendorJobs(vendorJobResponse.data)
    setVendorOrders(vendorOrderResponse.data)
    setStockMovements(movementResponse.data)
    setSilverReportMovements(silverReportResponse.data)
    setStoneReportMovements(stoneReportResponse.data)
    setArtists(artistResponse.data)
    setArtistWorkOrders(workOrderResponse.data)
    setArtistSilverAssignments(silverAssignmentResponse.data)
    setArtistSilverReport(artistSilverReportResponse.data)
    setArtistLabourEntries(labourResponse.data.entries)
    setLabourChallans(labourResponse.data.challans)
    setArtistReturnMovements(returnMovementResponse.data)
    setUsers(usersResponse?.data ?? [])
    if (settingsResponse) {
      setCompany(settingsResponse.data)
      setCompanyForm({
        company_name: settingsResponse.data.company_name,
        address: settingsResponse.data.address ?? '',
        contact_phone: settingsResponse.data.contact_phone ?? '',
        contact_email: settingsResponse.data.contact_email ?? '',
        gst_number: settingsResponse.data.gst_number ?? '',
      })
    } else {
      setCompany(null)
    }
    setUser(userResponse.data)
    if (!isAdmin) setPage((current) => current === 'company' || current === 'users' ? 'dashboard' : current)
  }, [])

  useEffect(() => {
    if (!token) return

    let active = true
    const timer = window.setTimeout(() => {
      void loadWorkspace(token)
        .catch((cause: unknown) => {
          if (!active) return
          if (cause instanceof ApiError && cause.status === 401) {
            sessionStorage.removeItem('sobiz-token')
            setToken(null)
            setUser(null)
          } else {
            setError(errorText(cause))
          }
        })
        .finally(() => {
          if (active) setLoading(false)
        })
    }, 0)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [loadWorkspace, token])

  const visibleProducts = useMemo(() => {
    const term = search.trim().toLowerCase()

    return products.filter((product) => {
      const matchesSearch =
        !term ||
        product.name.toLowerCase().includes(term) ||
        product.sku.toLowerCase().includes(term) ||
        (product.stone_name ?? '').toLowerCase().includes(term)

      return matchesSearch && (productFilter === 'all' || product.product_type === productFilter)
    })
  }, [products, productFilter, search])

  const visibleOrders = useMemo(() => {
    const term = search.trim().toLowerCase()

    return orders.filter((order) => {
      const matchesSearch =
        !term ||
        order.order_number.toLowerCase().includes(term) ||
        order.product_name.toLowerCase().includes(term)

      return matchesSearch && (orderFilter === 'all' || order.status === orderFilter)
    })
  }, [orders, orderFilter, search])

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')

    try {
      const response = await api<Envelope<{ token: string }>>('/auth/login', null, {
        method: 'POST',
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      })
      sessionStorage.setItem('sobiz-token', response.data.token)
      setLoading(true)
      setToken(response.data.token)
      setLoginPassword('')
    } catch (cause) {
      setError(errorText(cause))
    } finally {
      setSaving(false)
    }
  }

  async function handleLogout() {
    if (token) {
      try {
        await api('/auth/logout', token, { method: 'POST' })
      } catch (cause) {
        if (!(cause instanceof ApiError && cause.status === 401)) {
          setError(errorText(cause))
          return
        }
      }
    }

    sessionStorage.removeItem('sobiz-token')
    setToken(null)
    setUser(null)
  }

  async function refreshWorkspace(successMessage?: string) {
    if (!token) return

    try {
      await loadWorkspace(token)
      if (successMessage) setNotice(successMessage)
      setError('')
    } catch (cause) {
      setError(errorText(cause))
    }
  }

  async function handleCompanySave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token) return

    setSaving(true)
    setError('')
    setNotice('')

    try {
      const response = await api<Envelope<CompanySettings>>('/company-settings', token, {
        method: 'PUT',
        body: JSON.stringify(companyForm),
      })
      setCompany(response.data)
      setCompanyForm({
        company_name: response.data.company_name,
        address: response.data.address ?? '',
        contact_phone: response.data.contact_phone ?? '',
        contact_email: response.data.contact_email ?? '',
        gst_number: response.data.gst_number ?? '',
      })
      setNotice('Company information saved successfully.')
    } catch (cause) {
      setError(errorText(cause))
    } finally {
      setSaving(false)
    }
  }

  async function handleProductSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token || productModal === false) return

    const payload = {
      ...productForm,
      quantity: Number(productForm.quantity),
      low_stock_threshold: Number(productForm.low_stock_threshold),
      unit_cost: Number(productForm.unit_cost),
      purity: productForm.purity ? Number(productForm.purity) : null,
      stone_name: productForm.stone_name || null,
      stone_shape: productForm.stone_shape || null,
    }

    setSaving(true)
    setError('')

    try {
      await api(
        productModal ? `/products/${productModal.id}` : '/products',
        token,
        {
          method: productModal ? 'PUT' : 'POST',
          body: JSON.stringify(payload),
        },
      )
      setProductModal(false)
      setProductForm(emptyProduct)
      await refreshWorkspace(productModal ? 'Inventory item updated.' : 'Inventory item added.')
    } catch (cause) {
      setError(errorText(cause))
    } finally {
      setSaving(false)
    }
  }

  async function handleProductDelete(product: Product) {
    if (!token || !window.confirm(`Delete ${product.name} from your inventory?`)) return

    setError('')

    try {
      await api(`/products/${product.id}`, token, { method: 'DELETE' })
      await refreshWorkspace('Inventory item deleted.')
    } catch (cause) {
      setError(errorText(cause))
    }
  }

  async function handleOrderSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token) return

    setSaving(true)
    setError('')

    try {
      await api('/manufacturing-orders', token, {
        method: 'POST',
        body: JSON.stringify({
          ...orderForm,
          product_id: orderForm.product_id ? Number(orderForm.product_id) : null,
          silver_product_id: orderForm.silver_product_id ? Number(orderForm.silver_product_id) : null,
          gemstone_product_id: orderForm.gemstone_product_id ? Number(orderForm.gemstone_product_id) : null,
          quantity: Number(orderForm.quantity),
          silver_weight: orderForm.silver_weight ? Number(orderForm.silver_weight) : null,
          gemstone_weight: orderForm.gemstone_weight ? Number(orderForm.gemstone_weight) : null,
          due_date: orderForm.due_date || null,
        }),
      })
      setShowOrderModal(false)
      setOrderForm(emptyOrder)
      await refreshWorkspace('Manufacturing order created.')
    } catch (cause) {
      setError(errorText(cause))
    } finally {
      setSaving(false)
    }
  }

  async function changeOrderStatus(order: ManufacturingOrder, status: OrderStatus) {
    if (!token) return

    setError('')

    try {
      await api(`/manufacturing-orders/${order.id}`, token, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
      await refreshWorkspace(`Order ${order.order_number} marked ${statusLabels[status].toLowerCase()}.`)
    } catch (cause) {
      setError(errorText(cause))
    }
  }

  async function handleManufacturedStockAdjustment(
    orderId: number,
    action: ManufacturedStockAction,
    quantity?: number,
  ) {
    if (!token) return

    setSaving(true)
    setError('')
    try {
      await api(`/artist-work-orders/${orderId}/finished-stock`, token, {
        method: 'POST',
        body: JSON.stringify({ action, ...(quantity === undefined ? {} : { quantity }) }),
      })
      const message = {
        increase: 'Manufactured item stock increased.',
        decrease: 'Manufactured item stock decreased.',
        sold_out: 'Manufactured item marked sold out.',
        in_stock: 'Manufactured item marked in stock.',
      }[action]
      await refreshWorkspace(message)
    } catch (cause) {
      setError(errorText(cause))
    } finally {
      setSaving(false)
    }
  }

  function openVendorJob(order: ManufacturingOrder) {
    setVendorJobForm({
      vendor_id: '',
      quantity: String(Math.min(order.quantity, Math.floor(Number(order.product?.quantity ?? 0)))),
      sent_at: dateInputValue(),
      notes: '',
    })
    setVendorOrderTarget(order)
  }

  async function handleVendorJobSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token || !vendorOrderTarget) return

    setSaving(true)
    setError('')
    try {
      await api('/vendor-jobs', token, {
        method: 'POST',
        body: JSON.stringify({
          vendor_id: Number(vendorJobForm.vendor_id),
          manufacturing_order_id: vendorOrderTarget.id,
          quantity: Number(vendorJobForm.quantity),
          sent_at: vendorJobForm.sent_at,
          notes: vendorJobForm.notes || null,
        }),
      })
      setVendorOrderTarget(null)
      await refreshWorkspace('Finished item sent to vendor; stock has been deducted.')
    } catch (cause) {
      setError(errorText(cause))
    } finally {
      setSaving(false)
    }
  }

  async function handleVendorReturn(job: VendorJob, quantity: number): Promise<boolean> {
    if (!token) return false
    setSaving(true)
    setError('')
    try {
      await api(`/vendor-jobs/${job.id}/receive`, token, {
        method: 'POST',
        body: JSON.stringify({ quantity }),
      })
      await refreshWorkspace(`${quantity} finished pieces returned from ${job.vendor.name} and added back to stock.`)
      return true
    } catch (cause) {
      setError(errorText(cause))
      return false
    } finally {
      setSaving(false)
    }
  }

  async function handleVendorSave(form: VendorFormData): Promise<boolean> {
    if (!token) return false
    setSaving(true)
    setError('')
    try {
      await api('/vendors', token, { method: 'POST', body: JSON.stringify(form) })
      await refreshWorkspace('Vendor added to the directory.')
      return true
    } catch (cause) {
      setError(errorText(cause))
      return false
    } finally {
      setSaving(false)
    }
  }

  async function handleVendorOrderSave(form: VendorOrderFormData): Promise<boolean> {
    if (!token) return false
    setSaving(true)
    setError('')
    try {
      await api('/vendor-orders', token, {
        method: 'POST',
        body: JSON.stringify({
          vendor_id: Number(form.vendor_id),
          sku_name: form.sku_name,
          quantity_ordered: Number(form.quantity_ordered),
          due_date: form.due_date || null,
          notes: form.notes || null,
        }),
      })
      await refreshWorkspace('Incoming vendor order recorded and available for artist jobs.')
      return true
    } catch (cause) {
      setError(errorText(cause))
      return false
    } finally {
      setSaving(false)
    }
  }

  async function handleVendorToggle(vendor: Vendor) {
    if (!token) return
    setSaving(true)
    setError('')
    try {
      await api(`/vendors/${vendor.id}`, token, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: !vendor.is_active }),
      })
      await refreshWorkspace(`${vendor.name} ${vendor.is_active ? 'deactivated' : 'activated'}.`)
    } catch (cause) {
      setError(errorText(cause))
    } finally {
      setSaving(false)
    }
  }

  async function handleArtistSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token) return

    setSaving(true)
    setError('')
    try {
      await api('/artists', token, {
        method: 'POST',
        body: JSON.stringify({
          name: artistForm.name,
          phone: artistForm.phone || null,
          email: artistForm.email || null,
        }),
      })
      setShowArtistModal(false)
      setArtistForm(emptyArtist)
      await refreshWorkspace('Artist added to your workshop.')
    } catch (cause) {
      setError(errorText(cause))
    } finally {
      setSaving(false)
    }
  }

  async function handleLabourSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token) return

    setSaving(true)
    setError('')
    try {
      await api('/artist-labour', token, {
        method: 'POST',
        body: JSON.stringify({
          challan_number: labourForm.challan_number,
          labour_amount: Number(labourForm.labour_amount),
          payment_amount: Number(labourForm.payment_amount || 0),
          entry_date: labourForm.entry_date,
          notes: labourForm.notes || null,
        }),
      })
      setLabourForm({ challan_number: '', labour_amount: '', payment_amount: '0', entry_date: dateInputValue(), notes: '' })
      await refreshWorkspace('Labour entry saved.')
    } catch (cause) {
      setError(errorText(cause))
    } finally {
      setSaving(false)
    }
  }

  async function handleWorkOrderSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token) return

    const materials = workOrderForm.materials.map((material) => ({
      product_id: Number(material.product_id),
      issued_quantity: Number(material.issued_quantity),
    }))

    if (issueTarget && materials.some((material) => !material.product_id || !material.issued_quantity)) {
      setError('Choose a silver or gemstone item and enter its issue quantity for every material row.')
      return
    }

    const payload = issueTarget
      ? { materials }
      : {
          artist_id: Number(workOrderForm.artist_id),
          design_name: workOrderForm.design_name,
          challan_number: workOrderForm.challan_number.trim(),
          vendor_order_id: workOrderForm.vendor_order_id ? Number(workOrderForm.vendor_order_id) : null,
          stone_product_id: workOrderForm.stone_product_id
            ? Number(workOrderForm.stone_product_id)
            : null,
          stone_size: workOrderForm.stone_size || null,
          item_shape: workOrderForm.item_shape || null,
          stone_weight: workOrderForm.stone_weight
            ? Number(workOrderForm.stone_weight)
            : null,
          quantity_ordered: Number(workOrderForm.quantity_ordered),
          due_date: workOrderForm.due_date || null,
        }

    setSaving(true)
    setError('')
    try {
      await api(
        issueTarget ? `/artist-work-orders/${issueTarget.id}/issue` : '/artist-work-orders',
        token,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
      )
      setShowWorkOrderModal(false)
      setWorkOrderForm(emptyWorkOrder)
      const notice = issueTarget
        ? 'Materials issued and recorded in stock history.'
        : workOrderForm.stone_product_id && Number(workOrderForm.stone_weight) > 0
          ? 'Pending artist job created; gemstone stock deducted.'
          : workOrderForm.stone_product_id
            ? 'Pending artist job created; no gemstone stock deducted.'
            : 'Pending artist work order created.'
      setIssueTarget(null)
      await refreshWorkspace(notice)
    } catch (cause) {
      setError(errorText(cause))
    } finally {
      setSaving(false)
    }
  }

  async function handleSilverStockReceipt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token || !silverReceiptTarget) return

    setSaving(true)
    setError('')
    try {
      await api(`/products/${silverReceiptTarget.id}/receipts`, token, {
        method: 'POST',
        body: JSON.stringify({
          quantity: Number(silverReceiptForm.quantity),
          description: silverReceiptForm.description || null,
        }),
      })
      const receivedName = silverReceiptTarget.name
      setSilverReceiptTarget(null)
      setSilverReceiptForm({ quantity: '', description: '' })
      await refreshWorkspace(`${silverReceiptTarget.product_type === 'gemstone' ? 'Stone' : 'Silver'} stock received for ${receivedName}.`)
    } catch (cause) {
      setError(errorText(cause))
    } finally {
      setSaving(false)
    }
  }

  async function handleSilverAssignmentSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token) return

    setSaving(true)
    setError('')
    try {
      const response = await api<Envelope<ArtistSilverAssignment>>('/artist-silver-assignments', token, {
        method: 'POST',
        body: JSON.stringify({
          artist_id: Number(silverAssignmentForm.artist_id),
          product_id: Number(silverAssignmentForm.product_id),
          issued_quantity: Number(silverAssignmentForm.issued_quantity),
          issue_date: silverAssignmentForm.issue_date,
        }),
      })
      setShowSilverAssignmentModal(false)
      setSilverAssignmentForm({
        artist_id: '',
        product_id: '',
        issued_quantity: '',
        issue_date: dateInputValue(),
      })
      await refreshWorkspace(`Silver issued to ${response.data.artist.name}.`)
    } catch (cause) {
      setError(errorText(cause))
    } finally {
      setSaving(false)
    }
  }

  async function handleSilverAssignmentReconcile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token || !silverAssignmentTarget) return

    const payload = {
      ...(silverAssignmentReconcileForm.returned_quantity
        ? { returned_quantity: Number(silverAssignmentReconcileForm.returned_quantity) }
        : {}),
      ...(silverAssignmentReconcileForm.used_quantity
        ? { used_quantity: Number(silverAssignmentReconcileForm.used_quantity) }
        : {}),
      ...(silverAssignmentReconcileForm.waste_quantity
        ? { waste_quantity: Number(silverAssignmentReconcileForm.waste_quantity) }
        : {}),
    }

    if (Object.keys(payload).length === 0) {
      setError('Enter a returned, used, or wasted silver weight.')
      return
    }

    if (!window.confirm(`Confirm silver reconciliation for ${silverAssignmentTarget.artist.name}?`)) return

    setSaving(true)
    setError('')
    try {
      await api(`/artist-silver-assignments/${silverAssignmentTarget.id}/reconcile`, token, {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      const artistName = silverAssignmentTarget.artist.name
      setSilverAssignmentTarget(null)
      setSilverAssignmentReconcileForm({ returned_quantity: '', used_quantity: '', waste_quantity: '' })
      await refreshWorkspace(`Silver balance updated for ${artistName}.`)
    } catch (cause) {
      setError(errorText(cause))
    } finally {
      setSaving(false)
    }
  }

  async function changeArtistWorkOrderStatus(order: ArtistWorkOrder, status: WorkOrderStatus) {
    if (!token) return

    if (status === 'completed') {
      setCompletedPieceCount('')
      setCompletedDate(dateInputValue())
      setCompletionTarget(order)
      return
    }

    setError('')
    try {
      await api(`/artist-work-orders/${order.id}`, token, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
      await refreshWorkspace('Artist work started.')
    } catch (cause) {
      setError(errorText(cause))
    }
  }

  async function handleArtistWorkOrderCompletion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token || !completionTarget) return

    setSaving(true)
    setError('')
    try {
      await api(`/artist-work-orders/${completionTarget.id}`, token, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'completed',
          quantity_completed: Number(completedPieceCount),
          completed_at: completedDate,
        }),
      })
      const completedDesign = completionTarget.design_name
      setCompletionTarget(null)
      setCompletedPieceCount('')
      setCompletedDate(dateInputValue())
      await refreshWorkspace(`${completedDesign} marked complete.`)
    } catch (cause) {
      setError(errorText(cause))
    } finally {
      setSaving(false)
    }
  }

  async function handleMaterialReconcile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token || !reconcileTarget) return

    const payload = Object.fromEntries(
      Object.entries(reconcileForm)
        .filter(([key, value]) => !['next_status', 'quantity_completed'].includes(key) && value !== '' && (key !== 'silver_assignment_id' || reconcileForm.finished_weight !== ''))
        .map(([key, value]) => [key, Number(value)]),
    )
    if (Object.keys(payload).length === 0) {
      setError('Enter an amount to record as returned, used, or wasted.')
      return
    }
    if (reconcileForm.next_status) {
      Object.assign(payload, {
        status: reconcileForm.next_status,
        ...(reconcileForm.next_status === 'completed'
          ? { quantity_completed: Number(reconcileForm.quantity_completed) }
          : {}),
      })
    }

    const material = reconcileTarget.material
    const assignment = !material
      ? artistSilverAssignments.find((item) => String(item.id) === reconcileForm.silver_assignment_id)
      : null
    if (!material && !assignment) {
      setError('Select a silver assignment for this worker before saving reconciliation.')
      return
    }

    const confirmationName = material?.product.name ?? assignment?.product.name ?? reconcileTarget.order.design_name
    if (!window.confirm(`${editingMaterialReconcile ? 'Update' : 'Save'} reconciliation for ${confirmationName} on ${reconcileTarget.order.order_number}?`)) return

    setSaving(true)
    setError('')
    try {
      if (material) {
        await api(
          `/artist-work-orders/${reconcileTarget.order.id}/materials/${material.id}/reconcile`,
          token,
          { method: editingMaterialReconcile ? 'PUT' : 'POST', body: JSON.stringify(payload) },
        )
      } else if (assignment) {
        const assignmentPayload = {
          ...(reconcileForm.returned_quantity ? { returned_quantity: Number(reconcileForm.returned_quantity) } : {}),
          ...(reconcileForm.finished_weight ? { used_quantity: Number(reconcileForm.finished_weight) } : {}),
        }
        await api(`/artist-silver-assignments/${assignment.id}/reconcile`, token, {
          method: 'POST',
          body: JSON.stringify(assignmentPayload),
        })
        if (reconcileForm.next_status) {
          await api(`/artist-work-orders/${reconcileTarget.order.id}`, token, {
            method: 'PATCH',
            body: JSON.stringify({
              status: reconcileForm.next_status,
              ...(reconcileForm.next_status === 'completed'
                ? { quantity_completed: Number(reconcileForm.quantity_completed) }
                : {}),
            }),
          })
        }
      }
      setReconcileTarget(null)
      setEditingMaterialReconcile(false)
      setReconcileForm({
        returned_quantity: '',
        finished_weight: '',
        returned_stone_weight: '',
        silver_assignment_id: '',
        next_status: '',
        quantity_completed: '',
      })
      await refreshWorkspace(reconcileForm.next_status
        ? `Material reconciliation saved; job status changed to ${reconcileForm.next_status === 'issued' ? 'reissued' : reconcileForm.next_status}.`
        : editingMaterialReconcile ? 'Material reconciliation updated.' : 'Material reconciliation saved to stock history.')
    } catch (cause) {
      setError(errorText(cause))
    } finally {
      setSaving(false)
    }
  }

  async function handleUserSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token) return

    setSaving(true)
    setError('')
    try {
      await api('/users', token, {
        method: 'POST',
        body: JSON.stringify(userForm),
      })
      setShowUserModal(false)
      setUserForm({ name: '', email: '', password: '', password_confirmation: '' })
      await refreshWorkspace('User account created.')
    } catch (cause) {
      setError(errorText(cause))
    } finally {
      setSaving(false)
    }
  }

  async function handleUserUpdate(target: User, changes: Partial<Pick<User, 'role' | 'is_active'>>) {
    if (!token) return
    setError('')
    try {
      await api(`/users/${target.id}`, token, {
        method: 'PATCH',
        body: JSON.stringify(changes),
      })
      await refreshWorkspace('User access updated.')
    } catch (cause) {
      setError(errorText(cause))
    }
  }

  function showProductModal(product?: Product) {
    setProductForm(
      product
        ? {
            sku: product.sku,
            name: product.name,
            product_type: product.product_type,
            unit: product.unit,
            quantity: product.quantity,
            low_stock_threshold: product.low_stock_threshold,
            purity: product.purity ?? '',
            stone_name: product.stone_name ?? '',
            stone_shape: product.stone_shape ?? '',
            unit_cost: product.unit_cost,
          }
        : emptyProduct,
    )
    setProductModal(product ?? null)
    setError('')
  }

  if (!token) {
    return <LoginForm email={loginEmail} error={error} onEmailChange={setLoginEmail} onPasswordChange={setLoginPassword} onSubmit={handleLogin} password={loginPassword} saving={saving} />
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a aria-label="Sobiz Designs home" className="brand-lockup" href="#" onClick={(event) => { event.preventDefault(); setPage('dashboard') }}>
          <span className="brand-mark"><Gem size={19} strokeWidth={1.8} /></span>
          <span>
            <span className="brand-title">SOBIZ DESIGNS</span>
            <span className="brand-caption">JEWELLERY STUDIO</span>
          </span>
        </a>

        <div className="nav-section-label">WORKSPACE</div>
        <nav aria-label="Main navigation" className="sidebar-nav">
          {pages.map(({ id, label, icon: Icon }) => (
            <button
              aria-label={label}
              aria-current={page === id ? 'page' : undefined}
              className={`nav-link-item${page === id ? ' active' : ''}`}
              key={id}
              onClick={() => { setPage(id); setSearch(''); setError(''); setNotice(''); if (id === 'inventory') setInventoryView('items'); if (id === 'manufacturing') setOrderFilter('all') }}
              type="button"
            >
              <Icon size={17} strokeWidth={1.8} />
              <span>{label}</span>
              {id === 'manufacturing' && dashboard && dashboard.active_orders > 0 && (
                <span className="nav-count">{dashboard.active_orders}</span>
              )}
              {id === 'workshop' && dashboard && dashboard.active_artist_work_orders > 0 && (
                <span className="nav-count">{dashboard.active_artist_work_orders}</span>
              )}
            </button>
          ))}
        </nav>

        {user?.role === 'admin' && (
          <nav aria-label="Administration" className="sidebar-nav admin-nav">
            <div className="nav-section-label">ADMINISTRATION</div>
            <button aria-current={page === 'users' ? 'page' : undefined} className={`nav-link-item${page === 'users' ? ' active' : ''}`} onClick={() => { setPage('users'); setError(''); setNotice('') }} type="button">
              <Users size={17} strokeWidth={1.8} /><span>User accounts</span>
            </button>
          </nav>
        )}

        <div className="sidebar-spacer" />
        <div className="studio-card">
          <span className="studio-card-icon"><Sparkles size={16} /></span>
          <div>
            <strong>Your studio, your story.</strong>
            <span>Crafted for the details.</span>
          </div>
        </div>
        {user?.role === 'admin' && (
          <button
            aria-label="Company settings"
            className={`nav-link-item settings-link${page === 'company' ? ' active' : ''}`}
            onClick={() => { setPage('company'); setError(''); setNotice('') }}
            type="button"
          >
            <Settings size={17} strokeWidth={1.8} />
            <span>Company settings</span>
          </button>
        )}
        <div className="sidebar-user">
          <span className="user-avatar">{(user?.name ?? 'S').trim().slice(0, 1).toUpperCase()}</span>
          <div className="user-details">
            <strong>{user?.name ?? 'Studio administrator'}</strong>
            <span>{user?.role === 'admin' ? 'Administrator' : 'Studio user'}</span>
          </div>
          <button aria-label="Sign out" className="logout-button" onClick={handleLogout} title="Sign out" type="button">
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div className="breadcrumb"><span>Studio</span><span className="breadcrumb-divider">/</span><strong>{page === 'company' ? 'Company settings' : page === 'dashboard' ? 'Overview' : page === 'users' ? 'User accounts' : pages.find((item) => item.id === page)?.label ?? page}</strong></div>
          <div className="topbar-right">
            <div className="today-label"><CalendarDays size={15} /><span>{todayLabel}</span></div>
            <span aria-label="Signed in securely" className="secure-indicator"><span className="secure-dot" /> Workspace secure</span>
          </div>
        </header>

        <div className="workspace-content">
          {(error || notice) && (
            <div aria-live="polite" className={`workspace-alert alert ${error ? 'alert-danger' : 'alert-success'}`} role="status">
              <span>{error || notice}</span>
              <button aria-label="Dismiss notification" onClick={() => { setError(''); setNotice('') }} type="button"><X size={15} /></button>
            </div>
          )}

          {loading && !dashboard && <div className="loading-panel"><DiamondLoader label="Loading studio" /> Opening your studio…</div>}
          {saving && <div aria-live="polite" className="operation-loader"><div className="operation-loader-card"><DiamondLoader label="Saving changes" size={18} /><span>Saving changes…</span></div></div>}

          {!loading && page === 'dashboard' && (
            <DashboardPage
              company={company}
              dashboard={dashboard}
              onOpenInventory={() => setPage('inventory')}
              onOpenManufacturing={() => { setOrderFilter('all'); setPage('manufacturing') }}
              onOpenWorkshop={() => setPage('workshop')}
            />
          )}

          {!loading && page === 'inventory' && (
            <InventoryPage
              filter={productFilter}
              movements={stockMovements}
              onViewChange={setInventoryView}
              onAdd={() => showProductModal()}
              onDelete={handleProductDelete}
              onEdit={showProductModal}
              onFilterChange={setProductFilter}
              onReceiveStock={(product) => {
                setSilverReceiptForm({ quantity: '', description: '' })
                setSilverReceiptTarget(product)
              }}
              onSearch={setSearch}
              products={visibleProducts}
              search={search}
              view={inventoryView}
            />
          )}

          {!loading && page === 'silver-stock' && (
            <SilverStockPage
              onAddItem={() => showProductModal()}
              onReceiveStock={(product) => {
                setSilverReceiptForm({ quantity: '', description: '' })
                setSilverReceiptTarget(product)
              }}
              products={products.filter((product) => product.product_type === 'silver')}
              silverIssued={dashboard?.silver_issued_to_artists_grams ?? 0}
              silverOnHand={dashboard?.silver_stock_grams ?? 0}
              silverOutstanding={dashboard?.silver_held_by_artists_grams ?? 0}
              silverReturned={dashboard?.silver_returned_by_artists_grams ?? 0}
              silverUsed={dashboard?.silver_used_by_artists_grams ?? 0}
              silverWaste={dashboard?.silver_wasted_by_artists_grams ?? 0}
              movements={silverReportMovements}
            />
          )}

          {!loading && page === 'worker-silver-report' && (
            <WorkerSilverReportPage report={artistSilverReport} />
          )}

          {!loading && page === 'artist-labour' && (
            <ArtistLabourPage
              challans={labourChallans}
              entries={artistLabourEntries}
              form={labourForm}
              onChange={setLabourForm}
              onSubmit={handleLabourSave}
              saving={saving}
            />
          )}

          {!loading && page === 'stone-stock' && (
            <StoneStockPage
              onAddItem={() => {
                setProductForm({ ...emptyProduct, product_type: 'gemstone', unit: 'ct' })
                setProductModal(null)
              }}
              onReceiveStock={(product) => {
                setSilverReceiptForm({ quantity: '', description: '' })
                setSilverReceiptTarget(product)
              }}
              products={products.filter((product) => product.product_type === 'gemstone')}
              issued={dashboard?.gemstones_issued_to_artists_carats ?? 0}
              onHand={dashboard?.gemstone_stock_carats ?? 0}
              outstanding={dashboard?.gemstones_held_by_artists_carats ?? 0}
              returned={dashboard?.gemstones_returned_by_artists_carats ?? 0}
              used={dashboard?.gemstones_used_by_artists_carats ?? 0}
              waste={dashboard?.gemstones_wasted_by_artists_carats ?? 0}
              movements={stoneReportMovements}
            />
          )}

          {!loading && page === 'manufacturing' && (
            <ManufacturingPage
              filter={orderFilter}
              onAdd={() => { setOrderForm(emptyOrder); setShowOrderModal(true) }}
              onFilterChange={setOrderFilter}
              onSearch={setSearch}
              onSendToVendor={openVendorJob}
              onStatusChange={changeOrderStatus}
              orders={visibleOrders}
              search={search}
            />
          )}

          {!loading && page === 'manufactured-items' && (
            <ManufacturedItemsPage orders={manufacturedItems} onAdjustStock={handleManufacturedStockAdjustment} saving={saving} />
          )}

          {!loading && page === 'vendors' && (
            <VendorPage
              isAdmin={user?.role === 'admin'}
              jobs={vendorJobs}
              onAddVendor={handleVendorSave}
              onAddVendorOrder={handleVendorOrderSave}
              onReceive={handleVendorReturn}
              onToggleVendor={handleVendorToggle}
              saving={saving}
              vendorOrders={vendorOrders}
              vendors={vendors}
            />
          )}

          {!loading && (page === 'workshop' || page === 'worker-returns' || page === 'production-waste' || page === 'silver-assignments' || page === 'artist-work-orders') && (
            <WorkshopPage
              artists={artists}
              dashboard={dashboard}
              section={page === 'worker-returns' ? 'returns' : page === 'production-waste' ? 'production-waste' : page === 'silver-assignments' ? 'silver-assignments' : page === 'artist-work-orders' ? 'work-orders' : 'overview'}
              onAddArtist={() => { setArtistForm(emptyArtist); setShowArtistModal(true) }}
              onAssignSilver={() => {
                setSilverAssignmentForm({
                  artist_id: '',
                  product_id: '',
                  issued_quantity: '',
                  issue_date: dateInputValue(),
                })
                setShowSilverAssignmentModal(true)
              }}
              onCreateJob={() => {
                setWorkOrderForm(emptyWorkOrder)
                setIssueTarget(null)
                setShowWorkOrderModal(true)
              }}
              onIssueOrder={(order) => {
                setWorkOrderForm({
                  ...emptyWorkOrder,
                  artist_id: String(order.artist.id),
                  vendor_order_id: order.vendor_order_id ? String(order.vendor_order_id) : '',
                  design_name: order.design_name,
                  stone_product_id: order.stone_product_id ? String(order.stone_product_id) : '',
                  stone_size: order.stone_size ?? '',
                  item_shape: order.item_shape ?? '',
                  stone_weight: order.stone_weight ?? '',
                  quantity_ordered: String(order.quantity_ordered),
                  due_date: order.due_date ?? '',
                  materials: order.stone_product_id && order.stone_weight
                    ? [{
                        product_id: String(order.stone_product_id),
                        issued_quantity: String(order.stone_weight),
                      }]
                    : emptyWorkOrder.materials,
                })
                setIssueTarget(order)
                setShowWorkOrderModal(true)
              }}
              onReconcileSilverAssignment={(assignment) => {
                setSilverAssignmentReconcileForm({
                  returned_quantity: '',
                  used_quantity: '',
                  waste_quantity: '',
                })
                setSilverAssignmentTarget(assignment)
              }}
              onReconcile={(order, material) => {
                if (!material) {
                  setEditingMaterialReconcile(false)
                  setReconcileTarget({ order, material: null })
                  return
                }
                const workerAssignments = artistSilverAssignments.filter(
                  (assignment) => assignment.artist.id === order.artist.id && materialOutstanding(assignment) > 0,
                )
                setReconcileForm({
                  returned_quantity: '',
                  finished_weight: '',
                  returned_stone_weight: '',
                  silver_assignment_id: workerAssignments.length === 1 ? String(workerAssignments[0].id) : '',
                  next_status: '',
                  quantity_completed: '',
                })
                setEditingMaterialReconcile(false)
                setReconcileTarget({ order, material })
              }}
              onEditReconcile={(order, material) => {
                const jobReport = artistSilverReport?.jobs.find((job) => job.id === order.id)
                const stoneMaterial = order.materials.find((item) => item.product_id === order.stone_product_id)
                const stoneRemaining = stoneMaterial
                  ? Math.max(0, Number(stoneMaterial.issued_quantity) - Number(stoneMaterial.returned_quantity) - Number(stoneMaterial.waste_quantity))
                  : 0
                const silverUsed = jobReport?.silver_used
                  ?? (material.product.product_type === 'silver' ? Number(material.used_quantity) : 0)
                const workerAssignments = artistSilverAssignments.filter(
                  (assignment) => assignment.artist.id === order.artist.id && materialOutstanding(assignment) > 0,
                )
                const selectedAssignmentId = jobReport
                  ? jobReport.silver_assignment_id ? String(jobReport.silver_assignment_id) : ''
                  : workerAssignments.length === 1 ? String(workerAssignments[0].id) : ''

                setReconcileForm({
                  returned_quantity: order.stone_product_id === material.product_id ? '' : material.returned_quantity,
                  finished_weight: silverUsed > 0 ? (silverUsed + stoneRemaining).toFixed(3) : '',
                  returned_stone_weight: order.stone_product_id === material.product_id ? material.returned_quantity : '',
                  silver_assignment_id: selectedAssignmentId,
                  next_status: '',
                  quantity_completed: '',
                })
                setEditingMaterialReconcile(true)
                setReconcileTarget({ order, material })
              }}
              onStatusChange={changeArtistWorkOrderStatus}
              returnMovements={artistReturnMovements}
              orders={artistWorkOrders}
              products={products}
              silverAssignments={artistSilverAssignments}
            />
          )}

          {!loading && page === 'users' && user?.role === 'admin' && (
            <UsersPage
              currentUser={user}
              onAdd={() => { setUserForm({ name: '', email: '', password: '', password_confirmation: '' }); setShowUserModal(true) }}
              onUpdate={handleUserUpdate}
              users={users}
            />
          )}

          {!loading && page === 'company' && (
            <CompanyPage
              company={company}
              form={companyForm}
              onChange={setCompanyForm}
              onSave={handleCompanySave}
              saving={saving}
            />
          )}
        </div>
        <footer className="page-footer"><span>MADE FOR THE ART OF MAKING.</span><span>SOBIZ DESIGNS <span className="footer-dot">·</span> STUDIO MANAGEMENT</span></footer>
      </main>

      <ProductFormModal
        form={productForm}
        onChange={setProductForm}
        onClose={() => setProductModal(false)}
        onSubmit={handleProductSave}
        product={productModal}
        saving={saving}
      />

      <ManufacturingOrderModal
        form={orderForm}
        onChange={setOrderForm}
        onClose={() => setShowOrderModal(false)}
        onSubmit={handleOrderSave}
        products={products}
        saving={saving}
        visible={showOrderModal}
      />

      <VendorJobModal
        form={vendorJobForm}
        onChange={setVendorJobForm}
        onClose={() => setVendorOrderTarget(null)}
        onSubmit={handleVendorJobSave}
        order={vendorOrderTarget}
        saving={saving}
        vendors={vendors}
      />

      <SilverReceiptModal
        form={silverReceiptForm}
        onChange={setSilverReceiptForm}
        onClose={() => setSilverReceiptTarget(null)}
        onSubmit={handleSilverStockReceipt}
        product={silverReceiptTarget}
        saving={saving}
      />
      <ArtistFormModal
        form={artistForm}
        onChange={setArtistForm}
        onClose={() => setShowArtistModal(false)}
        onSubmit={handleArtistSave}
        saving={saving}
        visible={showArtistModal}
      />
      <SilverAssignmentModal
        artists={artists}
        form={silverAssignmentForm}
        onChange={setSilverAssignmentForm}
        onClose={() => setShowSilverAssignmentModal(false)}
        onSubmit={handleSilverAssignmentSave}
        products={products}
        saving={saving}
        visible={showSilverAssignmentModal}
      />
      <SilverAssignmentReconcileModal
        assignment={silverAssignmentTarget}
        form={silverAssignmentReconcileForm}
        onChange={setSilverAssignmentReconcileForm}
        onClose={() => setSilverAssignmentTarget(null)}
        onSubmit={handleSilverAssignmentReconcile}
        saving={saving}
      />

      <WorkOrderModal
        artists={artists}
        form={workOrderForm}
        issueTarget={issueTarget}
        onChange={setWorkOrderForm}
        onClose={() => { setShowWorkOrderModal(false); setIssueTarget(null) }}
        onSubmit={handleWorkOrderSave}
        products={products}
        saving={saving}
        vendors={vendors}
        visible={showWorkOrderModal}
      />

      <MaterialReconcileModal
        editing={editingMaterialReconcile}
        form={reconcileForm}
        onChange={setReconcileForm}
        onClose={() => { setReconcileTarget(null); setEditingMaterialReconcile(false) }}
        onSubmit={handleMaterialReconcile}
        saving={saving}
        silverAssignments={artistSilverAssignments}
        target={reconcileTarget}
      />

      <WorkOrderCompletionModal
        completedDate={completedDate}
        completedPieceCount={completedPieceCount}
        onChange={setCompletedPieceCount}
        onDateChange={setCompletedDate}
        onClose={() => setCompletionTarget(null)}
        onSubmit={handleArtistWorkOrderCompletion}
        order={completionTarget}
        saving={saving}
      />

      <UserFormModal
        form={userForm}
        onChange={setUserForm}
        onClose={() => setShowUserModal(false)}
        onSubmit={handleUserSave}
        saving={saving}
        visible={showUserModal}
      />
    </div>
  )
}
















export default App
