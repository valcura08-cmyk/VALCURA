import { getDb, Order, Product } from './db';

/**
 * Cloud Database Connector for VALCURA
 *
 * Connects to Supabase PostgreSQL REST API using environment credentials.
 * Supports both new-format Supabase API keys (sb_secret_ / sb_publishable_)
 * and legacy JWT keys (eyJ...).
 */

function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;

  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    return null;
  }

  return {
    url: url.trim().replace(/\/$/, ''),
    key: key.trim(),
  };
}

function isNewSupabaseApiKey(key: string): boolean {
  return key.startsWith('sb_publishable_') || key.startsWith('sb_secret_');
}

function buildHeaders(key: string, extra: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: key,
    ...extra,
  };
  // New-format sb_secret_/sb_publishable_ keys are not JWTs and must NOT be sent as Bearer tokens
  if (!isNewSupabaseApiKey(key)) {
    headers.Authorization = `Bearer ${key}`;
  }
  return headers;
}

/**
 * Persist an order to Supabase (gracefully falls back if extended columns haven't been migrated yet)
 */
export async function syncOrderToCloud(order: Order): Promise<boolean> {
  const config = getSupabaseConfig();
  if (!config) return false;

  const fullAddress =
    order.customer.addressLine1 && order.customer.city && order.customer.state
      ? `${order.customer.addressLine1}, ${order.customer.city}, ${order.customer.state} - ${order.customer.pincode}`
      : order.customer.address;

  const corePayload = {
    id: order.id,
    created_at: order.createdAt,
    customer_name: order.customer.fullName,
    customer_email: order.customer.email.toLowerCase(),
    customer_phone: order.customer.phone,
    customer_address: fullAddress,
    plan: order.plan,
    items: order.items,
    total_quantity: order.totalQuantity,
    amount_paid_today: order.amountPaidToday,
    remaining_balance: order.remainingBalance,
    total_order_value: order.totalOrderValue,
    payment_status: order.paymentStatus,
    order_status: order.orderStatus,
    payment_method: order.paymentMethod,
    payment_transaction_id: order.paymentTransactionId,
    history: order.history,
  };

  const extendedPayload = {
    ...corePayload,
    razorpay_order_id: order.razorpayOrderId || null,
    tracking_number: order.trackingNumber || null,
    tracking_partner: order.trackingPartner || null,
    is_delivered: Boolean(order.isDelivered || order.orderStatus === 'Delivered'),
    delivered_at: order.deliveredAt || null,
    balance_paid_at: order.balancePaidAt || null,
    balance_transaction_id: order.balanceTransactionId || null,
    availability_notified: Boolean(order.availabilityNotified),
    availability_notified_at: order.availabilityNotifiedAt || null,
  };

  try {
    let res = await fetch(`${config.url}/rest/v1/orders?on_conflict=id`, {
      method: 'POST',
      headers: buildHeaders(config.key, {
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates',
      }),
      body: JSON.stringify(extendedPayload),
      cache: 'no-store',
    });

    if (!res.ok && res.status === 400) {
      // Fallback to core v1 columns if Supabase SQL migration hasn't been executed yet
      const errText = await res.text();
      if (errText.includes('PGRST204') || errText.includes('column')) {
        res = await fetch(`${config.url}/rest/v1/orders?on_conflict=id`, {
          method: 'POST',
          headers: buildHeaders(config.key, {
            'Content-Type': 'application/json',
            Prefer: 'resolution=merge-duplicates',
          }),
          body: JSON.stringify(corePayload),
          cache: 'no-store',
        });
      } else {
        console.error('Supabase syncOrder error:', res.status, errText);
        return false;
      }
    }

    if (!res.ok) {
      const errText = await res.text();
      console.error('Supabase syncOrder error:', res.status, errText);
      return false;
    }

    await upsertCustomerProfile({
      fullName: order.customer.fullName,
      email: order.customer.email,
      phone: order.customer.phone,
      address: order.customer.addressLine1 || order.customer.address,
      city: order.customer.city,
      state: order.customer.state,
      pincode: order.customer.pincode,
    });

    return true;
  } catch (err) {
    console.error('Failed to sync order to cloud database:', err);
    return false;
  }
}

