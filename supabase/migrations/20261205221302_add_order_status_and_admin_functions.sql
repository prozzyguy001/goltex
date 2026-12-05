/*
# Bank transfer flow: order status + admin management functions

1. Modified Tables
- `goldtex_orders`: new column `status` (text, NOT NULL, default 'Pending Payment')
  tracking the full order lifecycle: Pending Payment, Payment Under Review,
  Payment Confirmed, Processing, Ready for Delivery, Delivered, Cancelled.
  Existing columns `payment_status` / `fulfilment_status` are kept untouched for
  existing rows; new orders get 'Pending Payment' via the column default.

2. New Tables
- `goldtex_admin_config` (key text primary key, value text not null):
  private key/value store holding the SHA-256 hash of the admin dashboard
  passcode. RLS is ENABLED with NO policies, so anon/authenticated roles can
  never read it through the Data API; only the SECURITY DEFINER functions below
  can access it.

3. New Functions (SECURITY DEFINER, passcode-gated)
- `goldtex_admin_orders(p_passcode text)`: returns all orders (most recent
  first) with their line items aggregated as JSON. Raises 'Invalid admin
  passcode' unless the SHA-256 of p_passcode matches the stored hash.
- `goldtex_admin_update_order_status(p_passcode text, p_order_code text,
  p_status text)`: updates `status` on one order. Validates the passcode and
  rejects any status outside the allowed list. Never marks payment as received
  automatically — the administrator does that manually by choosing a status.

4. Security
- RLS enabled on `goldtex_admin_config`, no policies (locked for anon/authenticated).
- EXECUTE on both admin functions granted to anon + authenticated (the site has
  no sign-in); the passcode check inside each function is the access control.
- Customers still have no direct SELECT/INSERT on order tables; the passcode is
  never returned by any function.
*/

ALTER TABLE goldtex_orders ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'Pending Payment';

CREATE TABLE IF NOT EXISTS goldtex_admin_config (
  key text PRIMARY KEY,
  value text NOT NULL
);

ALTER TABLE goldtex_admin_config ENABLE ROW LEVEL SECURITY;

INSERT INTO goldtex_admin_config (key, value)
VALUES ('admin_passcode', encode(extensions.digest('GOLDTEX-ADMIN-2026', 'sha256'), 'hex'))
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION goldtex_admin_orders(p_passcode text)
RETURNS TABLE (
  order_code text,
  customer_name text,
  phone text,
  email text,
  delivery_method text,
  delivery_address text,
  notes text,
  subtotal_ngn int,
  total_ngn int,
  status text,
  items jsonb,
  created_at timestamptz
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM goldtex_admin_config
    WHERE key = 'admin_passcode' AND value = encode(extensions.digest(p_passcode, 'sha256'), 'hex')
  ) THEN
    RAISE EXCEPTION 'Invalid admin passcode';
  END IF;

  RETURN QUERY
  SELECT o.order_code, o.customer_name, o.phone, o.email, o.delivery_method,
         o.delivery_address, o.notes, o.subtotal_ngn, o.total_ngn, o.status,
         COALESCE(jsonb_agg(jsonb_build_object(
           'product_name', i.product_name, 'model', i.model,
           'quantity', i.quantity, 'unit_price_ngn', i.unit_price_ngn,
           'line_total_ngn', i.line_total_ngn
         ) ORDER BY i.created_at), '[]'::jsonb),
         o.created_at
  FROM goldtex_orders o
  LEFT JOIN goldtex_order_items i ON i.order_id = o.id
  GROUP BY o.id
  ORDER BY o.created_at DESC;
END;
$$;

CREATE OR REPLACE FUNCTION goldtex_admin_update_order_status(p_passcode text, p_order_code text, p_status text)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE
  v_allowed text[] := ARRAY[
    'Pending Payment', 'Payment Under Review', 'Payment Confirmed',
    'Processing', 'Ready for Delivery', 'Delivered', 'Cancelled'
  ];
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM goldtex_admin_config
    WHERE key = 'admin_passcode' AND value = encode(extensions.digest(p_passcode, 'sha256'), 'hex')
  ) THEN
    RAISE EXCEPTION 'Invalid admin passcode';
  END IF;

  IF NOT (p_status = ANY (v_allowed)) THEN
    RAISE EXCEPTION 'Invalid status: %', p_status;
  END IF;

  UPDATE goldtex_orders
  SET status = p_status, updated_at = now()
  WHERE order_code = p_order_code;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found: %', p_order_code;
  END IF;

  RETURN p_status;
END;
$$;

GRANT EXECUTE ON FUNCTION goldtex_admin_orders(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION goldtex_admin_update_order_status(text, text, text) TO anon, authenticated;