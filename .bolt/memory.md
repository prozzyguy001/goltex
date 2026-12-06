# Project memory

## Product intent & audience

- No-login electronics store where anonymous customers browse and order products without accounts
- Official business name: **Goldtex International Company Ltd.** (exact spelling, shown in header next to logo and in footer)
- 571 products seeded in database; some items are price-on-request and excluded from checkout (require manual quote)
- Customers receive an order code (format `GT-XXXXXXXX`) and are contacted for payment/delivery; initial status "Awaiting Payment" / "Pending Payment"
- Admin dashboard (route `#/admin`, discreet "Staff" footer link) for the owner: manage products, categories, orders, settings; owner email is **goldtexhub1@gmail.com**
- Customer care: phone + CALL US and CHAT ON WHATSAPP buttons on homepage and footer (WhatsApp +234 803 590 8316)

## Brand personality & voice

- Order code prefix "GT" aligns with Goldtex branding
- Checkout confirmation tone is instructional and reassuring — tells customer next steps (store will contact them)
- Marketing copy tone: welcoming, professional, trust-focused ("Quality You Can Trust. Value You Deserve." tagline)

## Visual design & UX direction

- Vite + React + TypeScript; `.tsx` components, plain CSS; lucide-react icons with custom type declarations
- Brand palette: gold, black, white
- Header shows logo with full business name beside it; name stays visible on mobile (shrinks, never hidden)
- Hero: collage of five genuine catalogue products (TV, fridge, AC, cooker, washing machine) in tiles with soft shadows and hover lift; no floating card or overlaid name/price/"Featured" label
- Six homepage sections with subtle tinted bands (light blue/cream/grey): Popular products, Home appliances, Audio & sound systems, Air conditioners, Refrigerators & freezers, Cookers & kitchen appliances — each with "View all"
- Grids: 4 cols desktop → 2 on phones; full-bleed rounded bands; hero stacks on mobile
- Preserved sections: trust strip, categories, promo banner, brands, latest arrivals, services
- Mobile-only welcome block (black bg, gold accents, white text) between hero and trust strip; hidden on desktop (720px breakpoint); no complex animations
- Checkout: cart → checkout form (name, phone, delivery home vs pickup; address only for home delivery) → payment page showing bank details (Moniepoint, account 5006095965, Goldtex Electronics) in large type, exact amount, COPY ACCOUNT NUMBER button, instruction message, and green SEND PAYMENT PROOF ON WHATSAPP button opening WhatsApp with prefilled order details
- Price-on-request items show a notice instead of checkout
- Static testimonials ("What our customers say.") between brands strip and CTA: four cards with gold stars, name/city, purchased item; stack to two columns on phones; placeholder data in `data.ts`
- User values targeted, minimal-change corrections; never redesign or remove content unless asked; mobile/desktop designs independent where possible

## Decisions, constraints & rationale

- Supabase backend with RLS on all tables; products read-only for anon
- Orders created via SECURITY DEFINER RPC validating inputs server-side (no client price/quantity tampering); anon has no direct INSERT on orders/order_items
- Admin auth: real Supabase email/password; one-time bootstrap locked so only goldtexhub1@gmail.com can claim the first owner slot; admin check enforced in DB, not just UI
- Closed leftover RLS hole where any signed-in user could read/update all orders (`USING (true)`); admin tables have zero public access; earlier over-broad grants removed
- Security advisor warnings on the RPC are expected/accepted (returns only order code); two INFO items are intentional deny-by-default tables
- **First-admin bootstrap completed and verified (resolved):** original signup failed because "Confirm email" was ON in Supabase Auth — the account was created but unconfirmed, so no session existed and the bootstrap RPC failed. Account was confirmed and registered as owner-admin directly; setup slot is now taken and the setup option no longer appears. Owner must sign in (not sign up) with the password from the first attempt; if forgotten, offer a reset — never a new signup. User was advised to toggle "Confirm email" OFF to prevent recurrence.
- Order statuses: Pending Payment → Payment Under Review → Payment Confirmed → Processing → Ready for Delivery → Delivered, plus Cancelled; nothing auto-marked paid
- Settings stored in DB feed checkout: bank details and WhatsApp number
- All imagery must be genuine catalogue images — no fabricated visuals (testimonial text placeholders accepted)
- User rejects complicated animations/excess graphics; build must pass before work is considered complete
- Do not delete existing products, orders, or customer data; do not weaken security or allow other emails to become admins

## Open questions & assumptions

- Payment is offline/manual (bank transfer via Moniepoint + WhatsApp proof); no gateway integration
- Inventory deduction logic not implemented — unclear if stock levels are tracked
- Delivery fee calculation not mentioned — assumes free or manual
- Testimonials are hardcoded samples; undecided whether replaced manually or DB-backed
- Admin dashboard tab set exists (Overview, Orders, Products, Categories, Settings); customer/inventory management tabs may still be needed for full parity with owner's request
- Unclear whether user has toggled "Confirm email" OFF in Supabase; if admin sign-in fails next turn, suspect forgotten password (offer reset) rather than a new bootstrap