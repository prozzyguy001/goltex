/*
# Close legacy order-policy holes and lock down admin tables

1. Security fixes
- `goldtex_orders`: an earlier migration had created policies for
  `authenticated` with `USING (true)` (read + update), meaning ANY signed-in
  user could read and modify every order. Those are dropped. Admin access is
  now covered exclusively by the "Admins can read orders" policy that checks
  `is_admin()`. The no-op DELETE policy is removed as well.
- `goldtex_order_items`: same fix — the wide-open `USING (true)` read policy
  and the no-op update/delete policies are dropped; the `is_admin()` read
  policy remains the only path.
- Table grants tightened: `authenticated` keeps SELECT only on the two order
  tables (writes happen via the SECURITY DEFINER RPC, which bypasses RLS as
  the owner). INSERT/UPDATE/DELETE grants are revoked.
- `admin_users` and `goldtex_admin_config`: all Data API grants revoked from
  `anon` and `authenticated`. These tables must be reachable ONLY through
  SECURITY DEFINER functions (`is_admin`, `admin_claim_first_admin`,
  `admin_setup_needed`). RLS stays enabled with no policies.
*/

-- Remove legacy wide-open and no-op policies on orders
DROP POLICY IF EXISTS "admin_read_goldtex_orders" ON goldtex_orders;
DROP POLICY IF EXISTS "admin_update_goldtex_orders" ON goldtex_orders;
DROP POLICY IF EXISTS "admin_delete_goldtex_orders" ON goldtex_orders;
DROP POLICY IF EXISTS "admin_read_goldtex_order_items" ON goldtex_order_items;
DROP POLICY IF EXISTS "admin_update_goldtex_order_items" ON goldtex_order_items;
DROP POLICY IF EXISTS "admin_delete_goldtex_order_items" ON goldtex_order_items;

-- Orders/items: authenticated gets read-only; writes only via RPC
REVOKE INSERT, UPDATE, DELETE ON goldtex_orders FROM authenticated;
REVOKE INSERT, UPDATE, DELETE ON goldtex_order_items FROM authenticated;
REVOKE ALL ON goldtex_orders FROM anon;
REVOKE ALL ON goldtex_order_items FROM anon;

-- Admin-only tables: no direct Data API access at all
REVOKE ALL ON admin_users FROM anon, authenticated;
REVOKE ALL ON goldtex_admin_config FROM anon, authenticated;