/**
 * Update an existing order in Supabase
 */
export async function updateOrderInCloud(
  orderId: string,
  updates: Record<string, any>
): Promise<boolean> {
  const config = getSupabaseConfig();
  if (!config) return false;

  try {
    const res = await fetch(`${config.url}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}`, {
      method: 'PATCH',
      headers: buildHeaders(config.key, {
        'Content-Type': 'application/json',
      }),
      body: JSON.stringify(updates),
      cache: 'no-store',
    });

    if (!res.ok) {
      console.error('Supabase updateOrder error:', res.status, await res.text());
      return false;
    }

    return true;
  } catch (err) {
    console.error('Failed to update order in cloud database:', err);
    return false;
  }
}

/**
 * Fetch a single customer record (including password_hash) from Supabase
 */
export async function getCustomerFromCloud(email: string): Promise<any | null> {
  const config = getSupabaseConfig();
  if (!config) return null;

  try {
    const cleanEmail = email.toLowerCase().trim();
    const res = await fetch(
      `${config.url}/rest/v1/customers?email=eq.${encodeURIComponent(cleanEmail)}&select=*`,
      {
        headers: buildHeaders(config.key),
        cache: 'no-store',
      }
    );

    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows) && rows.length > 0) {
        return rows[0];
      }
    }
    return null;
  } catch (err) {
    console.error('Failed to fetch customer from cloud:', err);
    return null;
  }
}

/**
 * Upsert customer record (supports passwordHash, provider, memberSince, address)
 */
export async function upsertCustomerProfile(customer: {
  fullName: string;
  email: string;
  phone?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  passwordHash?: string;
  provider?: string;
  memberSince?: string;
}): Promise<boolean> {
  const config = getSupabaseConfig();
  if (!config) return false;

  const coreBody: Record<string, any> = {
    email: customer.email.toLowerCase().trim(),
    full_name: customer.fullName.trim(),
    last_active_at: new Date().toISOString(),
  };
  if (customer.phone !== undefined) coreBody.phone = customer.phone;
  if (customer.address !== undefined) coreBody.address = customer.address;
  if (customer.city !== undefined) coreBody.city = customer.city;
  if (customer.state !== undefined) coreBody.state = customer.state;
  if (customer.pincode !== undefined) coreBody.pincode = customer.pincode;

  const extendedBody: Record<string, any> = { ...coreBody };
  if (customer.passwordHash) extendedBody.password_hash = customer.passwordHash;
  if (customer.provider) extendedBody.provider = customer.provider;
  if (customer.memberSince) extendedBody.member_since = customer.memberSince;

  try {
    let res = await fetch(`${config.url}/rest/v1/customers?on_conflict=email`, {
      method: 'POST',
      headers: buildHeaders(config.key, {
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates',
      }),
      body: JSON.stringify(extendedBody),
      cache: 'no-store',
    });

    if (!res.ok && res.status === 400) {
      res = await fetch(`${config.url}/rest/v1/customers?on_conflict=email`, {
        method: 'POST',
        headers: buildHeaders(config.key, {
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates',
        }),
        body: JSON.stringify(coreBody),
        cache: 'no-store',
      });
    }

    return res.ok;
  } catch (err) {
    console.error('Failed to upsert customer:', err);
    return false;
  }
}

/**
 * Record a newsletter subscriber
 */
export async function recordNewsletterLead(email: string, source: string = 'footer'): Promise<boolean> {
  const config = getSupabaseConfig();
  if (!config) return false;

  try {
    const res = await fetch(`${config.url}/rest/v1/newsletter_subscribers?on_conflict=email`, {
      method: 'POST',
      headers: buildHeaders(config.key, {
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates',
      }),
      body: JSON.stringify({
        email: email.toLowerCase().trim(),
        source,
        created_at: new Date().toISOString(),
      }),
      cache: 'no-store',
    });

    return res.ok;
  } catch (err) {
    console.error('Failed to record newsletter lead in cloud:', err);
    return false;
  }
}

