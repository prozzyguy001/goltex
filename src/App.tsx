import { useState, useEffect, useMemo, useCallback } from 'react'
import { Search, ShoppingCart, X, Plus, Minus, Trash2, ArrowLeft, Check, Truck, Store, Loader, UserRound, ChevronRight, ShieldCheck, Headphones, Star, Award, PackageCheck, ArrowRight, Tag, Phone, Copy, MessageCircle, Lock, RefreshCw } from 'lucide-react'
import { supabase } from './supabase'
import { ProductImage } from './ProductImage'
import { Product, CATEGORIES, BRANDS, TESTIMONIALS, BANK_DETAILS, BUSINESS_PHONE_DISPLAY, WHATSAPP_NUMBER, whatsappUrl, formatNaira } from './data'

const PAGE_SIZE = 24
const ORDER_STATUSES = ['Pending Payment', 'Payment Under Review', 'Payment Confirmed', 'Processing', 'Ready for Delivery', 'Delivered', 'Cancelled']
const STATUS_COLORS: Record<string, string> = {
  'Pending Payment': '#b8860b',
  'Payment Under Review': '#1a6fb5',
  'Payment Confirmed': '#198754',
  'Processing': '#1a6fb5',
  'Ready for Delivery': '#198754',
  'Delivered': '#198754',
  'Cancelled': '#c53b3b',
}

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
  const [orderTotal, setOrderTotal] = useState(0)
  const [orderSummary, setOrderSummary] = useState<CartItem[]>([])
  const [copied, setCopied] = useState(false)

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
    setOrderTotal(cart.reduce((s, i) => s + (i.product.price || 0) * i.qty, 0))
    setOrderSummary(cart.filter(i => i.product.price && i.product.price > 0))
    setCart([])
    navigate('payment')
  }, [cart, coName, coPhone, coEmail, coMethod, coAddress, coNotes])

  const copyAccountNumber = useCallback(() => {
    const done = () => { setCopied(true); setToast('Account number copied'); setTimeout(() => setCopied(false), 2000) }
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(BANK_DETAILS.accountNumber).then(done).catch(() => done())
    } else { done() }
  }, [])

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
  // Hero showcase: one premium product — a large TV if available, otherwise the first featured item
  const heroProduct = useMemo(() => {
    const tvs = products.filter(p => p.category === 'Televisions' && p.image)
    const pick = tvs.find(p => /86|98|75|65/i.test(p.name || '')) || tvs[0]
    return pick || featured[0] || products[0] || null
  }, [products, featured])

  const searchSuggestions = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return []
    return products.filter(p => [p.name, p.model, p.brand, p.category].some(value => value?.toLowerCase().includes(query))).slice(0, 6)
  }, [products, search])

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
            <div className="hero-badge"><Star size={13} /> Goldtex International Company Ltd.</div>
            <h1>Upgrade Your World. <span>Experience Better Living.</span></h1>
            <p>Discover a world of quality electronics and home appliances at Goldtex International Company Ltd. From everyday essentials to modern technology, we bring you quality products, trusted brands and great value you can count on.</p>
            <div className="hero-actions">
              <button className="btn btn-primary" onClick={() => navigate('products')}>Explore Our Store <ArrowRight size={16} /></button>
              <button className="btn btn-outline" onClick={handleContactClick}>Contact Us</button>
            </div>
            <div className="hero-proof">
              <span><ShieldCheck size={17} /> Quality products</span>
              <span><Truck size={17} /> Delivery or pickup</span>
              <span><PackageCheck size={17} /> Trusted brands</span>
            </div>
          </div>
          <div className="home-hero-visual">
            {heroProduct ? (
              <div className="hero-showcase">
                <ProductImage product={heroProduct} />
              </div>
            ) : <div className="hero-visual-empty">Goldtex Electronics</div>}
          </div>
        </section>
      )}

      {/* Main Content */}
      <main className="container" style={{ padding: showHero ? '0 16px' : '24px 16px' }}>

        {route.page === 'home' && (
          <>
            {/* Business introduction */}
            <section className="business-intro">
              <span className="intro-eyebrow">Goldtex International Company Ltd.</span>
              <h2>More Than Just Electronics. <em>It's Better Living.</em></h2>
              <p>At Goldtex International Company Ltd., we believe quality technology should make everyday life easier and better. Explore a wide selection of electronics and home appliances, carefully selected to bring convenience, comfort and value to your home.</p>
              <button className="btn btn-primary" onClick={() => navigate('products')}>Discover our products <ArrowRight size={15} /></button>
            </section>

            {/* Trust / why shop with us */}
            <section className="why-us">
              <div className="home-section-heading why-us-heading">
                <div><span className="eyebrow">Why shop with Goldtex</span><h2>The Goldtex promise</h2></div>
              </div>
              <div className="why-us-grid">
                <div className="why-card"><Award size={26} /><strong>Quality Products</strong><small>Every item is carefully selected and built to last.</small></div>
                <div className="why-card"><ShieldCheck size={26} /><strong>Trusted Brands</strong><small>Authorised products from names you know and trust.</small></div>
                <div className="why-card"><Tag size={26} /><strong>Great Value</strong><small>Fair, transparent pricing with no hidden costs.</small></div>
                <div className="why-card"><Headphones size={26} /><strong>Customer Support</strong><small>Real people, ready to help before and after you buy.</small></div>
                <div className="why-card"><ShoppingCart size={26} /><strong>Convenient Shopping</strong><small>Order in minutes — delivery or store pickup available.</small></div>
              </div>
            </section>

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

            {/* Customer reviews */}
            <section className="testimonials">
              <div className="home-section-heading why-us-heading">
                <div><span className="eyebrow">Customer reviews</span><h2>What our customers say</h2></div>
              </div>
              <div className="testimonials-grid">
                {TESTIMONIALS.map(t => (
                  <div key={t.name} className="testimonial-card">
                    <div className="testimonial-stars">
                      {Array.from({ length: 5 }, (_, i) => (
                        <Star key={i} size={14} style={i >= t.rating ? { fill: 'none', color: 'var(--line)' } : undefined} />
                      ))}
                    </div>
                    <p className="testimonial-text">“{t.text}”</p>
                    <div className="testimonial-footer">
                      <span className="testimonial-name">{t.name} — {t.location}</span>
                      <span className="testimonial-meta">Purchased: {t.purchased}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Customer care */}
            <section className="customer-care" id="customer-care">
              <div className="customer-care-inner">
                <span className="eyebrow">Customer care</span>
                <h2>Need Assistance? We're Here to Help!</h2>
                <p>For enquiries, product information, order assistance or any questions, feel free to contact our customer care team.</p>
                <div className="customer-care-phone"><Phone size={18} /> {BUSINESS_PHONE_DISPLAY} <small>· Call or WhatsApp</small></div>
                <div className="customer-care-actions">
                  <a className="btn btn-primary" href={`tel:+${WHATSAPP_NUMBER}`}><Phone size={15} /> CALL US</a>
                  <a className="btn btn-whatsapp" href={whatsappUrl('Hello Goldtex, I have an enquiry about your products.')} target="_blank" rel="noreferrer"><MessageCircle size={15} /> CHAT ON WHATSAPP</a>
                </div>
              </div>
            </section>

            {/* Call to action */}
            <section className="cta-band">
              <div className="cta-band-inner">
                <h3>Ready to Experience Better Shopping?</h3>
                <p>Find the electronics and home appliances you need, all in one place.</p>
                <button className="btn btn-light" onClick={() => navigate('products')}>Shop Now <ArrowRight size={15} /></button>
              </div>
            </section>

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
          </>
        )}

        {/* Admin dashboard */}
        {route.page === 'admin' && <AdminDashboard />}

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

        {/* Bank transfer payment instructions page */}
        {route.page === 'payment' && orderCode && (
          <PaymentInstructionsPage
            orderCode={orderCode}
            orderTotal={orderTotal}
            items={orderSummary}
            coName={coName}
            coPhone={coPhone}
            coMethod={coMethod}
            copied={copied}
            onCopy={copyAccountNumber}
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
          <div className="footer-column"><strong>Support</strong><a href={`tel:+${WHATSAPP_NUMBER}`}>Call: {BUSINESS_PHONE_DISPLAY}</a><a href={whatsappUrl('Hello Goldtex, I have an enquiry about your products.')} target="_blank" rel="noreferrer">WhatsApp: {BUSINESS_PHONE_DISPLAY}</a><button onClick={handleContactClick}>Contact support</button><span>Order code support</span><span>Delivery or store pickup</span></div>
          <div className="footer-column"><strong>Popular categories</strong>{allCategories.slice(0, 5).map(category => <button key={category.name} onClick={() => navigate('category', category.name)}>{category.name}</button>)}</div>
        </div>
        <div className="footer-copy">© {new Date().getFullYear()} Goldtex International Company Ltd. All rights reserved. <a className="footer-admin-link" href="#/admin">Staff</a></div>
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

function PaymentInstructionsPage({ orderCode, orderTotal, items, coName, coPhone, coMethod, copied, onCopy, onContinue }: {
  orderCode: string
  orderTotal: number
  items: CartItem[]
  coName: string
  coPhone: string
  coMethod: 'delivery' | 'pickup'
  copied: boolean
  onCopy: () => void
  onContinue: () => void
}) {
  const waMessage = `Hello Goldtex, I have placed an order on your website and completed my bank transfer. Please find my order details below. I am sending my payment receipt for confirmation and would like to proceed with delivery arrangements.\n\nName: ${coName}\nOrder Number: ${orderCode}\nPhone: ${coPhone}\nDelivery: ${coMethod === 'delivery' ? 'Home delivery' : 'Store pickup'}\n\nItems ordered:\n${items.map(i => `• ${i.product.name}${i.product.model ? ` (${i.product.model})` : ''} x ${i.qty} — ${formatNaira((i.product.price || 0) * i.qty)}`).join('\n')}\n\nTotal Amount: ${formatNaira(orderTotal)}\n\nI have transferred ${formatNaira(orderTotal)} to your ${BANK_DETAILS.bank} account. Please find my payment receipt attached.`

  return (
    <section className="section" style={{ paddingTop: 0 }}>
      <div className="confirmation">
        <div className="confirmation-icon"><Check size={48} /></div>
        <h2 className="confirmation-title">Order Received Successfully!</h2>
        <p className="confirmation-subtitle">Thank you{coName ? `, ${coName}` : ''}. Please complete your bank transfer below.</p>

        <div className="confirmation-card">
          <div className="confirmation-label">Your Order Number</div>
          <div className="confirmation-code">{orderCode}</div>
        </div>

        <div className="pay-card">
          <h3 className="pay-title">Pay by Bank Transfer</h3>
          <div className="pay-total">
            <span>Amount to transfer</span>
            <strong>{formatNaira(orderTotal)}</strong>
          </div>
          <div className="pay-details">
            <div className="pay-row"><span>Bank</span><strong>{BANK_DETAILS.bank}</strong></div>
            <div className="pay-row">
              <span>Account Number</span>
              <strong className="pay-account">{BANK_DETAILS.accountNumber}</strong>
            </div>
            <div className="pay-row"><span>Account Name</span><strong>{BANK_DETAILS.accountName}</strong></div>
          </div>
          <button className="btn btn-outline pay-copy-btn" onClick={onCopy}>
            {copied ? <><Check size={15} /> Copied!</> : <><Copy size={15} /> COPY ACCOUNT NUMBER</>}
          </button>
          <p className="pay-instructions">
            Please transfer the exact order amount to the bank account provided above.
            After completing your transfer, send your payment receipt to us on WhatsApp
            for confirmation and delivery arrangements.
          </p>
        </div>

        <a
          className="btn btn-whatsapp pay-whatsapp-btn"
          href={whatsappUrl(waMessage)}
          target="_blank"
          rel="noreferrer"
        >
          <MessageCircle size={18} /> SEND PAYMENT PROOF ON WHATSAPP
        </a>

        <div className="confirmation-card pay-status-card">
          <p className="confirmation-instructions">
            Your order has been received. Please complete your bank transfer and contact us
            on WhatsApp with your payment receipt. Your order will be processed after payment confirmation.
          </p>
          <div className="confirmation-details">
            <div className="confirmation-detail-row"><span>Contact</span><span>{coPhone}</span></div>
            <div className="confirmation-detail-row"><span>Delivery</span><span>{coMethod === 'delivery' ? 'Home Delivery' : 'Store Pickup'}</span></div>
            <div className="confirmation-detail-row"><span>Payment</span><span>Pending Payment</span></div>
          </div>
        </div>

        <button className="btn btn-outline confirmation-continue" onClick={onContinue}>Continue Shopping</button>
      </div>
    </section>
  )
}

const ADMIN_PASSCODE_KEY = 'goldtex-admin-passcode'

interface AdminOrderItem { product_name: string; model: string; quantity: number; unit_price_ngn: number; line_total_ngn: number }
interface AdminOrder {
  order_code: string
  customer_name: string
  phone: string
  email: string | null
  delivery_method: string
  delivery_address: string | null
  notes: string | null
  subtotal_ngn: number
  total_ngn: number
  status: string
  items: AdminOrderItem[]
  created_at: string
}

function AdminDashboard() {
  const [passcode, setPasscode] = useState('')
  const [signedIn, setSignedIn] = useState(() => sessionStorage.getItem(ADMIN_PASSCODE_KEY) === '1')
  const [passcodeError, setPasscodeError] = useState('')
  const [orders, setOrders] = useState<AdminOrder[] | null>(null)
  const [loadingOrders, setLoadingOrders] = useState(false)
  const [listError, setListError] = useState('')
  const [updatingCode, setUpdatingCode] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  const loadOrders = useCallback(async (pc: string) => {
    setLoadingOrders(true)
    setListError('')
    const { data, error: err } = await supabase.rpc('goldtex_admin_orders', { p_passcode: pc })
    setLoadingOrders(false)
    if (err) {
      if (err.message.includes('Invalid admin passcode')) { sessionStorage.removeItem(ADMIN_PASSCODE_KEY); setSignedIn(false); setPasscode('') }
      else setListError(err.message || 'Could not load orders')
      return
    }
    setOrders((data as AdminOrder[]) || [])
  }, [])

  useEffect(() => {
    if (!signedIn) return
    const pc = sessionStorage.getItem(ADMIN_PASSCODE_KEY)
    if (pc) loadOrders(pc)
    else setSignedIn(false)
  }, [signedIn, loadOrders])

  const handleSignIn = async () => {
    setPasscodeError('')
    setLoadingOrders(true)
    const { data, error: err } = await supabase.rpc('goldtex_admin_orders', { p_passcode: passcode })
    setLoadingOrders(false)
    if (err) { setPasscodeError(err.message.includes('Invalid admin passcode') ? 'Incorrect passcode. Please try again.' : err.message); return }
    sessionStorage.setItem(ADMIN_PASSCODE_KEY, passcode)
    setOrders((data as AdminOrder[]) || [])
    setSignedIn(true)
  }

  const updateStatus = async (orderCode: string, status: string) => {
    const pc = sessionStorage.getItem(ADMIN_PASSCODE_KEY)
    if (!pc) { setSignedIn(false); return }
    setUpdatingCode(orderCode)
    const { error: err } = await supabase.rpc('goldtex_admin_update_order_status', { p_passcode: pc, p_order_code: orderCode, p_status: status })
    setUpdatingCode('')
    if (err) { setListError(err.message || 'Could not update order'); return }
    setOrders(prev => prev ? prev.map(o => o.order_code === orderCode ? { ...o, status } : o) : prev)
  }

  if (!signedIn) {
    return (
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="admin-login">
          <div className="admin-login-card">
            <div className="admin-login-icon"><Lock size={26} /></div>
            <h2>Admin Dashboard</h2>
            <p>Enter the admin passcode to view and manage customer orders.</p>
            <input
              className={`form-input ${passcodeError ? 'has-error' : ''}`}
              type="password"
              value={passcode}
              onChange={e => setPasscode(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleSignIn() }}
              placeholder="Admin passcode"
            />
            {passcodeError && <span className="form-error">{passcodeError}</span>}
            <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={loadingOrders || !passcode} onClick={handleSignIn}>
              {loadingOrders ? <><Loader size={16} className="spin" /> Checking…</> : 'Sign In'}
            </button>
          </div>
        </div>
      </section>
    )
  }

  const shown = (orders || []).filter(o => !statusFilter || o.status === statusFilter)

  return (
    <section className="section" style={{ paddingTop: 0 }}>
      <div className="section-header">
        <h2 className="section-title">Admin Dashboard</h2>
        <div style={{ display: 'flex', gap: 8 }}>
          <select className="filter-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
            <option value="">All Statuses</option>
            {ORDER_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <button className="btn btn-outline" style={{ padding: '6px 14px', fontSize: 13 }} disabled={loadingOrders} onClick={() => { const pc = sessionStorage.getItem(ADMIN_PASSCODE_KEY); if (pc) loadOrders(pc) }}><RefreshCw size={14} className={loadingOrders ? 'spin' : ''} /> Refresh</button>
        </div>
      </div>

      {listError && <div className="checkout-error-box" style={{ marginBottom: 16 }}>{listError}</div>}

      {loadingOrders && !orders ? (
        <div className="loading"><div className="spinner" /> Loading orders…</div>
      ) : shown.length === 0 ? (
        <div className="empty"><div className="empty-icon">📋</div><p>No orders found{statusFilter ? ` with status "${statusFilter}"` : ' yet'}.</p></div>
      ) : (
        <div className="admin-orders">
          {shown.map(o => (
            <div key={o.order_code} className="admin-order-card">
              <div className="admin-order-head">
                <div>
                  <span className="admin-order-code">{o.order_code}</span>
                  <span className="admin-order-status" style={{ color: STATUS_COLORS[o.status] || 'var(--muted)', borderColor: STATUS_COLORS[o.status] || 'var(--muted)' }}>{o.status}</span>
                </div>
                <span className="admin-order-date">{new Date(o.created_at).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })}</span>
              </div>
              <div className="admin-order-customer">
                <strong>{o.customer_name}</strong> · {o.phone}{o.email ? ` · ${o.email}` : ''}
                <small>{o.delivery_method === 'delivery' ? `Delivery — ${o.delivery_address}` : 'Store pickup'}{o.notes ? ` · Notes: ${o.notes}` : ''}</small>
              </div>
              <div className="admin-order-items">
                {o.items.map((it, idx) => (
                  <div key={idx} className="admin-order-item"><span>{it.product_name}{it.model ? ` (${it.model})` : ''} × {it.quantity}</span><span>{formatNaira(it.line_total_ngn)}</span></div>
                ))}
              </div>
              <div className="admin-order-foot">
                <div className="admin-order-total">Total: {formatNaira(o.total_ngn)}</div>
                <select
                  className="filter-select admin-status-select"
                  value={o.status}
                  disabled={updatingCode === o.order_code}
                  onChange={e => updateStatus(o.order_code, e.target.value)}
                >
                  {ORDER_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
