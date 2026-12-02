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

## Visual design & UX direction

- Vite + React + TypeScript stack; `.tsx` components, plain CSS files for styling
- lucide-react used for icons; custom type declarations maintained in a declaration file for icon types
- Header displays logo with the full business name beside it, bold and professional; business name must remain visible on mobile (text shrinks to fit rather than being hidden)
- Footer also displays the business name; tagline previously said "Electronics", replaced by the name
- Cart panel is a slide-out/sidebar that routes to checkout via "Proceed to Checkout" button
- Checkout page includes: contact form (name, phone), delivery method selection (home delivery vs store pickup), order summary with item quantities
- Form validation: name and phone required; delivery address required only when home delivery chosen
- Confirmation screen shows order code and next-step guidance
- Price-on-request items show a notice instead of being checkout-able
- User values targeted, minimal-change corrections — preserve existing layout, colors, and styling; never redesign or remove content unless asked

## Decisions, constraints & rationale

- Supabase backend with RLS policies on all tables
- Products table locked to read-only for anon (no INSERT/UPDATE/DELETE through the website)
- Orders created via a PostgreSQL SECURITY DEFINER RPC function that validates inputs server-side — prevents client-side price/quantity tampering
- Anon has no direct INSERT access to orders or order_items; all writes go through the RPC
- Security advisor warnings on the SECURITY DEFINER function are expected and accepted, since the function only creates orders and returns an order code without exposing sensitive data
- Build is verified passing before considering work complete

## Open questions & assumptions

- Payment is handled offline/externally — no payment gateway integration in app
- Admin/fulfillment workflow for reviewing orders is not yet built (orders exist in DB with "Awaiting Payment" status)
- No inventory deduction logic mentioned — unclear if stock levels are tracked or decremented
- Delivery fee calculation not mentioned — assumes free or manually handled
- No authentication system for admin to manage products or view orders securely