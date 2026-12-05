/*
# Restrict first-admin bootstrap to the designated owner email

1. Modified Functions
- `admin_claim_first_admin()`: now additionally requires that the signed-in
  user's email (verified address on the auth.users record) equals
  'goldtexhub1@gmail.com' (case-insensitive). Combined with the existing
  empty-table check, only this designated owner can ever claim the first
  administrator slot; a stranger signing up first cannot take it.

2. Security notes
- The owner email is business contact information, not a secret; restricting
  the one-time claim to it closes the open-bootstrap hole.
- Existing behavior otherwise unchanged: only works while `admin_users` is
  empty, and only for an authenticated session.
*/

CREATE OR REPLACE FUNCTION admin_claim_first_admin()
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid uuid;
  v_email text;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in first';
  END IF;

  IF EXISTS (SELECT 1 FROM admin_users) THEN
    RETURN false;
  END IF;

  SELECT lower(u.email) INTO v_email FROM auth.users u WHERE u.id = v_uid;

  IF v_email IS DISTINCT FROM 'goldtexhub1@gmail.com' THEN
    RAISE EXCEPTION 'This account is not the designated owner account';
  END IF;

  INSERT INTO admin_users (id) VALUES (v_uid);
  RETURN true;
END;
$$;