export async function getNewsletterSubscribersFromCloud(): Promise<any[]> {
  const config = getSupabaseConfig();
  if (!config) return [];

  try {
    const res = await fetch(
      `${config.url}/rest/v1/newsletter_subscribers?select=*&order=created_at.desc`,
      {
        headers: buildHeaders(config.key),
        cache: 'no-store',
      }
    );
    if (res.ok) {
      const rows = await res.json();
      return Array.isArray(rows)
        ? rows.map((r: any) => ({
            email: r.email,
            source: r.source || 'footer',
            createdAt: r.created_at,
          }))
        : [];
    }
    return [];
  } catch {
    return [];
  }
}

/**
 * Record a customer contact inquiry
 */
export async function recordContactInquiry(inquiry: {
  id: string;
  accountId?: string;
  name: string;
  email: string;
  phone?: string;
  category?: string;
  subject: string;
  message: string;
  createdAt: string;
}): Promise<boolean> {
  const config = getSupabaseConfig();
  if (!config) return false;

  const coreBody = {
    id: inquiry.id,
    name: inquiry.name,
    email: inquiry.email.toLowerCase(),
    subject: inquiry.subject,
    message: inquiry.message,
    created_at: inquiry.createdAt,
    status: 'New',
  };

  const extendedBody = {
    ...coreBody,
    account_id: inquiry.accountId || '',
    phone: inquiry.phone || '',
    category: inquiry.category || 'Concierge Inquiry',
    admin_note: '',
  };

  try {
    let res = await fetch(`${config.url}/rest/v1/contact_inquiries?on_conflict=id`, {
      method: 'POST',
      headers: buildHeaders(config.key, {
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates',
      }),
      body: JSON.stringify(extendedBody),
      cache: 'no-store',
    });

    if (!res.ok && res.status === 400) {
      res = await fetch(`${config.url}/rest/v1/contact_inquiries?on_conflict=id`, {
        method: 'POST',
        headers: buildHeaders(config.key, {
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates',
        }),
        body: JSON.stringify(coreBody),
        cache: 'no-store',
      });
    }

    return res.ok;
  } catch (err) {
    console.error('Failed to record contact inquiry in cloud:', err);
    return false;
  }
}

export async function getContactInquiriesFromCloud(): Promise<any[]> {
  const config = getSupabaseConfig();
  if (!config) return [];

  try {
    const res = await fetch(
      `${config.url}/rest/v1/contact_inquiries?select=*&order=created_at.desc`,
      {
        headers: buildHeaders(config.key),
        cache: 'no-store',
      }
    );
    if (res.ok) {
      const rows = await res.json();
      if (!Array.isArray(rows)) return [];
      return rows.map((r: any) => ({
        id: r.id,
        accountId: r.account_id || '',
        name: r.name,
        email: r.email,
        phone: r.phone || '',
        category: r.category || 'Concierge Inquiry',
        subject: r.subject || 'Website Inquiry',
        message: r.message,
        status: r.status || 'New',
        adminNote: r.admin_note || '',
        createdAt: r.created_at,
        updatedAt: r.updated_at || null,
        resolvedAt: r.resolved_at || null,
      }));
    }
    return [];
  } catch {
    return [];
  }
}

