import { useState, useEffect, useMemo, useCallback } from 'react'
import { Search, ShoppingCart, X, Plus, Minus, Trash2, ArrowLeft, Check, Truck, Store, Loader, UserRound, ChevronRight, ArrowUpRight, ShieldCheck, Headphones, Star, Zap, Award, PackageCheck, ArrowRight, Tag, Phone } from 'lucide-react'
import { supabase } from './supabase'
import { ProductImage } from './ProductImage'
import { Product, CATEGORIES, BRANDS, formatNaira } from './data'

const PAGE_SIZE = 24

interface CartItem { product: Product; qty: number }

function parseHash(): { page: string; param: string } {
  const h = window.location.hash.replace(/^#\/?/, '')
  const [page, param] = h.split('/')
  return { page: page || 'home', param: param || '' }
}

function navigate(page: string, param = '') {
  window.location.hash = `/${page}${param ? '/' + param : ''}`
}

const catIcons: Record<string, string> = {
  'Air Conditioners': '❄️', 'Audio': '🔊', 'Accessories': '🔌', 'Cookers': '🍳',
  'Fans & Cooling': '🌀', 'Freezers': '🧊', 'Generators': '⚡', 'Home & Living': '🏠',
  'Kitchen Appliances': '🫙', 'Mobile & Accessories': '📱', 'Other Electronics': '📺',
  'Refrigerators': '🧊', 'Televisions': '📺', 'Washing Machines': '🫧', 'Water & Heating': '💧',
}

export default function App() {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [route, setRoute] = useState(parseHash())
  const [search, setSearch] = useState('')
  const [activeCategory, setActiveCategory] = useState('')
  const [activeBrand, setActiveBrand] = useState('')
  const [sort, setSort] = useState('default')
  const [page, setPage] = useState(1)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [cartOpen, setCartOpen] = useState(false)
  const [cart, setCart] = useState<CartItem[]>([])
  const [toast, setToast] = useState('')
  const [orderCode, setOrderCode] = useState('')

  const [coName, setCoName] = useState('')
  const [coPhone, setCoPhone] = useState('')
  const [coEmail, setCoEmail] = useState('')
  const [coMethod, setCoMethod] = useState<'delivery' | 'pickup'>('delivery')
  const [coAddress, setCoAddress] = useState('')
  const [coNotes, setCoNotes] = useState('')
  const [coErrors, setCoErrors] = useState<Record<string, string>>({})
  const [coSubmitting, setCoSubmitting] = useState(false)
  const [coError, setCoError] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const [recentlyViewed, setRecentlyViewed] = useState<string[]>([])

  useEffect(() => {
    let mounted = true
    supabase
      .from('products')
      .select('*')
      .eq('visible', true)
      .order('sort_order', { ascending: true, nullsFirst: false })
      .order('name', { ascending: true })
      .then(({ data, error: err }) => {
        if (!mounted) return
        if (err) { setError(err.message); setLoading(false) }
        else { setProducts(data || []); setLoading(false) }
      })
    return () => { mounted = false }
  }, [])

  useEffect(() => {
    const onHash = () => { setRoute(parseHash()); setPage(1); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    const saved = localStorage.getItem('goldtex-cart')
    if (saved) { try { setCart(JSON.parse(saved)) } catch {} }
  }, [])

  useEffect(() => { localStorage.setItem('goldtex-cart', JSON.stringify(cart)) }, [cart])

  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 2000); return () => clearTimeout(t) }, [toast])

  useEffect(() => {
    const saved = localStorage.getItem('goldtex-recently-viewed')
    if (saved) { try { setRecentlyViewed(JSON.parse(saved)) } catch {} }
  }, [])

  useEffect(() => { localStorage.setItem('goldtex-recently-viewed', JSON.stringify(recentlyViewed)) }, [recentlyViewed])

  const addToCart = useCallback((product: Product) => {
    setCart(prev => {
      const ex = prev.find(i => i.product.id === product.id)
      if (ex) return prev.map(i => i.product.id === product.id ? { ...i, qty: i.qty + 1 } : i)
      return [...prev, { product, qty: 1 }]
    })
    setToast('Added to cart')
  }, [])

  const openProduct = useCallback((product: Product) => {
    setSelectedProduct(product)
    setRecentlyViewed(prev => [product.id, ...prev.filter(id => id !== product.id)].slice(0, 6))
  }, [])

  const removeFromCart = useCallback((id: string) => {
    setCart(prev => prev.filter(i => i.product.id !== id))
  }, [])

  const updateQty = useCallback((id: string, delta: number) => {
    setCart(prev => prev.map(i =>
      i.product.id === id ? { ...i, qty: Math.max(1, i.qty + delta) } : i
    ))
  }, [])

  const cartCount = cart.reduce((s, i) => s + i.qty, 0)
  const cartTotal = cart.reduce((s, i) => s + (i.product.price || 0) * i.qty, 0)

  const submitOrder = useCallback(async () => {
    const errs: Record<string, string> = {}
    if (!coName.trim()) errs.name = 'Name is required'
    if (!coPhone.trim()) errs.phone = 'Phone number is required'
    if (coMethod === 'delivery' && !coAddress.trim()) errs.address = 'Delivery address is required'
    if (cart.length === 0) { setCoError('Your cart is empty'); return }
    const hasPricedItems = cart.some(i => i.product.price && i.product.price > 0)
    if (!hasPricedItems) { setCoError('Cannot place an order with only price-on-request items. Please add a priced product.'); return }

    setCoErrors(errs)
    if (Object.keys(errs).length > 0) return

    setCoSubmitting(true)
    setCoError('')

    const items = cart
      .filter(i => i.product.price && i.product.price > 0)
      .map(i => ({
        product_id: i.product.id,
        product_name: i.product.name,
        model: i.product.model || '',
        quantity: i.qty,
        unit_price_ngn: i.product.price!,
      }))

    const { data, error: rpcError } = await supabase.rpc('create_goldtex_order', {
      p_customer_name: coName.trim(),
      p_phone: coPhone.trim(),
      p_email: coEmail.trim() || null,
      p_delivery_address: coMethod === 'delivery' ? coAddress.trim() : null,
      p_delivery_method: coMethod,
      p_notes: coNotes.trim() || null,
      p_items: items,
    })

    setCoSubmitting(false)

    if (rpcError) {
      setCoError(rpcError.message || 'Could not place your order. Please try again.')
      return
    }

    setOrderCode(data as string)
    setCart([])
    navigate('confirmation')
  }, [cart, coName, coPhone, coEmail, coMethod, coAddress, coNotes])

  const filtered = useMemo(() => {
    let r = products
    if (route.page === 'category' && route.param) r = r.filter(p => p.category === decodeURIComponent(route.param))
    if (route.page === 'brand' && route.param) r = r.filter(p => p.brand === decodeURIComponent(route.param))
    if (activeCategory) r = r.filter(p => p.category === activeCategory)
    if (activeBrand) r = r.filter(p => p.brand === activeBrand)
    if (search.trim()) {
      const q = search.toLowerCase().trim()
      r = r.filter(p =>
        p.name?.toLowerCase().includes(q) ||
        p.model?.toLowerCase().includes(q) ||
        p.brand?.toLowerCase().includes(q) ||
        p.category?.toLowerCase().includes(q)
      )
    }
    if (sort === 'price-low') r = [...r].sort((a, b) => (a.price || Infinity) - (b.price || Infinity))
    else if (sort === 'price-high') r = [...r].sort((a, b) => (b.price || 0) - (a.price || 0))
    else if (sort === 'name') r = [...r].sort((a, b) => (a.name || '').localeCompare(b.name || ''))
    return r
  }, [products, route, activeCategory, activeBrand, search, sort])

  const pageCount = Math.ceil(filtered.length / PAGE_SIZE)
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const allCategories = useMemo(() => {
    const map: Record<string, number> = {}
    products.forEach(p => { map[p.category] = (map[p.category] || 0) + 1 })
    return CATEGORIES.filter(c => map[c]).map(c => ({ name: c, count: map[c] }))
  }, [products])

  const featured = useMemo(() => products.filter(p => p.featured).slice(0, 8), [products])
  const latestArrivals = useMemo(() => [...products].sort((a, b) => (b.created_at || '').localeCompare(a.created_at || '')).slice(0, 8), [products])
  const recentlyViewedProducts = useMemo(() => recentlyViewed.map(id => products.find(p => p.id === id)).filter((p): p is Product => Boolean(p)).slice(0, 6), [products, recentlyViewed])
  // Hero collage: one genuine product from each major category
  const heroCollage = useMemo(() => {
    const picks: Product[] = []
    const seen = new Set<string>()
    for (const cat of ['Televisions', 'Refrigerators', 'Air Conditioners', 'Cookers', 'Washing Machines', 'Audio']) {
      const p = products.find(p => p.category === cat && !seen.has(p.id))
      if (p) { picks.push(p); seen.add(p.id) }
    }
    return picks.slice(0, 5)
  }, [products])

  // Homepage showcase sections built from the real catalogue
  const homeSections = useMemo((): { title: string; eyebrow: string; products: Product[]; linkCategory?: string; tint?: 'blue' | 'cream' | 'grey' }[] => {
    const byCat = (cat: string) => products.filter(p => p.category === cat)
    const mix = (cats: string[], n = 8): Product[] => {
      const pools = cats.map(byCat).filter(pool => pool.length > 0)
      const out: Product[] = []
      for (let i = 0; out.length < n && pools.some(pool => pool.length > i); i++)
        for (const pool of pools) { if (pool[i] && out.length < n) out.push(pool[i]) }
      return out
    }
    const sections: { title: string; eyebrow: string; products: Product[]; linkCategory?: string; tint?: 'blue' | 'cream' | 'grey' }[] = []
    // Round-robin across major categories so popular picks include TVs, fridges, ACs… not one brand's block
    const popularMix = mix(['Televisions', 'Refrigerators', 'Air Conditioners', 'Cookers', 'Audio', 'Washing Machines', 'Freezers', 'Kitchen Appliances'], 8)
    if (popularMix.length >= 4) sections.push({ title: 'Popular products', eyebrow: 'What shoppers are choosing', products: popularMix, tint: 'blue' })
    const tvs = byCat('Televisions').slice(0, 8)
    if (tvs.length >= 4) sections.push({ title: 'Televisions', eyebrow: 'Big screens, sharp picture', products: tvs, linkCategory: 'Televisions', tint: 'grey' })
    const appliances = mix(['Refrigerators', 'Washing Machines', 'Freezers', 'Kitchen Appliances'])
    if (appliances.length >= 4) sections.push({ title: 'Home appliances', eyebrow: 'For every room in the house', products: appliances, tint: 'grey' })
    const audio = byCat('Audio').slice(0, 8)
    if (audio.length >= 4) sections.push({ title: 'Audio & sound systems', eyebrow: 'Feel every beat', products: audio, linkCategory: 'Audio', tint: 'cream' })
    const acs = byCat('Air Conditioners').slice(0, 8)
    if (acs.length >= 4) sections.push({ title: 'Air conditioners', eyebrow: 'Stay cool all year', products: acs, linkCategory: 'Air Conditioners', tint: 'blue' })
    const cooling = mix(['Refrigerators', 'Freezers'])
    if (cooling.length >= 4) sections.push({ title: 'Refrigerators & freezers', eyebrow: 'Keep it fresh', products: cooling, tint: 'grey' })
    const kitchen = mix(['Cookers', 'Kitchen Appliances'])
    if (kitchen.length >= 4) sections.push({ title: 'Cookers & kitchen appliances', eyebrow: 'Cook like a pro', products: kitchen, tint: 'cream' })
    return sections
  }, [products])

  // Best deals - products with price, sorted by lowest price for "affordable" angle
  const bestDeals = useMemo(() => {
    return products.filter(p => p.price && p.price > 0).sort((a, b) => (a.price || 0) - (b.price || 0)).slice(0, 4)
  }, [products])

  const searchSuggestions = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return []
    return products.filter(p => [p.name, p.model, p.brand, p.category].some(value => value?.toLowerCase().includes(query))).slice(0, 6)
  }, [products, search])

  const categoryTiles = useMemo(() => {
    return allCategories.map(category => ({ ...category, product: products.find(p => p.category === category.name) }))
      .filter(category => category.product)
  }, [allCategories, products])

  if (loading) return (
    <div className="loading"><div className="spinner" /> Loading products…</div>
  )
  if (error) return (
    <div className="container" style={{ paddingTop: 60 }}>
      <div className="error-box">
        <p style={{ fontWeight: 600, marginBottom: 8 }}>Could not load products</p>
        <p style={{ fontSize: 13 }}>{error}</p>
      </div>
    </div>
  )

  const showHero = route.page === 'home'

  const handleContactClick = () => document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' })
  const handleAccountClick = () => setToast('Goldtex checkout is available without an account')

  return (
    <>
      {/* Top announcement bar */}
      <div className="top-bar">
        <div className="top-bar-inner">
          <span><Truck size={14} /> Delivery available across Nigeria</span>
          <span className="top-bar-sep">|</span>
          <span><Phone size={14} /> Order by phone — we'll call you back</span>
          <span className="top-bar-sep">|</span>
          <span><ShieldCheck size={14} /> Secure ordering · No account needed</span>
        </div>
      </div>

      {/* Header */}
      <header className="header">
        <div className="header-inner">
          <a className="logo" href="#/home" onClick={() => { setActiveCategory(''); setActiveBrand(''); setSearch('') }}>
            <img className="brand-logo" src="/goldtex-logo.jpg" alt="Goldtex International Company Ltd." />
            <span className="logo-name">Gold<span>tex</span><small>International Company Ltd.</small></span>
          </a>
          <div className="search-bar">
            <input
              type="text"
              placeholder="Search products, models, brands…"
              value={search}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 150)}
              onChange={e => { setSearch(e.target.value); setPage(1); if (route.page !== 'products') navigate('products') }}
            />
            <span className="search-btn"><Search size={18} /></span>
            {searchFocused && searchSuggestions.length > 0 && (
              <div className="search-suggestions">
                {searchSuggestions.map(product => (
                  <button key={product.id} className="suggestion-item" onMouseDown={() => { openProduct(product); setSearchFocused(false) }}>
                    <span><strong>{product.name}</strong><small>{product.brand} · {product.category}</small></span>
                    <ChevronRight size={15} />
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="header-actions">
            <button className="icon-btn account-btn" onClick={handleAccountClick} aria-label="Account"><UserRound size={19} /></button>
            <button className="icon-btn" onClick={() => setCartOpen(true)} aria-label="Cart">
              <ShoppingCart size={20} />
              {cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
            </button>
          </div>
        </div>
      </header>

      {/* Nav */}
      <nav className="nav">
        <div className="nav-inner">
          <button className={`nav-btn ${route.page === 'home' ? 'active' : ''}`} onClick={() => navigate('home')}>Home</button>
          <button className="nav-btn" onClick={() => navigate('products')}>Shop All</button>
          <button className="nav-btn" onClick={() => document.getElementById('categories')?.scrollIntoView({ behavior: 'smooth' })}>Categories</button>
          <button className="nav-btn" onClick={() => document.getElementById('brands')?.scrollIntoView({ behavior: 'smooth' })}>Brands</button>
          <button className="nav-btn" onClick={handleContactClick}>Contact</button>
          <span className="nav-divider" />
          {allCategories.slice(0, 6).map(c => (
            <button key={c.name} className={`nav-btn ${route.page === 'category' && route.param === c.name ? 'active' : ''}`} onClick={() => { navigate('category', c.name); setActiveCategory(''); setActiveBrand('') }}>{c.name}</button>
          ))}
        </div>
      </nav>

      {/* Hero */}
      {showHero && (
        <section className="home-hero">
          <div className="home-hero-bg-shape shape-1" />
          <div className="home-hero-bg-shape shape-2" />
          <div className="home-hero-copy">
            <div className="hero-badge"><Star size={13} /> Trusted electronics retailer in Nigeria</div>
            <h1>Better technology for <span>everyday living.</span></h1>
            <p>Explore carefully selected electronics, home appliances, and sound systems from the world's leading brands — with clear prices and friendly, personal support.</p>
            <div className="hero-actions">
              <button className="btn btn-primary" onClick={() => navigate('products')}>Shop now <ArrowRight size={16} /></button>
              <button className="btn btn-outline" onClick={() => document.getElementById('collections')?.scrollIntoView({ behavior: 'smooth' })}>Explore collections</button>
            </div>
            <div className="hero-proof">
              <span><ShieldCheck size={17} /> Secure order handling</span>
              <span><Truck size={17} /> Delivery or pickup</span>
              <span><PackageCheck size={17} /> Genuine products only</span>
            </div>
          </div>
          <div className="home-hero-visual">
            {heroCollage.length >= 3 ? (
              <div className="hero-collage">
                {heroCollage.map((p, i) => (
                  <button key={p.id} className={`hero-tile hero-tile-${i + 1}`} onClick={() => openProduct(p)} aria-label={p.name}>
                    <ProductImage product={p} />
                  </button>
                ))}
              </div>
            ) : <div className="hero-visual-empty">Goldtex Electronics</div>}
          </div>
        </section>
      )}

      {/* Main Content */}
      <main className="container" style={{ padding: showHero ? '0 16px' : '24px 16px' }}>

        {route.page === 'home' && (
          <>
            {/* Mobile welcome intro */}
            <section className="mobile-intro">
              <span className="mobile-intro-eyebrow">Goldtex International Company Ltd.</span>
              <h2>Upgrade Your Lifestyle with Quality Electronics!</h2>
              <p>Discover quality electronics and home appliances from trusted brands, all in one place. Great products, honest prices, and reliable customer service.</p>
              <em>Quality You Can Trust. Value You Deserve.</em>
              <button className="btn btn-primary" onClick={() => navigate('products')}>Explore Products <ArrowRight size={15} /></button>
            </section>

            {/* Trust strip */}
            <section className="trust-strip">
              <div className="trust-item"><ShieldCheck size={22} /><span><strong>Secure Ordering</strong><small>Place orders with confidence</small></span></div>
              <div className="trust-item"><Truck size={22} /><span><strong>Nationwide Delivery</strong><small>Or collect from our store</small></span></div>
              <div className="trust-item"><Award size={22} /><span><strong>Genuine Products</strong><small>From authorised brands only</small></span></div>
              <div className="trust-item"><Headphones size={22} /><span><strong>Personal Support</strong><small>We contact you after ordering</small></span></div>
            </section>

            {/* Categories with images */}
            <section className="home-section" id="categories">
              <div className="home-section-heading">
                <div><span className="eyebrow">Browse the store</span><h2>Shop by category</h2></div>
                <button className="section-link" onClick={() => navigate('products')}>View all products <ArrowUpRight size={15} /></button>
              </div>
              <div className="category-feature-grid">
                {categoryTiles.map(({ name, count, product }) => product && (
                  <button key={name} className="category-feature-card" onClick={() => navigate('category', name)}>
                    <ProductImage product={product} />
                    <span className="category-feature-overlay">
                      <strong>{name}</strong>
                      <small>{count} products <ChevronRight size={14} /></small>
                    </span>
                  </button>
                ))}
              </div>
            </section>

            {/* Featured products */}
            {featured.length > 0 && (
              <HomeProductSection title="Featured products" eyebrow="Selected by Goldtex" products={featured} onOpen={openProduct} onAdd={addToCart} onViewAll={() => navigate('products')} sectionId="collections" />
            )}

            {/* Promotional banner */}
            <section className="promo-banner">
              <div className="promo-banner-content">
                <div className="promo-badge"><Zap size={14} /> Best Value</div>
                <h3>Affordable electronics, genuine quality</h3>
                <p>Browse our most affordable picks — real products from real brands, with our transparent 10% markup. No hidden fees, no inflated prices.</p>
                <button className="btn btn-light" onClick={() => navigate('products')}>Shop affordable picks <ArrowRight size={15} /></button>
              </div>
              <div className="promo-banner-decor" />
            </section>

            {/* Best deals row */}
            {bestDeals.length >= 2 && (
              <HomeProductSection title="Best value picks" eyebrow="Most affordable options" products={bestDeals} onOpen={openProduct} onAdd={addToCart} onViewAll={() => navigate('products')} />
            )}

            {/* Home showcase sections */}
            {homeSections.map(section => (
              <HomeProductSection
                key={section.title}
                title={section.title}
                eyebrow={section.eyebrow}
                products={section.products}
                tint={section.tint}
                onOpen={openProduct}
                onAdd={addToCart}
                onViewAll={section.linkCategory ? () => navigate('category', section.linkCategory!) : () => navigate('products')}
              />
            ))}

            {/* Brand strip */}
            <section className="brand-strip-section" id="brands">
              <div className="brand-strip">
                <div className="brand-strip-heading"><span className="eyebrow">Trusted names</span><h2>Brands you know</h2></div>
                <div className="brand-list">
                  {BRANDS.slice(0, 12).map(brand => {
                    const brandCount = products.filter(p => p.brand === brand).length
                    if (brandCount === 0) return null
                    return <button key={brand} onClick={() => navigate('brand', brand)}>{brand} <small>{brandCount}</small></button>
                  })}
                </div>
              </div>
            </section>

            {/* Latest arrivals */}
            {latestArrivals.length > 0 && (
              <HomeProductSection title="Latest arrivals" eyebrow="Fresh catalogue additions" products={latestArrivals} onOpen={openProduct} onAdd={addToCart} onViewAll={() => navigate('products')} />
            )}

            {/* Service band */}
            <section className="service-band" id="contact">
              <div className="service-card service-card-dark">
                <Headphones size={28} />
                <span><strong>Need help choosing?</strong><small>Call us and we'll guide you to the right product for your needs and budget.</small></span>
              </div>
              <div className="service-card">
                <Truck size={28} />
                <span><strong>Delivery or pickup</strong><small>Choose home delivery or collect from our store — whichever works for you.</small></span>
              </div>
              <div className="service-card">
                <ShieldCheck size={28} />
                <span><strong>Order with confidence</strong><small>Place your order and we'll contact you to arrange payment and delivery.</small></span>
              </div>
            </section>

            {/* Recently viewed */}
            {recentlyViewedProducts.length > 0 && (
              <HomeProductSection title="Recently viewed" eyebrow="Pick up where you left off" products={recentlyViewedProducts} onOpen={openProduct} onAdd={addToCart} />
            )}
          </>
        )}

        {/* Checkout page */}
        {route.page === 'checkout' && (
          <CheckoutPage
            cart={cart}
            cartTotal={cartTotal}
            coName={coName} setCoName={setCoName}
            coPhone={coPhone} setCoPhone={setCoPhone}
            coEmail={coEmail} setCoEmail={setCoEmail}
            coMethod={coMethod} setCoMethod={setCoMethod}
            coAddress={coAddress} setCoAddress={setCoAddress}
            coNotes={coNotes} setCoNotes={setCoNotes}
            coErrors={coErrors}
            coSubmitting={coSubmitting}
            coError={coError}
            onSubmit={submitOrder}
            onBack={() => navigate('products')}
            updateQty={updateQty}
            removeFromCart={removeFromCart}
          />
        )}

        {/* Order confirmation page */}
        {route.page === 'confirmation' && (
          <ConfirmationPage
            orderCode={orderCode}
            coMethod={coMethod}
            coName={coName}
            coPhone={coPhone}
            onContinue={() => { navigate('home'); setOrderCode('') }}
          />
        )}

        {/* Products / Category / Brand pages */}
        {(route.page === 'products' || route.page === 'category' || route.page === 'brand') && (
          <section className="section" style={{ paddingTop: 0 }}>
            <div className="section-header">
              <h2 className="section-title">
                {route.page === 'category' ? decodeURIComponent(route.param) : route.page === 'brand' ? decodeURIComponent(route.param) : 'All Products'}
              </h2>
              <span className="results-count">{filtered.length} item{filtered.length !== 1 ? 's' : ''}</span>
            </div>

            <div className="filters">
              {route.page !== 'category' && (
                <select className="filter-select" value={activeCategory} onChange={e => { setActiveCategory(e.target.value); setPage(1) }}>
                  <option value="">All Categories</option>
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              )}
              {route.page !== 'brand' && (
                <select className="filter-select" value={activeBrand} onChange={e => { setActiveBrand(e.target.value); setPage(1) }}>
                  <option value="">All Brands</option>
                  {BRANDS.map(b => <option key={b} value={b}>{b}</option>)}
                </select>
              )}
              <select className="filter-select" value={sort} onChange={e => setSort(e.target.value)}>
                <option value="default">Sort: Default</option>
                <option value="price-low">Price: Low to High</option>
                <option value="price-high">Price: High to Low</option>
                <option value="name">Name: A to Z</option>
              </select>
            </div>

            {pageItems.length === 0 ? (
              <div className="empty"><div className="empty-icon">📦</div><p>No products found. Try adjusting your search or filters.</p></div>
            ) : (
              <>
                <div className="product-grid">
                  {pageItems.map(p => <ProductCard key={p.id} product={p} onClick={() => openProduct(p)} onAdd={() => addToCart(p)} />)}
                </div>
                {pageCount > 1 && (
                  <div className="pagination">
                    <button className="page-btn" disabled={page === 1} onClick={() => setPage(p => p - 1)}>‹</button>
                    {Array.from({ length: pageCount }, (_, i) => i + 1)
                      .filter(p => p === 1 || p === pageCount || Math.abs(p - page) <= 2)
                      .map((p, idx, arr) => (
                        <span key={p}>
                          {idx > 0 && arr[idx - 1] !== p - 1 && <span style={{ color: 'var(--muted)', padding: '0 4px' }}>…</span>}
                          <button className={`page-btn ${page === p ? 'active' : ''}`} onClick={() => setPage(p)}>{p}</button>
                        </span>
                      ))}
                    <button className="page-btn" disabled={page === pageCount} onClick={() => setPage(p => p + 1)}>›</button>
                  </div>
                )}
              </>
            )}
          </section>
        )}
      </main>

      {/* Product Detail Modal */}
      {selectedProduct && (
        <div className="modal-overlay" onClick={() => setSelectedProduct(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setSelectedProduct(null)}><X size={18} /></button>
            <div className="modal-img">
              <ProductImage product={selectedProduct} />
            </div>
            <div className="modal-body">
              <div className="modal-brand">{selectedProduct.brand}</div>
              <h2 className="modal-name">{selectedProduct.name}</h2>
              {selectedProduct.model && <div className="modal-model">Model: {selectedProduct.model}</div>}
              {selectedProduct.description && <p className="modal-desc">{selectedProduct.description}</p>}
              {selectedProduct.price ? (
                <div className="modal-price">{formatNaira(selectedProduct.price)}</div>
              ) : (
                <div className="modal-por">Price on request</div>
              )}
              <div className="modal-actions">
                <button className="btn btn-primary" onClick={() => { addToCart(selectedProduct); setSelectedProduct(null); setCartOpen(true) }}>
                  <ShoppingCart size={16} /> Add to Cart
                </button>
                <button className="btn btn-outline" onClick={() => setSelectedProduct(null)}>Continue Shopping</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cart Panel */}
      {cartOpen && <div className="modal-overlay" onClick={() => setCartOpen(false)} />}
      <div className={`cart-panel ${cartOpen ? 'open' : ''}`}>
        <div className="cart-header">
          <span className="cart-title">Shopping Cart ({cartCount})</span>
          <button className="icon-btn" onClick={() => setCartOpen(false)}><X size={18} /></button>
        </div>
        {cart.length === 0 ? (
          <div className="cart-empty">
            <span className="cart-empty-icon">🛒</span>
            <p>Your cart is empty</p>
            <button className="btn btn-outline" onClick={() => setCartOpen(false)}>Browse Products</button>
          </div>
        ) : (
          <>
            <div className="cart-items">
              {cart.map(item => (
                <div key={item.product.id} className="cart-item">
                  <div className="cart-item-img">
                    <ProductImage product={item.product} />
                  </div>
                  <div className="cart-item-info">
                    <div className="cart-item-brand">{item.product.brand}</div>
                    <div className="cart-item-name">{item.product.name}</div>
                    {item.product.price ? (
                      <div className="cart-item-price">{formatNaira(item.product.price)}</div>
                    ) : (
                      <div className="cart-item-price" style={{ color: 'var(--muted)', fontSize: 12, fontStyle: 'italic' }}>Price on request</div>
                    )}
                    <div className="cart-qty">
                      <button className="qty-btn" onClick={() => updateQty(item.product.id, -1)}><Minus size={12} /></button>
                      <span className="qty-num">{item.qty}</span>
                      <button className="qty-btn" onClick={() => updateQty(item.product.id, 1)}><Plus size={12} /></button>
                    </div>
                  </div>
                  <button className="cart-remove" onClick={() => removeFromCart(item.product.id)}><Trash2 size={16} /></button>
                </div>
              ))}
            </div>
            <div className="cart-footer">
              <div className="cart-total">
                <span className="cart-total-label">Total</span>
                <span className="cart-total-value">{formatNaira(cartTotal)}</span>
              </div>
              <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} onClick={() => { setCartOpen(false); navigate('checkout') }}>
                Proceed to Checkout
              </button>
            </div>
          </>
        )}
      </div>

      {/* Toast */}
      {toast && <div className="toast">{toast}</div>}

      {/* Footer */}
      <footer className="footer">
        <div className="footer-inner">
          <div className="footer-brand">
            <div className="logo">
              <img className="brand-logo footer-logo" src="/goldtex-logo.jpg" alt="Goldtex International Company Ltd." />
              <span className="logo-name">Gold<span>tex</span><small>International Company Ltd.</small></span>
            </div>
            <p className="footer-tagline">Premium electronics, appliances, and sound systems for the way you live.</p>
            <p className="footer-company">GOLDTEX INTERNATIONAL COMPANY LTD</p>
          </div>
          <div className="footer-column"><strong>Shop</strong><button onClick={() => navigate('products')}>All products</button><button onClick={() => document.getElementById('categories')?.scrollIntoView({ behavior: 'smooth' })}>Categories</button><button onClick={() => document.getElementById('brands')?.scrollIntoView({ behavior: 'smooth' })}>Brands</button><button onClick={() => navigate('checkout')}>Checkout</button></div>
          <div className="footer-column"><strong>Support</strong><button onClick={handleContactClick}>Contact support</button><span>Order code support</span><span>Delivery or store pickup</span><span>Payment on confirmation</span></div>
          <div className="footer-column"><strong>Popular categories</strong>{allCategories.slice(0, 5).map(category => <button key={category.name} onClick={() => navigate('category', category.name)}>{category.name}</button>)}</div>
        </div>
        <div className="footer-copy">© {new Date().getFullYear()} Goldtex International Company Ltd. All rights reserved.</div>
      </footer>
    </>
  )
}

function ProductCard({ product, onClick, onAdd }: { product: Product; onClick: () => void; onAdd: () => void }) {
  return (
    <div className="product-card" onClick={onClick}>
      <ProductImage product={product} />
      <div className="product-info">
        <div className="product-brand">{product.brand}</div>
        <div className="product-name">{product.name}</div>
        {product.model && <div className="product-model">{product.model}</div>}
        {product.price ? <div className="product-price">{formatNaira(product.price)}</div> : <div className="product-por">Price on request</div>}
      </div>
      <div className="product-actions"><button className="add-to-cart" onClick={(e) => { e.stopPropagation(); onAdd() }}>Add to Cart</button></div>
    </div>
  )
}

function HomeProductSection({ title, eyebrow, products, onOpen, onAdd, onViewAll, sectionId, tint }: { title: string; eyebrow: string; products: Product[]; onOpen: (product: Product) => void; onAdd: (product: Product) => void; onViewAll?: () => void; sectionId?: string; tint?: 'blue' | 'cream' | 'grey' }) {
  return (
    <section className={`home-section${tint ? ` home-section-tint tint-${tint}` : ''}`} id={sectionId}>
      <div className="home-section-heading">
        <div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2></div>
        {onViewAll && <button className="section-link" onClick={onViewAll}>View all <ArrowUpRight size={15} /></button>}
      </div>
      <div className="product-grid">{products.map(product => <ProductCard key={product.id} product={product} onClick={() => onOpen(product)} onAdd={() => onAdd(product)} />)}</div>
    </section>
  )
}

interface CheckoutPageProps {
  cart: CartItem[]
  cartTotal: number
  coName: string; setCoName: (v: string) => void
  coPhone: string; setCoPhone: (v: string) => void
  coEmail: string; setCoEmail: (v: string) => void
  coMethod: 'delivery' | 'pickup'; setCoMethod: (v: 'delivery' | 'pickup') => void
  coAddress: string; setCoAddress: (v: string) => void
  coNotes: string; setCoNotes: (v: string) => void
  coErrors: Record<string, string>
  coSubmitting: boolean
  coError: string
  onSubmit: () => void
  onBack: () => void
  updateQty: (id: string, delta: number) => void
  removeFromCart: (id: string) => void
}

function CheckoutPage(props: CheckoutPageProps) {
  const { cart, cartTotal, coName, setCoName, coPhone, setCoPhone, coEmail, setCoEmail,
    coMethod, setCoMethod, coAddress, setCoAddress, coNotes, setCoNotes,
    coErrors, coSubmitting, coError, onSubmit, onBack, updateQty, removeFromCart } = props

  const pricedItems = cart.filter(i => i.product.price && i.product.price > 0)
  const porItems = cart.filter(i => !i.product.price || i.product.price === 0)

  if (cart.length === 0) {
    return (
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="empty">
          <div className="empty-icon">🛒</div>
          <p>Your cart is empty. Add some products first!</p>
          <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={onBack}>Browse Products</button>
        </div>
      </section>
    )
  }

  return (
    <section className="section" style={{ paddingTop: 0 }}>
      <div className="section-header">
        <h2 className="section-title">Checkout</h2>
        <button className="btn btn-outline" style={{ padding: '6px 14px', fontSize: 13 }} onClick={onBack}>
          <ArrowLeft size={14} /> Back to Shopping
        </button>
      </div>

      {porItems.length > 0 && (
        <div className="checkout-notice">
          Your cart includes {porItems.length} price-on-request item{porItems.length > 1 ? 's' : ''}.
          These will not be included in this order — please call us to enquire about them separately.
        </div>
      )}

      <div className="checkout-layout">
        <div className="checkout-form-section">
          <h3 className="checkout-section-title">Contact & Delivery Details</h3>

          <div className="form-group">
            <label className="form-label">Full Name *</label>
            <input className={`form-input ${coErrors.name ? 'has-error' : ''}`} type="text" value={coName} onChange={e => setCoName(e.target.value)} placeholder="John Doe" />
            {coErrors.name && <span className="form-error">{coErrors.name}</span>}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Phone Number *</label>
              <input className={`form-input ${coErrors.phone ? 'has-error' : ''}`} type="tel" value={coPhone} onChange={e => setCoPhone(e.target.value)} placeholder="0801 234 5678" />
              {coErrors.phone && <span className="form-error">{coErrors.phone}</span>}
            </div>
            <div className="form-group">
              <label className="form-label">Email (optional)</label>
              <input className="form-input" type="email" value={coEmail} onChange={e => setCoEmail(e.target.value)} placeholder="you@example.com" />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Delivery Method *</label>
            <div className="delivery-options">
              <button type="button" className={`delivery-card ${coMethod === 'delivery' ? 'selected' : ''}`} onClick={() => setCoMethod('delivery')}>
                <Truck size={20} /><span className="delivery-card-title">Delivery</span><span className="delivery-card-desc">We deliver to your address</span>
              </button>
              <button type="button" className={`delivery-card ${coMethod === 'pickup' ? 'selected' : ''}`} onClick={() => setCoMethod('pickup')}>
                <Store size={20} /><span className="delivery-card-title">Pickup</span><span className="delivery-card-desc">Collect from our store</span>
              </button>
            </div>
          </div>

          {coMethod === 'delivery' && (
            <div className="form-group">
              <label className="form-label">Delivery Address *</label>
              <textarea className={`form-input form-textarea ${coErrors.address ? 'has-error' : ''}`} value={coAddress} onChange={e => setCoAddress(e.target.value)} placeholder="House number, street, area, city, state" rows={3} />
              {coErrors.address && <span className="form-error">{coErrors.address}</span>}
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Order Notes (optional)</label>
            <textarea className="form-input form-textarea" value={coNotes} onChange={e => setCoNotes(e.target.value)} placeholder="Any special instructions for your order..." rows={2} />
          </div>
        </div>

        <div className="checkout-summary">
          <h3 className="checkout-section-title">Order Summary</h3>
          <div className="summary-items">
            {pricedItems.map(item => (
              <div key={item.product.id} className="summary-item">
                <div className="summary-item-img"><ProductImage product={item.product} /></div>
                <div className="summary-item-info">
                  <div className="summary-item-name">{item.product.name}</div>
                  <div className="summary-item-brand">{item.product.brand}</div>
                  <div className="summary-item-price">{formatNaira(item.product.price!)} × {item.qty}</div>
                  <div className="summary-item-controls">
                    <button className="qty-btn" onClick={() => updateQty(item.product.id, -1)}><Minus size={10} /></button>
                    <span className="qty-num">{item.qty}</span>
                    <button className="qty-btn" onClick={() => updateQty(item.product.id, 1)}><Plus size={10} /></button>
                    <button className="summary-remove" onClick={() => removeFromCart(item.product.id)}><Trash2 size={12} /></button>
                  </div>
                </div>
                <div className="summary-item-total">{formatNaira((item.product.price || 0) * item.qty)}</div>
              </div>
            ))}
          </div>
          <div className="summary-totals">
            <div className="summary-row"><span>Subtotal</span><span>{formatNaira(cartTotal)}</span></div>
            <div className="summary-row"><span>Delivery Fee</span><span style={{ color: 'var(--muted)' }}>To be confirmed</span></div>
            <div className="summary-row summary-grand"><span>Total</span><span>{formatNaira(cartTotal)}</span></div>
          </div>

          {coError && <div className="checkout-error-box">{coError}</div>}

          <button className="btn btn-primary checkout-submit-btn" disabled={coSubmitting || pricedItems.length === 0} onClick={onSubmit}>
            {coSubmitting ? <><Loader size={16} className="spin" /> Placing Order…</> : 'Place Order'}
          </button>
          <p className="checkout-note">Payment is confirmed after order placement. We'll contact you to arrange payment and delivery.</p>
        </div>
      </div>
    </section>
  )
}

function ConfirmationPage({ orderCode, coMethod, coName, coPhone, onContinue }: {
  orderCode: string
  coMethod: 'delivery' | 'pickup'
  coName: string
  coPhone: string
  onContinue: () => void
}) {
  return (
    <section className="section" style={{ paddingTop: 0 }}>
      <div className="confirmation">
        <div className="confirmation-icon"><Check size={48} /></div>
        <h2 className="confirmation-title">Order Placed Successfully!</h2>
        <p className="confirmation-subtitle">Thank you{coName ? `, ${coName}` : ''}. Your order has been received.</p>

        <div className="confirmation-card">
          <div className="confirmation-label">Your Order Code</div>
          <div className="confirmation-code">{orderCode}</div>
          <p className="confirmation-instructions">
            Save this code — you'll need it when we contact you to arrange payment and{' '}
            {coMethod === 'delivery' ? 'delivery' : 'pickup'}.
          </p>
          <div className="confirmation-details">
            <div className="confirmation-detail-row"><span>Contact</span><span>{coPhone}</span></div>
            <div className="confirmation-detail-row"><span>Delivery</span><span>{coMethod === 'delivery' ? 'Home Delivery' : 'Store Pickup'}</span></div>
            <div className="confirmation-detail-row"><span>Payment</span><span>Pending — we'll reach out to confirm</span></div>
          </div>
        </div>

        <button className="btn btn-primary confirmation-continue" onClick={onContinue}>Continue Shopping</button>
      </div>
    </section>
  )
}
