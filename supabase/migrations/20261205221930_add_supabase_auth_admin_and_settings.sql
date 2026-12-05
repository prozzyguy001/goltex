/*
# Admin authentication (Supabase Auth) + full admin data model

1. New Tables
- `admin_users`: rows authorizing an authenticated Supabase Auth user as an
  administrator. Columns: `id` (uuid, primary key, references auth.users),
  `created_at`. RLS is enabled with NO policies, so nobody can read or write it
  through the Data API; it is only consulted by the SECURITY DEFINER function
  `is_admin()`.

2. New Functions (SECURITY DEFINER)
- `is_admin()`: returns TRUE only when the signed-in user (auth.uid()) has a
  row in `admin_users`. Used by all admin RLS policies.
- `admin_set_order_status(p_order_code, p_status)`: lets a signed-in admin move
  an order through the lifecycle (Pending Payment, Payment Under Review,
  Payment Confirmed, Processing, Ready for Delivery, Delivered, Cancelled).
  It validates the status against an allowlist and keeps the legacy
  `payment_status` / `fulfilment_status` columns in sync. Payment is NEVER
  marked received automatically — only when the admin explicitly chooses a
  paid/confirmed status.

3. Modified Tables
- `goldtex_orders` + `goldtex_order_items`: RLS policies added so signed-in
  admins can SELECT orders and their items. Customers (anon) keep zero direct
  access; order creation still goes through the `create_goldtex_order` RPC.
- `products`: RLS policy + column-scoped UPDATE grant so signed-in admins can
  edit price, visibility, featured flag, sort order and product text. Anon
  read access is unchanged; `source_price` and other internal columns are NOT
  updatable through the grant.

4. New Tables (settings)
- `category_settings`: one row per product category with a `hidden` flag so an
  admin can hide a category from the storefront. Seeded with all 15 categories.
  Public SELECT (storefront needs it), admin-only UPDATE.
- `business_settings`: key/value store for business-level settings (bank
  account, WhatsApp number). Public SELECT so checkout can display current
  details, admin-only UPDATE. Seeded with Moniepoint 5006095965 /
  Goldtex Electronics / WhatsApp +2348035908316.

5. Removed
- The passcode-based RPCs `goldtex_admin_orders` and
  `goldtex_admin_update_order_status` are dropped (replaced by real
  authentication + RLS). The `goldtex_admin_config` passcode row is deleted;
  the table remains only as an internal store and keeps RLS locked.
*/

CREATE TABLE IF NOT EXISTS admin_users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE admin_users ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION is_admin()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM admin_users WHERE id = auth.uid());
$$;

-- Orders readable by admins
DROP POLICY IF EXISTS "Admins can read orders" ON goldtex_orders;
CREATE POLICY "Admins can read orders"
ON goldtex_orders FOR SELECT
TO authenticated
USING (is_admin());

DROP POLICY IF EXISTS "Admins can read order items" ON goldtex_order_items;
CREATE POLICY "Admins can read order items"
ON goldtex_order_items FOR SELECT
TO authenticated
USING (is_admin());

GRANT SELECT ON goldtex_orders TO authenticated;
GRANT SELECT ON goldtex_order_items TO authenticated;

-- Products manageable by admins (column-scoped: internal columns stay locked)
DROP POLICY IF EXISTS "Admins can update products" ON products;
CREATE POLICY "Admins can update products"
ON products FOR UPDATE
TO authenticated
USING (is_admin())
WITH CHECK (is_admin());

GRANT UPDATE (name, model, brand, category, description, price, image, featured, sort_order, visible)
ON products TO authenticated;

-- Order status transition function for admins
CREATE OR REPLACE FUNCTION admin_set_order_status(p_order_code text, p_status text)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_allowed text[] := ARRAY[
    'Pending Payment', 'Payment Under Review', 'Payment Confirmed',
    'Processing', 'Ready for Delivery', 'Delivered', 'Cancelled'
  ];
  v_payment text;
  v_fulfilment text;
