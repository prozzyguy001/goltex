import { useState, useRef, useEffect } from 'react'
import type { Product } from './data'

interface ProductImageProps {
  product: Product
  className?: string
}

export function ProductImage({ product, className = '' }: ProductImageProps) {
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState(false)
  const [inView, setInView] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setInView(true); observer.disconnect() } },
      { rootMargin: '200px' }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const hasImage = product.image && product.image.trim() !== ''
  const initial = (product.brand || product.name || '?')[0].toUpperCase()

  return (
    <div ref={ref} className={`product-img ${className}`} data-fallback={!hasImage || error ? 'true' : undefined}>
      {hasImage && !error && inView && (
        <>
          {!loaded && <div className="img-shimmer" />}
          <img
            src={product.image!}
            alt={product.name}
            loading="lazy"
            onLoad={() => setLoaded(true)}
            onError={() => { setError(true); setLoaded(true) }}
            style={{ opacity: loaded ? 1 : 0, transition: 'opacity 0.3s' }}
          />
        </>
      )}
      {(!hasImage || error) && (
        <div className="img-placeholder">
          <span className="img-placeholder-mark">{initial}</span>
          <span className="img-placeholder-label">Product image coming soon</span>
          <span className="img-placeholder-category">{product.category}</span>
        </div>
      )}
    </div>
  )
}
