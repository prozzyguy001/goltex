/*
# Admin bootstrap + auth check functions

1. New Functions (SECURITY DEFINER)
- `admin_setup_needed()`: returns TRUE only while the `admin_users` table is
  empty. The admin page uses this to show a one-time "create admin account"
  form; once an admin exists it never shows again.
- `admin_claim_first_admin()`: inserts the currently signed-in user
  (auth.uid()) into `admin_users`, but ONLY if `admin_users` is still empty.
  This is the secure one-time bootstrap: the first person to sign up becomes
  admin; every later attempt is refused. Requires an authenticated session.
- `is_admin()`: EXECUTE granted to `authenticated` so the signed-in admin
  dashboard can verify authorization after sign-in. Non-admins simply get
  FALSE; the function is SECURITY DEFINER so it can read the locked
  `admin_users` table.

2. Security
- All three functions are safe to expose: they reveal only a boolean and never
  return credentials. `admin_claim_first_admin` is a no-op once an admin exists.
*/

CREATE OR REPLACE FUNCTION admin_setup_needed()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT NOT EXISTS (SELECT 1 FROM admin_users);
$$;

CREATE OR REPLACE FUNCTION admin_claim_first_admin()
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid uuid;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in first';
  END IF;

  IF EXISTS (SELECT 1 FROM admin_users) THEN
    RETURN false;
  END IF;

  INSERT INTO admin_users (id) VALUES (v_uid);
  RETURN true;
END;
$$;

GRANT EXECUTE ON FUNCTION admin_setup_needed() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_claim_first_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION is_admin() TO authenticated;