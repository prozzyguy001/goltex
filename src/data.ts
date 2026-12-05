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

export interface Testimonial {
  name: string
  location: string
  rating: number
  text: string
  purchased: string
}

export const TESTIMONIALS: Testimonial[] = [
  {
    name: 'Adaeze O.',
    location: 'Lagos',
    rating: 5,
    text: 'I ordered a large TV and it was delivered exactly as promised. The team called me to confirm everything and the price was very fair. I will definitely shop here again.',
    purchased: 'LG Television',
  },
  {
    name: 'Emeka N.',
    location: 'Abuja',
    rating: 5,
    text: 'Buying an inverter and freezer was very easy. They helped me choose the right sizes for my home and answered all my questions before I paid. Excellent service.',
    purchased: 'Freezer & Inverter',
  },
  {
    name: 'Blessing A.',
    location: 'Port Harcourt',
    rating: 5,
    text: 'My kitchen appliances arrived well packaged and genuine. It is reassuring to deal with a company that keeps you updated from order to delivery.',
    purchased: 'Kitchen Appliances',
  },
  {
    name: 'Tunde S.',
    location: 'Ibadan',
    rating: 4,
    text: 'Good prices on trusted brands and the air conditioner works perfectly. Pickup from the store was quick and the staff were friendly and professional.',
    purchased: 'Air Conditioner',
  },
]

export const BANK_DETAILS = {
  bank: 'Moniepoint',
  accountNumber: '5006095965',
  accountName: 'Goldtex Electronics',
}

export const WHATSAPP_NUMBER = '2348035908316'
export const BUSINESS_PHONE_DISPLAY = '+234 803 590 8316'

export function whatsappUrl(message: string): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`
}

export function formatNaira(amount: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}
