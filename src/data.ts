export interface Product {
  id: string
  brand: string
  name: string
  model: string
  category: string
  description: string | null
  price: number | null
  source_price: number | null
  source: string | null
  source_ref: string | null
  image: string | null
  image_status: string | null
  image_notes: string | null
  image_source_url: string | null
  image_source_domain: string | null
  image_verification_status: string | null
  image_verification_notes: string | null
  image_last_checked_at: string | null
  featured: boolean
  sort_order: number | null
  created_at: string | null
  visible: boolean
}

export const CATEGORIES = [
  'Air Conditioners',
  'Audio',
  'Accessories',
  'Cookers',
  'Fans & Cooling',
  'Freezers',
  'Generators',
  'Home & Living',
  'Kitchen Appliances',
  'Mobile & Accessories',
  'Other Electronics',
  'Refrigerators',
  'Televisions',
  'Washing Machines',
  'Water & Heating',
] as const

export type Category = typeof CATEGORIES[number]

export const BRANDS = [
  'Harefield',
  'Hisense',
  'LG',
  'MAXI',
  'Other',
  'Polystar',
  'Tecno',
  'Toshiba',
  'Villaon',
  'Vistab',
  'Vivo',
  'WUF',
  'Xiaomi',
  'Zealot',
] as const

export type Brand = typeof BRANDS[number]

export function formatNaira(amount: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}
