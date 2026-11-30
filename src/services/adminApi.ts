'use client'

import { api } from '@/lib/client/api'

export type CategoryOption = {
  id: number
  name: string
  slug: string
  description?: string | null
  featured?: boolean | null
  isVisible?: boolean | null
  showInNavigation?: boolean | null
  heroImage?: number | MediaRecord | null
  parent?: CategoryOption | number | null
}

export type MediaRecord = {
  id: number
  url?: string | null
  alt: string
}

export type ProductRecord = {
  id: number
  name: string
  slug: string
  shortDescription: string
  description: string
  price: number
  installmentPlans?: { id?: string | null; installmentAmount: number; installments: number }[] | null
  compareAtPrice?: number | null
  stock: number
  status: 'published' | 'draft'
  isFeatured: boolean
  showInOffers?: boolean | null
  showFeatures?: boolean | null
  showSpecifications?: boolean | null
  badges?: ('nuevo' | 'oferta' | 'destacado')[] | null
  category: CategoryOption | number
  featuredImage?: number | MediaRecord | null
  gallery?: (MediaRecord | number)[] | null
  features?: { label: string }[] | null
  specifications?: { label: string; value: string }[] | null
}

export type DashboardStats = {
  totalProducts: number
  featuredProducts: number
  totalCategories: number
  lowStockProducts: number
}

export type StoreContactRecord = {
  id: number
  title: string
  address?: string | null
  phone?: string | null
  email?: string | null
  instagramUrl?: string | null
  updatedAt?: string
  createdAt?: string
}

export type OrderItemRecord = {
  id?: string | null
  product: ProductRecord | number
  productName: string
  productSlug: string
  quantity: number
  unitPrice: number
  lineTotal: number
}

export type OrderRecord = {
  id: number
  status: 'draft' | 'pending_payment' | 'pending_whatsapp' | 'confirmed' | 'fulfillment_blocked' | 'cancelled'
  currency: string
  subtotal: number
  total: number
  customerName: string
  customerEmail: string
  customerPhone: string
  deliveryCity: string
  deliveryAddress: string
  deliveryNotes?: string | null
  confirmationToken: string
  paymentMethod?: 'cash' | 'transfer' | 'card' | null
  paymentProvider?: 'mercadopago' | 'whatsapp' | null
  paymentStatus?: 'pending' | 'approved' | 'rejected' | 'cancelled' | 'refunded' | 'charged_back' | null
  externalReference?: string | null
  providerPreferenceId?: string | null
  providerPaymentId?: string | null
  providerRawStatus?: string | null
  createdAt?: string
  updatedAt?: string
  items?: OrderItemRecord[] | null
}

export async function fetchDashboardStats(): Promise<DashboardStats> {
  const [products, categories, featured, lowStock] = await Promise.all([
    api.get<{ totalDocs: number }>('/products?limit=1'),
    api.get<{ totalDocs: number }>('/categories?limit=1&where[isVisible][equals]=true'),
    api.get<{ totalDocs: number }>('/products?limit=1&where[isFeatured][equals]=true'),
    api.get<{ totalDocs: number }>('/products?limit=1&where[stock][less_than]=5'),
  ])

  return {
    totalProducts: products.data.totalDocs,
    featuredProducts: featured.data.totalDocs,
    totalCategories: categories.data.totalDocs,
    lowStockProducts: lowStock.data.totalDocs,
  }
}

export type PaginatedProducts = {
  docs: ProductRecord[]
  totalDocs: number
  totalPages: number
  page: number
  limit: number
  hasNextPage: boolean
  hasPrevPage: boolean
}

export async function fetchProducts(search = '', page = 1, limit = 100): Promise<PaginatedProducts> {
  const query = new URLSearchParams({
    depth: '1',
    limit: String(limit),
    page: String(page),
    sort: '-createdAt',
  })

  if (search.trim()) {
    query.set('where[or][0][name][contains]', search.trim())
    query.set('where[or][1][slug][contains]', search.trim())
  }

  const response = await api.get<PaginatedProducts>(`/products?${query.toString()}`)
  return response.data
}

export const LOW_STOCK_THRESHOLD = 5

export async function fetchLowStockProducts(limit = 4): Promise<PaginatedProducts> {
  const query = new URLSearchParams({
    depth: '1',
    limit: String(limit),
    sort: 'stock',
    'where[stock][less_than]': String(LOW_STOCK_THRESHOLD),
  })

  const response = await api.get<PaginatedProducts>(`/products?${query.toString()}`)
  return response.data
}

export async function fetchProduct(id: string) {
  const response = await api.get<ProductRecord>(`/products/${id}?depth=1`)
  return response.data
}

export async function fetchCategory(id: string) {
  const response = await api.get<CategoryOption>(`/categories/${id}?depth=1`)
  return response.data
}

export async function saveProduct(id: string | null, payload: Record<string, unknown>) {
  const response = id
    ? await api.patch<ProductRecord>(`/products/${id}`, payload)
    : await api.post<ProductRecord>('/products', payload)

  return response.data
}

export async function fetchCategories() {
  const response = await api.get<{ docs: CategoryOption[] }>('/categories?depth=1&limit=200&sort=name')
  return response.data
}

export async function saveCategory(id: string | null, payload: Record<string, unknown>) {
  const response = id
    ? await api.patch<CategoryOption>(`/categories/${id}`, payload)
    : await api.post<CategoryOption>('/categories', payload)

  return response.data
}

export async function saveCategoryVisibility({
  id,
  isVisible,
}: {
  id: string
  isVisible: boolean
}) {
  const response = await api.patch<CategoryOption>(`/categories/${id}`, { isVisible })
  return response.data
}

export async function fetchPrimaryStoreContact() {
  const response = await api.get<{ docs: StoreContactRecord[] }>('/store-contacts?limit=1&sort=createdAt')
  return response.data.docs[0] ?? null
}

export async function saveStoreContact(id: string | null, payload: Record<string, unknown>) {
  const response = id
    ? await api.patch<StoreContactRecord>(`/store-contacts/${id}`, payload)
    : await api.post<StoreContactRecord>('/store-contacts', payload)

  return response.data
}

export async function fetchOrders() {
  const response = await api.get<{ docs: OrderRecord[] }>('/orders?depth=1&limit=100&sort=-createdAt')
  return response.data
}

export async function fetchOrder(id: string) {
  const response = await api.get<OrderRecord>(`/orders/${id}?depth=1`)
  return response.data
}

export async function saveOrderStatus({
  id,
  paymentProvider,
  status,
}: {
  id: string
  paymentProvider?: OrderRecord['paymentProvider']
  status: OrderRecord['status']
}) {
  const payload: Partial<OrderRecord> & { status: OrderRecord['status'] } = {
    status,
  }

  if (paymentProvider === 'whatsapp' && status === 'confirmed') {
    payload.paymentStatus = 'approved'
  }

  const response = await api.patch<OrderRecord>(`/orders/${id}`, payload)
  return response.data
}

export async function saveOrderPaymentMethod({
  id,
  paymentMethod,
}: {
  id: string
  paymentMethod: 'cash' | 'transfer'
}) {
  const response = await api.patch<OrderRecord>(`/orders/${id}/payment-method`, { paymentMethod })
  return response.data
}

export async function cancelOrder({ id }: { id: string }) {
  const response = await api.post<OrderRecord>(`/orders/${id}/cancel`)
  return response.data
}