export async function updateContactInquiryInCloud(
  requestId: string,
  updates: { status?: string; adminNote?: string; updatedAt?: string; resolvedAt?: string | null }
): Promise<boolean> {
  const config = getSupabaseConfig();
  if (!config) return false;

  const body: Record<string, any> = {};
  if (updates.status !== undefined) body.status = updates.status;
  if (updates.adminNote !== undefined) body.admin_note = updates.adminNote;
  if (updates.updatedAt !== undefined) body.updated_at = updates.updatedAt;
  if (updates.resolvedAt !== undefined) body.resolved_at = updates.resolvedAt;

  try {
    let res = await fetch(
      `${config.url}/rest/v1/contact_inquiries?id=eq.${encodeURIComponent(requestId)}`,
      {
        method: 'PATCH',
        headers: buildHeaders(config.key, { 'Content-Type': 'application/json' }),
        body: JSON.stringify(body),
        cache: 'no-store',
      }
    );

    if (!res.ok && res.status === 400 && updates.status !== undefined) {
      res = await fetch(
        `${config.url}/rest/v1/contact_inquiries?id=eq.${encodeURIComponent(requestId)}`,
        {
          method: 'PATCH',
          headers: buildHeaders(config.key, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({ status: updates.status }),
          cache: 'no-store',
        }
      );
    }

    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Restock Waitlist Cloud Persistence
 */
export async function recordRestockWaitlistInCloud(entry: {
  id: string;
  email: string;
  phone?: string;
  name?: string;
  product: string;
  createdAt: string;
}): Promise<boolean> {
  const config = getSupabaseConfig();
  if (!config) return false;

  try {
    const res = await fetch(`${config.url}/rest/v1/restock_waitlist?on_conflict=id`, {
      method: 'POST',
      headers: buildHeaders(config.key, {
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates',
      }),
      body: JSON.stringify({
        id: entry.id,
        email: entry.email.toLowerCase().trim(),
        phone: entry.phone || '',
        name: entry.name || '',
        product: entry.product || 'Cacao Citrine',
        notified: false,
        created_at: entry.createdAt,
        updated_at: new Date().toISOString(),
      }),
      cache: 'no-store',
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function getRestockWaitlistFromCloud(): Promise<any[]> {
  const config = getSupabaseConfig();
  if (!config) return [];

  try {
    const res = await fetch(`${config.url}/rest/v1/restock_waitlist?select=*&order=created_at.desc`, {
      headers: buildHeaders(config.key),
      cache: 'no-store',
    });
    if (res.ok) {
      const rows = await res.json();
      return Array.isArray(rows)
        ? rows.map((r: any) => ({
            id: r.id,
            email: r.email,
            phone: r.phone || '',
            name: r.name || '',
            product: r.product || 'Cacao Citrine',
            notified: Boolean(r.notified),
            createdAt: r.created_at,
            updatedAt: r.updated_at,
          }))
        : [];
    }
    return [];
  } catch {
    return [];
  }
}

/**
 * Products Cloud Persistence (syncs price, stock, availability across serverless lambdas)
 */
function mapCloudRowToProduct(r: any): Product {
  return {
    id: r.id,
    slug: r.slug || r.id,
    name: r.name,
    collection: r.collection || 'Cacaoaveil',
    category: r.category || 'Unisex',
    volume: r.volume || '50 ML',
    status: r.status || 'Coming Soon',
    isAvailable: Boolean(r.is_available),
    isPreorder: Boolean(r.is_preorder),
    isComingSoon: Boolean(r.is_coming_soon),
    standardPrice: r.standard_price != null ? Number(r.standard_price) : null,
    fullPrice: r.full_price != null ? Number(r.full_price) : null,
    reserveTotal: r.reserve_total != null ? Number(r.reserve_total) : null,
    depositToday: r.deposit_today != null ? Number(r.deposit_today) : null,
    balanceRemaining: r.balance_remaining != null ? Number(r.balance_remaining) : null,
    images: Array.isArray(r.images) ? r.images : [],
    shortDescription: r.short_description || '',
    notes: Array.isArray(r.notes) ? r.notes : [],
    inventory: Number(r.inventory ?? 0),
    featured: Boolean(r.featured),
  };
}

const PRODUCTS_CLOUD_CACHE_TTL_MS = 20_000;

interface CloudProductsCacheEntry {
  products: Product[];
  expiresAt: number;
}

export function invalidateCloudProductsCache() {
  const g = globalThis as unknown as { __valcuraCloudProductsCache?: CloudProductsCacheEntry | null };
  g.__valcuraCloudProductsCache = null;
}

export async function getProductsFromCloud(): Promise<Product[]> {
  const g = globalThis as unknown as { __valcuraCloudProductsCache?: CloudProductsCacheEntry | null };
  if (g.__valcuraCloudProductsCache && Date.now() < g.__valcuraCloudProductsCache.expiresAt) {
    return g.__valcuraCloudProductsCache.products;
  }

  const config = getSupabaseConfig();
  if (!config) return [];

  try {
    const res = await fetch(`${config.url}/rest/v1/products?select=*`, {
      headers: buildHeaders(config.key),
      cache: 'no-store',
      signal: AbortSignal.timeout(1800),
    });
    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows) && rows.length > 0) {
        const mapped = rows.map(mapCloudRowToProduct);
        g.__valcuraCloudProductsCache = {
          products: mapped,
          expiresAt: Date.now() + PRODUCTS_CLOUD_CACHE_TTL_MS,
        };
        return mapped;
      }
    }
    return [];
  } catch {
    return [];
  }
}

export async function syncProductToCloud(product: Product): Promise<boolean> {
  const config = getSupabaseConfig();
  if (!config) return false;

  try {
    const res = await fetch(`${config.url}/rest/v1/products?on_conflict=id`, {
      method: 'POST',
      headers: buildHeaders(config.key, {
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates',
      }),
      body: JSON.stringify({
        id: product.id,
        slug: product.slug,
        name: product.name,
        collection: product.collection,
        category: product.category,
        volume: product.volume,
        status: product.status,
        is_available: product.isAvailable,
        is_preorder: product.isPreorder,
        is_coming_soon: product.isComingSoon,
        standard_price: product.standardPrice,
        full_price: product.fullPrice,
        reserve_total: product.reserveTotal,
        deposit_today: product.depositToday,
        balance_remaining: product.balanceRemaining,
        images: product.images,
        short_description: product.shortDescription,
        notes: product.notes,
        inventory: product.inventory,
        featured: product.featured,
        updated_at: new Date().toISOString(),
      }),
      cache: 'no-store',
    });
    if (res.ok) {
      invalidateCloudProductsCache();
    }
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Returns live product catalog by merging store.json defaults with Supabase overrides
 */
export async function getEffectiveProducts(): Promise<Product[]> {
  const db = getDb();
  const baseProducts = db.products || [];
  const cloudProducts = await getProductsFromCloud();
  if (cloudProducts.length === 0) return baseProducts;

  const cloudMap = new Map(cloudProducts.map((p) => [p.id, p]));
  const merged = baseProducts.map((localProd) => {
    const cloudProd = cloudMap.get(localProd.id);
    if (!cloudProd) return localProd;
    return {
      ...localProd,
      ...cloudProd,
      images: localProd.images.length > 0 ? localProd.images : cloudProd.images,
      notes: cloudProd.notes.length > 0 ? cloudProd.notes : localProd.notes,
    };
  });

  // Also include any cloud-only products if added later
  cloudProducts.forEach((cp) => {
    if (!baseProducts.some((lp) => lp.id === cp.id)) {
      merged.push(cp);
    }
  });

  return merged;
}

/**
 * Decrement tracked inventory for live available (non-preorder) items in both store.json and Supabase
 */
export async function decrementInventoryForOrder(
  order: Order,
  localProducts: Product[]
): Promise<void> {
  const liveProducts = await getEffectiveProducts();
  for (const item of order.items) {
    const liveProd = liveProducts.find((p) => p.id === item.productId);
    if (liveProd && liveProd.isAvailable && !liveProd.isPreorder && liveProd.inventory > 0) {
      liveProd.inventory = Math.max(0, liveProd.inventory - item.quantity);
      if (liveProd.inventory === 0) {
        liveProd.isAvailable = false;
        liveProd.status = 'Out of Stock';
      }
      const prodIdx = localProducts.findIndex((p) => p.id === liveProd.id);
      if (prodIdx >= 0) {
        localProducts[prodIdx] = liveProd;
      }
      await syncProductToCloud(liveProd);
    }
  }
}

/**
 * Fetch all registered customers from Supabase
 */
export async function getCustomersFromCloud(): Promise<any[]> {
  const config = getSupabaseConfig();
  if (!config) return [];

  try {
    const res = await fetch(`${config.url}/rest/v1/customers?select=*&order=last_active_at.desc`, {
      headers: buildHeaders(config.key),
      cache: 'no-store',
    });

    if (res.ok) {
      return await res.json();
    }
    return [];
  } catch (err) {
    console.error('Failed to fetch customers from cloud:', err);
    return [];
  }
}

/**
 * Helper to convert Supabase row to Order
 */
function mapCloudRowToOrder(r: any): Order {
  const totalQty = Number(r.total_quantity) || 1;
  const paidToday = r.amount_paid_today != null ? Number(r.amount_paid_today) : 499;
  const totalValue = r.total_order_value != null ? Number(r.total_order_value) : paidToday;
  const remaining = r.remaining_balance != null ? Number(r.remaining_balance) : 0;

  const rawAddr = r.customer_address || '';
  let city = '';
  let state = '';
  let pincode = '';
  const tailMatch = rawAddr.match(/,\s*([^,]+),\s*([^,\-]+?)\s*-\s*(\d{6})\s*$/);
  if (tailMatch) {
    city = tailMatch[1].trim();
    state = tailMatch[2].trim();
    pincode = tailMatch[3].trim();
  } else {
    const pinMatch = rawAddr.match(/\b\d{6}\b/);
    if (pinMatch) pincode = pinMatch[0];
    const parts = rawAddr.split(',').map((p: string) => p.trim());
    if (parts.length >= 2) {
      city = parts[parts.length - 2] || '';
    }
  }

  const items =
    Array.isArray(r.items) && r.items.length > 0
      ? r.items
      : [
          {
            productId: 'cacao-citrine',
            productName: 'Cacao Citrine',
            category: 'Unisex | 50 ML',
            quantity: totalQty,
            paymentPlan: r.plan || 'preorder_full',
            unitDeposit: Math.round(paidToday / totalQty),
            unitBalance: Math.round(remaining / totalQty),
            unitTotal: Math.round(totalValue / totalQty),
            paidToday: paidToday,
            remainingBalance: remaining,
            totalItemValue: totalValue,
          },
        ];

  const isDelivered = Boolean(r.is_delivered) || r.order_status === 'Delivered';

  const historyEntries = Array.isArray(r.history) ? r.history : [];
  const itemsSubtotal = items.reduce(
    (sum: number, item: any) => sum + Number(item?.totalItemValue || item?.paidToday || 0),
    0
  );
  const inferredDiscount = itemsSubtotal > paidToday ? itemsSubtotal - paidToday : 0;
  let parsedPromoCode: string | undefined;
  let parsedDiscountAmount: number | undefined;
  for (const h of historyEntries) {
    const note = typeof h?.note === 'string' ? h.note : '';
    const match = note.match(/Promo\s+([A-Z0-9_-]+)\s+applied\s+\(-₹(\d+)/i);
    if (match) {
      parsedPromoCode = match[1].toUpperCase();
      parsedDiscountAmount = Number(match[2]) || inferredDiscount;
      break;
    }
  }
  if (!parsedDiscountAmount && inferredDiscount > 0) {
    parsedDiscountAmount = inferredDiscount;
  }

  return {
    id: r.id,
    createdAt: r.created_at,
    customer: {
      fullName: r.customer_name || 'Valcura Client',
      email: r.customer_email || '',
      phone: r.customer_phone || '',
      address: r.customer_address || '',
      city,
      state,
      pincode,
    },
    plan: r.plan || 'preorder_full',
    items,
    totalQuantity: totalQty,
    ...(itemsSubtotal > 0 ? { subtotalBeforeDiscount: itemsSubtotal } : {}),
    ...(parsedPromoCode ? { promoCode: parsedPromoCode } : {}),
    ...(parsedDiscountAmount ? { discountAmount: parsedDiscountAmount } : {}),
    amountPaidToday: paidToday,
    remainingBalance: remaining,
    totalOrderValue: totalValue,
    paymentStatus: r.payment_status || 'Payment Pending',
    orderStatus: r.order_status || 'Payment Pending',
    paymentMethod: r.payment_method || 'Razorpay',
    paymentTransactionId: r.payment_transaction_id || '',
    razorpayOrderId: r.razorpay_order_id || undefined,
    trackingNumber: r.tracking_number || undefined,
    trackingPartner: r.tracking_partner || undefined,
    deliveredAt: r.delivered_at || null,
    balancePaidAt: r.balance_paid_at || undefined,
    balanceTransactionId: r.balance_transaction_id || undefined,
    availabilityNotified: Boolean(r.availability_notified),
    availabilityNotifiedAt: r.availability_notified_at || undefined,
    history: historyEntries,
    isDelivered,
  };
}

/**
 * Fetch all orders from Supabase (for Admin Dashboard)
 */
export async function getOrdersFromCloud(): Promise<Order[]> {
  const config = getSupabaseConfig();
  if (!config) return [];

  try {
    const res = await fetch(`${config.url}/rest/v1/orders?select=*&order=created_at.desc`, {
      headers: buildHeaders(config.key),
      cache: 'no-store',
    });

    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows)) {
        return rows.map(mapCloudRowToOrder);
      }
    }
    return [];
  } catch (err) {
    console.error('Failed to fetch orders from cloud:', err);
    return [];
  }
}

/**
 * Fetch a single order by ID from Supabase
 */
export async function getOrderFromCloud(orderId: string): Promise<Order | null> {
  const config = getSupabaseConfig();
  if (!config) return null;

  try {
    const res = await fetch(
      `${config.url}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}&select=*`,
      {
        headers: buildHeaders(config.key),
        cache: 'no-store',
      }
    );

    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows) && rows.length > 0) {
        return mapCloudRowToOrder(rows[0]);
      }
    }
    return null;
  } catch (err) {
    console.error('Failed to fetch order by ID from cloud:', err);
    return null;
  }
}

/**
 * Fetch all orders for a specific user email from Supabase
 */
export async function getUserOrdersFromCloud(email: string): Promise<Order[]> {
  const config = getSupabaseConfig();
  if (!config) return [];

  try {
    const cleanEmail = email.toLowerCase().trim();
    const res = await fetch(
      `${config.url}/rest/v1/orders?customer_email=eq.${encodeURIComponent(cleanEmail)}&select=*&order=created_at.desc`,
      {
        headers: buildHeaders(config.key),
        cache: 'no-store',
      }
    );

    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows)) {
        return rows.map(mapCloudRowToOrder);
      }
    }
    return [];
  } catch (err) {
    console.error('Failed to fetch user orders from cloud:', err);
    return [];
  }
}

