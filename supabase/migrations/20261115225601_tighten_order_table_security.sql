/*
# Tighten order table security

Now that order creation goes through the SECURITY DEFINER function `create_goldtex_order`,
the anon role no longer needs direct INSERT access to goldtex_orders or goldtex_order_items.
The function runs with the table owner's privileges, bypassing RLS for the insert.

## Changes
1. Revoke all privileges from anon on goldtex_orders (the function handles inserts).
2. Revoke all privileges from anon on goldtex_order_items.
3. Drop the now-unnecessary public INSERT policies (public_create_goldtex_orders, public_create_goldtex_order_items).
4. Keep authenticated admin policies (SELECT + UPDATE on orders, SELECT on order items).
*/

-- Revoke anon access to goldtex_orders
REVOKE SELECT, INSERT, UPDATE, DELETE ON goldtex_orders FROM anon;

-- Revoke anon access to goldtex_order_items
REVOKE SELECT, INSERT, UPDATE, DELETE ON goldtex_order_items FROM anon;

-- Drop the now-unnecessary public INSERT policies
DROP POLICY IF EXISTS "public_create_goldtex_orders" ON goldtex_orders;
DROP POLICY IF EXISTS "public_create_goldtex_order_items" ON goldtex_order_items;
