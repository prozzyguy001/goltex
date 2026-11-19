/*
# Fix products table security and create atomic order creation function

## 1. Products table security fix
The products table previously allowed anyone (anon + authenticated) to INSERT, UPDATE, and DELETE rows.
This is a read-only product catalogue — customers should only be able to SELECT products.
- Drop the insecure INSERT, UPDATE, DELETE policies that used `USING (true)` / `WITH CHECK (true)`.
- Keep only the public SELECT policy.
- Revoke INSERT, UPDATE, DELETE grants from anon and authenticated on the products table.

## 2. SECURITY DEFINER function for atomic order creation
Adds a `create_goldtex_order` function that:
- Generates a unique order code (GT-XXXXXXXX format).
- Inserts a row into goldtex_orders with all customer details.
- Inserts all line items into goldtex_order_items.
- Calculates subtotal from the provided items.
- Returns the generated order code.
This function runs with elevated privileges (SECURITY DEFINER) so it can insert into
both tables atomically, even though the anon role cannot SELECT from goldtex_orders
to get the returned order id. The function only returns the order_code string, not
sensitive order data.

## 3. Security changes
- Products: RLS stays enabled, only SELECT remains for anon + authenticated.
- Products: INSERT, UPDATE, DELETE grants revoked from anon and authenticated.
- create_goldtex_order: SECURITY DEFINER, EXECUTE granted to anon + authenticated.
*/

-- ── 1. Fix products table security ──

DROP POLICY IF EXISTS "anon_insert_products" ON products;
DROP POLICY IF EXISTS "anon_update_products" ON products;
DROP POLICY IF EXISTS "anon_delete_products" ON products;

-- Revoke write privileges from anon and authenticated (catalogue is read-only)
REVOKE INSERT, UPDATE, DELETE ON products FROM anon, authenticated;

-- ── 2. Create atomic order creation function ──

CREATE OR REPLACE FUNCTION create_goldtex_order(
  p_customer_name text,
  p_phone text,
  p_email text DEFAULT NULL,
  p_delivery_address text DEFAULT NULL,
  p_delivery_method text DEFAULT 'delivery',
  p_notes text DEFAULT NULL,
  p_items jsonb DEFAULT '[]'::jsonb
) RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order_id uuid;
  v_order_code text;
  v_subtotal int := 0;
  v_item jsonb;
  v_line_total int;
  v_qty int;
  v_price int;
BEGIN
  -- Validate delivery_method
  IF p_delivery_method NOT IN ('delivery', 'pickup') THEN
    RAISE EXCEPTION 'Invalid delivery method: %', p_delivery_method;
  END IF;

  -- Validate required fields
  IF p_customer_name IS NULL OR trim(p_customer_name) = '' THEN
    RAISE EXCEPTION 'Customer name is required';
  END IF;
  IF p_phone IS NULL OR trim(p_phone) = '' THEN
    RAISE EXCEPTION 'Phone number is required';
  END IF;
  IF p_delivery_method = 'delivery' AND (p_delivery_address IS NULL OR trim(p_delivery_address) = '') THEN
    RAISE EXCEPTION 'Delivery address is required for delivery orders';
  END IF;
  IF jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Cannot create an order with no items';
  END IF;

  -- Generate a unique-ish order code
  v_order_code := 'GT-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));

  -- Calculate subtotal from items
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item->>'quantity')::int;
    v_price := (v_item->>'unit_price_ngn')::int;
    IF v_qty < 1 OR v_qty > 100 THEN
      RAISE EXCEPTION 'Invalid quantity: %', v_qty;
    END IF;
    IF v_price <= 0 THEN
      RAISE EXCEPTION 'Invalid unit price: %', v_price;
    END IF;
    v_line_total := v_qty * v_price;
    v_subtotal := v_subtotal + v_line_total;
  END LOOP;

  -- Insert the order
  INSERT INTO goldtex_orders (
    order_code, customer_name, phone, email, delivery_address,
    delivery_method, notes, subtotal_ngn, delivery_fee_ngn, total_ngn
  ) VALUES (
    v_order_code, p_customer_name, p_phone, p_email, p_delivery_address,
    p_delivery_method, p_notes, v_subtotal, 0, v_subtotal
  ) RETURNING id INTO v_order_id;

  -- Insert line items
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item->>'quantity')::int;
    v_price := (v_item->>'unit_price_ngn')::int;
    v_line_total := v_qty * v_price;
    INSERT INTO goldtex_order_items (
      order_id, product_id, product_name, model, quantity, unit_price_ngn, line_total_ngn
    ) VALUES (
      v_order_id,
      v_item->>'product_id',
      v_item->>'product_name',
      v_item->>'model',
      v_qty,
      v_price,
      v_line_total
    );
  END LOOP;

  RETURN v_order_code;
END;
$$;

-- Revoke default EXECUTE from PUBLIC, grant only to the roles that need it
REVOKE EXECUTE ON FUNCTION create_goldtex_order(text, text, text, text, text, text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION create_goldtex_order(text, text, text, text, text, text, jsonb) TO anon, authenticated;