/**
 * Check if a 12-digit UTR has already been used on any existing paid order in Supabase
 */
export async function checkUtrExistsInCloud(
  utr: string,
  excludeOrderId?: string
): Promise<{ exists: boolean; orderId?: string }> {
  const config = getSupabaseConfig();
  if (!config) return { exists: false };

  try {
    const cleanUtr = utr.trim();
    let url = `${config.url}/rest/v1/orders?payment_transaction_id=eq.${encodeURIComponent(cleanUtr)}&select=id,payment_status`;
    if (excludeOrderId) {
      url += `&id=neq.${encodeURIComponent(excludeOrderId)}`;
    }

    const res = await fetch(url, {
      headers: buildHeaders(config.key),
      cache: 'no-store',
    });

    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows) && rows.length > 0) {
        const paidRow =
          rows.find(
            (r: any) => r.payment_status === 'Fully Paid' || r.payment_status === 'Deposit Paid'
          ) || rows[0];
        return { exists: true, orderId: paidRow.id };
      }
    }
    return { exists: false };
  } catch (err) {
    console.error('Failed to check UTR in cloud database:', err);
    return { exists: false };
  }
}

/**
 * Delete an order from Supabase cloud database
 */
export async function deleteOrderFromCloud(orderId: string): Promise<boolean> {
  const config = getSupabaseConfig();
  if (!config) return false;

  try {
    const res = await fetch(`${config.url}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}`, {
      method: 'DELETE',
      headers: buildHeaders(config.key),
      cache: 'no-store',
    });

    return res.ok;
  } catch (err) {
    console.error('Failed to delete order from cloud database:', err);
    return false;
  }
}
