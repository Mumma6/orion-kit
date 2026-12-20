DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM user_preferences WHERE
   (plan IN ('pro','enterprise') AND (stripe_customer_id IS NULL OR stripe_subscription_id IS NULL
    OR stripe_subscription_status IS NULL OR stripe_price_id IS NULL OR stripe_current_period_end IS NULL))
   OR (stripe_subscription_id IS NOT NULL AND stripe_customer_id IS NULL)
   OR (stripe_subscription_status IN ('active','trialing') AND coalesce(plan,'free')='free'))
 THEN RAISE EXCEPTION 'Reconcile inconsistent Stripe mappings with the provider before migration'; END IF;
END $$;
CREATE TABLE billing (
 user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 plan text NOT NULL DEFAULT 'free' CHECK(plan IN ('free','pro','enterprise')),
 customer_id text UNIQUE, subscription_id text UNIQUE, status text, price_id text, period_end timestamptz,
 cancel_at_end boolean NOT NULL DEFAULT false, checkout_url text, checkout_until timestamptz
);
INSERT INTO billing(user_id,plan,customer_id,subscription_id,status,price_id,period_end)
 SELECT user_id,coalesce(plan,'free'),stripe_customer_id,stripe_subscription_id,stripe_subscription_status,
 stripe_price_id,stripe_current_period_end AT TIME ZONE 'UTC' FROM user_preferences;
ALTER TABLE user_preferences DROP COLUMN plan, DROP COLUMN stripe_customer_id, DROP COLUMN stripe_subscription_id,
 DROP COLUMN stripe_subscription_status, DROP COLUMN stripe_price_id, DROP COLUMN stripe_current_period_end;
CREATE TABLE stripe_events (id text PRIMARY KEY, kind text NOT NULL, received_at timestamptz NOT NULL DEFAULT now());
