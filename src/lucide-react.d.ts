declare module 'lucide-react' {
  import * as React from 'react'
  interface LucideProps extends React.SVGProps<SVGSVGElement> {
    size?: number | string
    absoluteStrokeWidth?: boolean
  }
  function createIcon(name: string): React.FC<LucideProps>
  export const Search: React.FC<LucideProps>
  export const ShoppingCart: React.FC<LucideProps>
  export const X: React.FC<LucideProps>
  export const Plus: React.FC<LucideProps>
  export const Minus: React.FC<LucideProps>
  export const Trash2: React.FC<LucideProps>
  export const ArrowLeft: React.FC<LucideProps>
  export const Check: React.FC<LucideProps>
  export const Truck: React.FC<LucideProps>
  export const Store: React.FC<LucideProps>
  export const Loader: React.FC<LucideProps>
  export const UserRound: React.FC<LucideProps>
  export const ChevronRight: React.FC<LucideProps>
  export const ArrowUpRight: React.FC<LucideProps>
  export const ShieldCheck: React.FC<LucideProps>
  export const Headphones: React.FC<LucideProps>
  export const Star: React.FC<LucideProps>
  export const Zap: React.FC<LucideProps>
  export const Award: React.FC<LucideProps>
  export const PackageCheck: React.FC<LucideProps>
  export const ArrowRight: React.FC<LucideProps>
  export const Tag: React.FC<LucideProps>
  export const Phone: React.FC<LucideProps>
  export const Copy: React.FC<LucideProps>
  export const MessageCircle: React.FC<LucideProps>
  export const Lock: React.FC<LucideProps>
  export const RefreshCw: React.FC<LucideProps>
  const _: any
  export default _
}
