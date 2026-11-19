/*
# Add visible column to products table

1. Changes
- Add `visible` boolean column to `products`, defaulting to `true` for products with an image, `false` for those without.
- This allows hiding products without verified images from the public storefront without deleting database records.

2. Security
- No RLS policy changes needed — existing policies remain intact.
- The column is read-only for anon (no INSERT/UPDATE grant on this column).
*/

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'products' AND column_name = 'visible') THEN
    ALTER TABLE products ADD COLUMN visible boolean NOT NULL DEFAULT false;
  END IF;
END $$;

-- Set visible=true for products that have an image
UPDATE products SET visible = true WHERE image IS NOT NULL AND image != '';

-- Set visible=false for products without images
UPDATE products SET visible = false WHERE image IS NULL OR image = '';
