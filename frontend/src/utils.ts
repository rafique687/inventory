import type { ArtistMaterial, ArtistWorkOrder, ProductUnit } from './types'

export function formatStock(quantity: number | string, unit: ProductUnit): string {
  return `${Number(quantity).toLocaleString('en-IN', { maximumFractionDigits: 3 })} ${unit}`
}

export function formatDate(value: string | null): string {
  if (!value) return 'No due date'
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(`${value.slice(0, 10)}T00:00:00`))
}

export function materialOutstanding(material: ArtistMaterial): number {
  const remainingMilli = Math.round(Number(material.issued_quantity) * 1000)
    - Math.round(Number(material.returned_quantity) * 1000)
    - Math.round(Number(material.used_quantity) * 1000)
    - Math.round(Number(material.waste_quantity) * 1000)
  return Math.max(0, remainingMilli) / 1000
}

export function finishedSilverWeight(order: ArtistWorkOrder): number {
  return order.materials.reduce(
    (total, material) => total + (material.product.product_type === 'silver' ? Number(material.used_quantity) : 0),
    0,
  )
}