BEGIN
  IF NOT is_admin() THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF NOT (p_status = ANY (v_allowed)) THEN
    RAISE EXCEPTION 'Invalid status: %', p_status;
  END IF;

  v_payment := CASE p_status
    WHEN 'Pending Payment' THEN 'UNPAID'
    WHEN 'Payment Under Review' THEN 'PAYMENT VERIFICATION PENDING'
    WHEN 'Payment Confirmed' THEN 'PAYMENT VERIFIED'
    WHEN 'Processing' THEN 'PAYMENT VERIFIED'
    WHEN 'Ready for Delivery' THEN 'PAYMENT VERIFIED'
    WHEN 'Delivered' THEN 'PAYMENT VERIFIED'
    WHEN 'Cancelled' THEN 'PAYMENT REJECTED'
  END;

  v_fulfilment := CASE p_status
    WHEN 'Pending Payment' THEN 'AWAITING PAYMENT'
    WHEN 'Payment Under Review' THEN 'AWAITING PAYMENT'
    WHEN 'Payment Confirmed' THEN 'PROCESSING'
    WHEN 'Processing' THEN 'PROCESSING'
    WHEN 'Ready for Delivery' THEN 'READY FOR PICKUP'
    WHEN 'Delivered' THEN 'DELIVERED'
    WHEN 'Cancelled' THEN 'CANCELLED'
  END;

  UPDATE goldtex_orders
  SET status = p_status,
      payment_status = v_payment,
      fulfilment_status = v_fulfilment,
      updated_at = now()
  WHERE order_code = p_order_code;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found: %', p_order_code;
  END IF;

  RETURN p_status;
END;
$$;

GRANT EXECUTE ON FUNCTION admin_set_order_status(text, text) TO authenticated;
REVOKE EXECUTE ON FUNCTION admin_set_order_status(text, text) FROM anon;

-- Category visibility settings
CREATE TABLE IF NOT EXISTS category_settings (
  category text PRIMARY KEY,
  hidden boolean NOT NULL DEFAULT false
);

ALTER TABLE category_settings ENABLE ROW LEVEL SECURITY;

INSERT INTO category_settings (category) VALUES
  ('Air Conditioners'), ('Audio'), ('Accessories'), ('Cookers'),
  ('Fans & Cooling'), ('Freezers'), ('Generators'), ('Home & Living'),
  ('Kitchen Appliances'), ('Mobile & Accessories'), ('Other Electronics'),
  ('Refrigerators'), ('Televisions'), ('Washing Machines'), ('Water & Heating')
ON CONFLICT (category) DO NOTHING;

DROP POLICY IF EXISTS "Anyone can read category settings" ON category_settings;
CREATE POLICY "Anyone can read category settings"
ON category_settings FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Admins can update category settings" ON category_settings;
CREATE POLICY "Admins can update category settings"
ON category_settings FOR UPDATE
TO authenticated
USING (is_admin())
WITH CHECK (is_admin());

GRANT SELECT ON category_settings TO anon, authenticated;
GRANT UPDATE (hidden) ON category_settings TO authenticated;

-- Business settings (bank details, WhatsApp number, etc.)
CREATE TABLE IF NOT EXISTS business_settings (
  key text PRIMARY KEY,
  value text NOT NULL
);

ALTER TABLE business_settings ENABLE ROW LEVEL SECURITY;

INSERT INTO business_settings (key, value) VALUES
  ('bank_name', 'Moniepoint'),
  ('account_number', '5006095965'),
  ('account_name', 'Goldtex Electronics'),
  ('whatsapp_number', '2348035908316')
ON CONFLICT (key) DO NOTHING;

DROP POLICY IF EXISTS "Anyone can read business settings" ON business_settings;
CREATE POLICY "Anyone can read business settings"
ON business_settings FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Admins can update business settings" ON business_settings;
CREATE POLICY "Admins can update business settings"
ON business_settings FOR UPDATE
TO authenticated
USING (is_admin())
WITH CHECK (is_admin());

GRANT SELECT ON business_settings TO anon, authenticated;
GRANT UPDATE (value) ON business_settings TO authenticated;

-- Remove the replaced passcode-based functions
DROP FUNCTION IF EXISTS goldtex_admin_orders(text);
DROP FUNCTION IF EXISTS goldtex_admin_update_order_status(text, text, text);
DELETE FROM goldtex_admin_config WHERE key = 'admin_passcode';