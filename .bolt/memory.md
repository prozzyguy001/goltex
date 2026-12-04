# Project memory

## Product intent & audience

- No-login electronics store where anonymous customers browse and order products without accounts
- Official business name: **Goldtex International Company Ltd.** (exact spelling, shown in header next to logo and in footer)
- 571 products seeded in database; some items are price-on-request and excluded from checkout (require manual quote)
- Customers receive an order code (format `GT-A1B2C3D4`) and are contacted for payment/delivery arrangement
- Initial order status is "Awaiting Payment"

## Brand personality & voice

- Order code prefix "GT" aligns with Goldtex branding
- Checkout confirmation tone is instructional and reassuring — tells customer next steps (store will contact them)
- Marketing copy tone: welcoming, professional, trust-focused ("Quality You Can Trust. Value You Deserve." tagline)

## Visual design & UX direction

- Vite + React + TypeScript stack; `.tsx` components, plain CSS files for styling
- lucide-react used for icons; custom type declarations maintained in a declaration file for icon types
- Header displays logo with full business name beside it, bold and professional; name remains visible on mobile (text shrinks, never hidden)
- Brand palette: gold, black, white
- Homepage hero is a collage of five genuine catalogue products (TV, fridge, AC, cooker, washing machine) in tiles with soft shadows and hover lift; tapping a tile opens product details. No floating product card or overlaid name/price/"Featured" label
- Six product sections on homepage, each with a subtle tinted band (light blue / cream / grey): Popular products, Home appliances, Audio & sound systems, Air conditioners, Refrigerators & freezers, Cookers & kitchen appliances — each with a "View all" link
- Product grids: 4 columns desktop → 2 on phones; tinted sections are full-bleed rounded bands; hero collage stacks on mobile
- Existing sections preserved: trust strip, categories, promo banner, brands, latest arrivals, services
- Mobile-only welcome/intro block (dark black bg, gold accents, white text) added between hero and trust strip; hidden on desktop (720px breakpoint); no complex animations
- Cart panel is a slide-out/sidebar routing to checkout via "Proceed to Checkout"; checkout has contact form (name, phone), delivery method (home vs pickup), order summary; address required only for home delivery; confirmation shows order code + next steps
- Price-on-request items show a notice instead of being checkout-able
- Static testimonials section added between the brands strip and the CTA ("What our customers say."): four review cards with gold star ratings, comment, customer name/city, and purchased item; cards stack to two columns on phones
- Testimonial content is sample/placeholder data stored in `data.ts` — to be replaced with real customer feedback later (possibly DB-backed)
- User values targeted, minimal-change corrections — preserve existing layout, colors, and styling; never redesign or remove content unless asked; mobile/desktop designs should stay independent where possible

## Decisions, constraints & rationale

- Supabase backend with RLS policies on all tables
- Products table locked to read-only for anon (no INSERT/UPDATE/DELETE through the website)
- Orders created via a PostgreSQL SECURITY DEFINER RPC validating inputs server-side — prevents client-side price/quantity tampering; anon has no direct INSERT on orders/order_items
- Security advisor warnings on the RPC are expected and accepted (returns only order code, no sensitive data)
- All homepage imagery must be genuine catalogue images — no fabricated/placeholder product visuals (testimonial text placeholders accepted, no fake product images)
- User rejects complicated animations, excessive graphics, or unnecessary sections — prefers simple, clean additions
- Build is verified passing before considering work complete

## Open questions & assumptions

- Payment is handled offline/externally — no payment gateway integration
- Admin/fulfillment workflow for reviewing orders not yet built
- No inventory deduction logic — unclear if stock levels are tracked
- Delivery fee calculation not mentioned — assumes free or manual
- No authentication system for admin to manage products or view orders
- Reviews are hardcoded samples; undecided whether they will be replaced manually or sourced from the database