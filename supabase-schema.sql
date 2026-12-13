-- ====================================================================
-- VALCURA Haute Parfumerie — Production Database Schema
-- Run this entire script in the Supabase SQL Editor (https://supabase.com)
-- Safe to re-run on an existing database (uses IF NOT EXISTS).
-- ====================================================================

-- 1. ORDERS TABLE
CREATE TABLE IF NOT EXISTS public.orders (
    id VARCHAR(64) PRIMARY KEY,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    customer_name TEXT NOT NULL,
    customer_email TEXT NOT NULL,
    customer_phone TEXT,
    customer_address TEXT,
    plan TEXT NOT NULL,
    items JSONB NOT NULL DEFAULT '[]'::jsonb,
    total_quantity INT NOT NULL DEFAULT 1,
    amount_paid_today NUMERIC(10, 2) NOT NULL DEFAULT 0,
    remaining_balance NUMERIC(10, 2) NOT NULL DEFAULT 0,
    total_order_value NUMERIC(10, 2) NOT NULL DEFAULT 0,
    payment_status TEXT NOT NULL DEFAULT 'Payment Pending',
    order_status TEXT NOT NULL DEFAULT 'Payment Pending',
    payment_method TEXT,
    payment_transaction_id TEXT,
    razorpay_order_id TEXT,
    tracking_number TEXT,
    tracking_partner TEXT,
    is_delivered BOOLEAN DEFAULT FALSE,
    delivered_at TIMESTAMPTZ,
    balance_paid_at TIMESTAMPTZ,
    balance_transaction_id TEXT,
    availability_notified BOOLEAN DEFAULT FALSE,
    availability_notified_at TIMESTAMPTZ,
    history JSONB NOT NULL DEFAULT '[]'::jsonb
);

ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS razorpay_order_id TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS tracking_number TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS tracking_partner TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS is_delivered BOOLEAN DEFAULT FALSE;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS balance_paid_at TIMESTAMPTZ;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS balance_transaction_id TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS availability_notified BOOLEAN DEFAULT FALSE;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS availability_notified_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_orders_customer_email ON public.orders(customer_email);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at DESC);

-- 2. CUSTOMERS TABLE
CREATE TABLE IF NOT EXISTS public.customers (
    email TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    phone TEXT,
    address TEXT,
    city TEXT,
    state TEXT,
    pincode TEXT,
    password_hash TEXT,
    provider TEXT DEFAULT 'email',
    member_since TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    last_active_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS password_hash TEXT;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS provider TEXT DEFAULT 'email';
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS member_since TEXT;

-- 3. PRODUCTS TABLE (Persists inventory, pricing & status across serverless deployments)
CREATE TABLE IF NOT EXISTS public.products (
    id VARCHAR(64) PRIMARY KEY,
    slug VARCHAR(64) NOT NULL,
    name TEXT NOT NULL,
    collection TEXT NOT NULL,
    category TEXT NOT NULL,
    volume TEXT NOT NULL DEFAULT '50 ML',
    status TEXT NOT NULL DEFAULT 'Coming Soon',
    is_available BOOLEAN NOT NULL DEFAULT FALSE,
    is_preorder BOOLEAN NOT NULL DEFAULT FALSE,
    is_coming_soon BOOLEAN NOT NULL DEFAULT TRUE,
    standard_price NUMERIC(10, 2),
    full_price NUMERIC(10, 2),
    reserve_total NUMERIC(10, 2),
    deposit_today NUMERIC(10, 2),
    balance_remaining NUMERIC(10, 2),
    images JSONB NOT NULL DEFAULT '[]'::jsonb,
    short_description TEXT DEFAULT '',
    notes JSONB NOT NULL DEFAULT '[]'::jsonb,
    inventory INT NOT NULL DEFAULT 0,
    featured BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. NEWSLETTER SUBSCRIBERS TABLE
CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
    email TEXT PRIMARY KEY,
    source TEXT DEFAULT 'footer',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. CONTACT INQUIRIES TABLE
CREATE TABLE IF NOT EXISTS public.contact_inquiries (
    id VARCHAR(64) PRIMARY KEY,
    account_id TEXT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    category TEXT,
    subject TEXT,
    message TEXT NOT NULL,
    status TEXT DEFAULT 'New',
    admin_note TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ,
    resolved_at TIMESTAMPTZ
);

ALTER TABLE public.contact_inquiries ADD COLUMN IF NOT EXISTS account_id TEXT;
ALTER TABLE public.contact_inquiries ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE public.contact_inquiries ADD COLUMN IF NOT EXISTS category TEXT;
ALTER TABLE public.contact_inquiries ADD COLUMN IF NOT EXISTS admin_note TEXT DEFAULT '';
ALTER TABLE public.contact_inquiries ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ;
ALTER TABLE public.contact_inquiries ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_inquiries_created_at ON public.contact_inquiries(created_at DESC);

-- 6. RESTOCK WAITLIST TABLE
CREATE TABLE IF NOT EXISTS public.restock_waitlist (
    id VARCHAR(64) PRIMARY KEY,
    email TEXT NOT NULL,
    phone TEXT,
    name TEXT,
    product TEXT NOT NULL DEFAULT 'Cacao Citrine',
    notified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_restock_email ON public.restock_waitlist(email);

-- ====================================================================
-- ROW LEVEL SECURITY (RLS) & ACCESS POLICIES
-- ====================================================================
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restock_waitlist ENABLE ROW LEVEL SECURITY;

-- Service Role ONLY policies (all writes/reads go through authenticated Next.js API routes)
DROP POLICY IF EXISTS "Service Role full access on orders" ON public.orders;
CREATE POLICY "Service Role full access on orders" ON public.orders FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Service Role full access on customers" ON public.customers;
CREATE POLICY "Service Role full access on customers" ON public.customers FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Service Role full access on products" ON public.products;
CREATE POLICY "Service Role full access on products" ON public.products FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Service Role full access on newsletter" ON public.newsletter_subscribers;
CREATE POLICY "Service Role full access on newsletter" ON public.newsletter_subscribers FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Service Role full access on contact" ON public.contact_inquiries;
CREATE POLICY "Service Role full access on contact" ON public.contact_inquiries FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Service Role full access on restock_waitlist" ON public.restock_waitlist;
CREATE POLICY "Service Role full access on restock_waitlist" ON public.restock_waitlist FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Remove open anon policies so public visitors cannot read/tamper with Supabase directly
DROP POLICY IF EXISTS "Anon insert orders" ON public.orders;
DROP POLICY IF EXISTS "Anon insert customers" ON public.customers;
DROP POLICY IF EXISTS "Anon insert newsletter" ON public.newsletter_subscribers;
DROP POLICY IF EXISTS "Anon insert contact" ON public.contact_inquiries;
