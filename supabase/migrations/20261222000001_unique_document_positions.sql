-- Add the position used by Uniformes Escolares without changing existing positions.
ALTER TABLE uniformes_escolares
ADD COLUMN IF NOT EXISTS order_index INTEGER DEFAULT 0;

ALTER TABLE uniformes_escolares
ALTER COLUMN order_index SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_uniformes_escolares_order
ON uniformes_escolares(order_index);

ALTER TABLE utiles_escolares
ALTER COLUMN order_index SET NOT NULL;
