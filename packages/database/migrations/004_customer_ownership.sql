-- In v1 a client could supply Stripe identifiers in a preferences update.
-- Keep imported identifiers, but require an authoritative match before using them.
ALTER TABLE billing ADD COLUMN customer_verified boolean NOT NULL DEFAULT false;
