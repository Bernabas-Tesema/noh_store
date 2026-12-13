import {
  ActivityLog,
  AdminRoleId,
  AdminUser,
  Banner,
  Category,
  ContactMessage,
  Coupon,
  CustomerAccount,
  DeliverySettings,
  DeliveryZone,
  FaqItem,
  FooterConfig,
  HomepageSection,
  MediaAsset,
  NavLinkItem,
  NuhaStoreState,
  Order,
  PageContent,
  PaymentSettings,
  PermissionKey,
  Product,
  Review,
  StoreSettings,
} from './types';

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api';

const BACKEND_ORIGIN = /^https?:\/\//i.test(API_BASE_URL)
  ? API_BASE_URL.replace(/\/api\/?$/, '')
  : '';

export function resolveMediaUrl(url: string | null | undefined): string {
  if (!url) return '';
  if (url.startsWith('/media/') && BACKEND_ORIGIN) {
    return `${BACKEND_ORIGIN}${url}`;
  }
  return url;
}

const CUSTOMER_TOKEN_KEY = 'nuha_customer_jwt_access';
const CUSTOMER_REFRESH_KEY = 'nuha_customer_jwt_refresh';
const ADMIN_TOKEN_KEY = 'nuha_admin_jwt_access';
const ADMIN_REFRESH_KEY = 'nuha_admin_jwt_refresh';

export type AuthScope = 'customer' | 'admin' | 'none';

export function getAuthToken(scope: Exclude<AuthScope, 'none'>): string | null {
  try {
    return localStorage.getItem(scope === 'admin' ? ADMIN_TOKEN_KEY : CUSTOMER_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthTokens(
  scope: Exclude<AuthScope, 'none'>,
  access: string | null,
  refresh?: string | null
) {
  try {
    const accessKey = scope === 'admin' ? ADMIN_TOKEN_KEY : CUSTOMER_TOKEN_KEY;
    const refreshKey = scope === 'admin' ? ADMIN_REFRESH_KEY : CUSTOMER_REFRESH_KEY;
    if (access) {
      localStorage.setItem(accessKey, access);
    } else {
      localStorage.removeItem(accessKey);
    }
    if (refresh !== undefined) {
      if (refresh) {
        localStorage.setItem(refreshKey, refresh);
      } else {
        localStorage.removeItem(refreshKey);
      }
    }
  } catch {
    // Ignore storage errors
  }
}

function extractErrorMessage(data: unknown, fallback: string): string {
  if (!data || typeof data !== 'object') return fallback;
  const obj = data as Record<string, unknown>;
  if (typeof obj.detail === 'string') return obj.detail;
  for (const val of Object.values(obj)) {
    if (typeof val === 'string') return val;
    if (Array.isArray(val) && typeof val[0] === 'string') return val[0];
  }
  return fallback;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { authScope?: AuthScope } = {}
): Promise<T> {
  const { authScope = 'none', headers, ...rest } = options;
  const finalHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(headers as Record<string, string> | undefined),
  };

  if (authScope !== 'none') {
    const token = getAuthToken(authScope);
    if (token) {
      finalHeaders.Authorization = `Bearer ${token}`;
    }
  }

  const url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
  const res = await fetch(url, {
    ...rest,
    headers: finalHeaders,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  if (!res.ok) {
    throw new Error(extractErrorMessage(parsed, `Request failed (${res.status})`));
  }

  return parsed as T;
}

export async function uploadProductImage(
  file: File,
  category: 'product' | 'banner' | 'editorial' = 'product'
): Promise<MediaAsset> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('category', category);
  formData.append('name', file.name.replace(/\.[^.]+$/, ''));

  const headers: Record<string, string> = {};
  const token = getAuthToken('admin');
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE_URL}/media/upload/`, {
    method: 'POST',
    headers,
    body: formData,
  });

  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  if (!res.ok) {
    throw new Error(extractErrorMessage(parsed, `Upload failed (${res.status})`));
  }

  return mapBackendMedia(parsed);
}

const num = (v: unknown, fallback = 0): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

export function mapBackendCategory(c: any): Category {
  return {
    id: String(c.id),
    name: c.name || '',
    slug: c.slug || '',
    description: c.description || '',
    collectionTag: c.collection_tag || '',
    image: resolveMediaUrl(c.image_url),
    published: Boolean(c.published),
    order: num(c.display_order, 1),
  };
}

export function mapBackendProduct(p: any): Product {
  return {
    id: String(p.id),
    name: p.name || '',
    slug: p.slug || '',
    categoryId: String(p.category),
    collection: p.collection || '',
    material: p.material || '',
    description: p.description || '',
    craftsmanshipNotes: p.craftsmanship_notes || '',
    price: num(p.price_usd, 0),
    compareAtPrice:
      p.compare_at_price_usd !== null && p.compare_at_price_usd !== undefined
        ? num(p.compare_at_price_usd)
        : undefined,
    images: Array.isArray(p.images) ? p.images.map((img: string) => resolveMediaUrl(img)) : [],
    variations: Array.isArray(p.variations)
      ? p.variations.map((v: any) => ({
          id: String(v.id),
          color: v.color || '',
          colorHex: v.color_hex || '#181412',
          size: v.size || '',
          sku: v.sku || '',
          priceDelta: num(v.price_delta_usd, 0),
          stock: num(v.stock, 0),
        }))
      : [],
    published: Boolean(p.published),
    featured: Boolean(p.featured),
    order: num(p.display_order, 1),
    createdAt: p.created_at || new Date().toISOString(),
  };
}

export function mapBackendBanner(b: any): Banner {
  return {
    id: String(b.id),
    title: b.title || '',
    subtitle: b.subtitle || '',
    eyebrow: b.eyebrow || '',
    ctaLabel: b.cta_label || '',
    ctaTarget: b.cta_target || 'catalog',
    image: resolveMediaUrl(b.image_url),
    position: b.position || 'hero',
    active: Boolean(b.active),
    order: num(b.display_order, 1),
  };
}

export function mapBackendHomepageSection(s: any): HomepageSection {
  return {
    id: String(s.id),
    type: s.type,
    label: s.label || '',
    title: s.title || '',
    subtitle: s.subtitle || '',
    visible: Boolean(s.visible),
    order: num(s.display_order, 1),
    maxItems: s.max_items !== null && s.max_items !== undefined ? num(s.max_items) : undefined,
  };
}

export function mapBackendReview(r: any): Review {
  return {
    id: String(r.id),
    productId: String(r.product),
    productName: r.product_name || '',
    customerName: r.customer_name || '',
    rating: num(r.rating, 5),
    title: r.title || '',
    comment: r.comment || '',
    status: r.status || 'pending',
    verifiedPurchase: Boolean(r.verified_purchase),
    orderNumber: r.order_number || undefined,
    createdAt: r.created_at || new Date().toISOString(),
  };
}

export function mapBackendCoupon(c: any): Coupon {
  return {
    id: String(c.id),
    code: c.code || '',
    description: c.description || '',
    type: c.discount_type || 'percent',
    value: num(c.value, 0),
    minOrderAmount: num(c.min_order_amount_usd, 0),
    active: Boolean(c.active),
    usageCount: num(c.usage_count, 0),
    maxUses: num(c.max_uses, 100),
    expiresAt: c.expires_at || '',
  };
}

export function mapBackendDeliveryZone(z: any): DeliveryZone {
  return {
    id: String(z.id),
    name: z.name || '',
    region: z.region || '',
    fee: num(z.fee_usd, 0),
    estimatedDays: z.estimated_days || '',
    active: Boolean(z.active),
  };
}

export function mapBackendOrder(o: any): Order {
  return {
    id: String(o.id),
    orderNumber: o.order_number || '',
    customerId: o.customer ? String(o.customer) : undefined,
    customerName: o.customer_name || '',
    customerEmail: o.customer_email || '',
    customerPhone: o.customer_phone || '',
    shippingAddress: o.shipping_address || '',
    city: o.city || '',
    deliveryZoneName: o.delivery_zone_name || '',
    items: Array.isArray(o.items)
      ? o.items.map((item: any) => ({
          productId: String(item.product_id),
          productName: item.product_name || '',
          image: item.image || '',
          variationId: String(item.variation_id),
          color: item.color || '',
          size: item.size || '',
          sku: item.sku || '',
          unitPrice: num(item.unit_price_usd, 0),
          quantity: num(item.quantity, 1),
        }))
      : [],
    subtotal: num(o.subtotal_usd, 0),
    discountAmount: num(o.discount_usd, 0),
    couponCode: o.coupon_code || undefined,
    deliveryFee: num(o.delivery_fee_usd, 0),
    taxAmount: num(o.tax_usd, 0),
    totalAmount: num(o.total_usd, 0),
    paymentMethod: o.payment_method || 'cod',
    paymentStatus: o.payment_status || 'pending',
    chapaTxRef: o.chapa_tx_ref || undefined,
    chapaVerifiedAt: o.chapa_verified_at || undefined,
    status: o.status || 'pending',
    timeline: Array.isArray(o.timeline) ? o.timeline : [],
    createdAt: o.created_at || new Date().toISOString(),
  };
}

export function mapBackendFaq(f: any): FaqItem {
  return {
    id: String(f.id),
    question: f.question || '',
    answer: f.answer || '',
    category: f.category || 'General',
    visible: Boolean(f.visible),
    order: num(f.display_order, 1),
  };
}

export function mapBackendNavLink(n: any): NavLinkItem {
  return {
    id: String(n.id),
    label: n.label || '',
    target: n.target || 'home',
    visible: Boolean(n.visible),
    order: num(n.display_order, 1),
  };
}

export function mapBackendMedia(m: any): MediaAsset {
  return {
    id: String(m.id),
    name: m.name || '',
    url: resolveMediaUrl(m.url),
    category: m.category || 'product',
    source: m.source || 'upload',
    uploadedAt: m.uploaded_at || new Date().toISOString(),
  };
}

export function mapBackendContactMessage(m: any): ContactMessage {
  return {
    id: String(m.id),
    name: m.name || '',
    email: m.email || '',
    subject: m.subject || '',
    message: m.message || '',
    status: m.status || 'new',
    createdAt: m.created_at || new Date().toISOString(),
  };
}

export function mapBackendActivityLog(l: any): ActivityLog {
  return {
    id: String(l.id),
    actorName: l.actor_name || '',
    actorRole: l.actor_role || '',
    action: l.action || '',
    entityType: l.entity_type || '',
    entityLabel: l.entity_label || '',
    timestamp: l.timestamp || new Date().toISOString(),
  };
}

export function mapBackendStoreSettings(s: any): StoreSettings {
  return {
    storeName: s.store_name || 'NUHA STORE',
    tagline: s.tagline || '',
    currencyCode: s.currency_code || 'USD',
    currencySymbol: s.currency_symbol || '$',
    exchangeRateEtb: num(s.exchange_rate_etb, 125),
    taxPercent: num(s.tax_percent, 0),
    whatsappNumber: s.whatsapp_number || '',
    supportEmail: s.support_email || '',
    cloudinaryCloudName: s.cloudinary_cloud_name || '',
    cloudinaryUploadPreset: s.cloudinary_upload_preset || '',
    autoApproveReviews: Boolean(s.auto_approve_reviews),
  };
}

export function mapBackendPaymentSettings(p: any): PaymentSettings {
  return {
    chapaEnabled: Boolean(p.chapa_enabled),
    chapaMode: p.chapa_mode || 'sandbox',
    chapaMerchantName: p.chapa_merchant_name || 'NUHA STORE',
    chapaPublicKeyMask: p.chapa_public_key_mask || '',
    codEnabled: Boolean(p.cod_enabled),
    bankTransferEnabled: Boolean(p.bank_transfer_enabled),
    bankAccountInfo: p.bank_account_info || '',
  };
}

export function mapBackendDeliverySettings(d: any, zones: DeliveryZone[]): DeliverySettings {
  return {
    freeShippingThreshold: num(d.free_shipping_threshold_usd, 300),
    packagingNote: d.packaging_note || '',
    whatsappConciergeEnabled: Boolean(d.whatsapp_concierge_enabled),
    zones,
  };
}

export function mapBackendPageContent(p: any): PageContent {
  return {
    aboutEyebrow: p.about_eyebrow || '',
    aboutHeadline: p.about_headline || '',
    aboutIntro: p.about_intro || '',
    aboutStoryBody: p.about_story_body || '',
    aboutPillars: Array.isArray(p.about_pillars) ? p.about_pillars : [],
    contactHeadline: p.contact_headline || '',
    contactSubtitle: p.contact_subtitle || '',
    contactAddress: p.contact_address || '',
    contactHours: p.contact_hours || '',
    contactPhone: p.contact_phone || '',
    dubaiPhone: p.dubai_phone || '',
    telegramHandle: p.telegram_handle || '',
    contactEmail: p.contact_email || '',
  };
}

export function mapBackendFooterConfig(f: any): FooterConfig {
  return {
    brandStatement: f.brand_statement || '',
    newsletterHeadline: f.newsletter_headline || '',
    copyrightText: f.copyright_text || '',
    showWhatsAppButton: Boolean(f.show_whatsapp_button),
    shopLinks: Array.isArray(f.shop_links) ? f.shop_links : [],
    clientCareLinks: Array.isArray(f.client_care_links) ? f.client_care_links : [],
  };
}

export function mapBackendUserToCustomer(u: any): CustomerAccount {
  return {
    id: String(u.id),
    fullName: u.full_name || `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.username || '',
    email: u.email || '',
    phone: u.phone || '',
    passwordHash: '',
    defaultAddress: u.default_address || '',
    city: u.city || 'Addis Ababa',
    wishlistIds: Array.isArray(u.wishlist_ids) ? u.wishlist_ids.map(String) : [],
    status: u.status || 'active',
    createdAt: u.date_joined || new Date().toISOString(),
  };
}

export function mapBackendUserToAdmin(u: any): AdminUser {
  return {
    id: String(u.id),
    name: u.full_name || `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.username || '',
    email: u.email || '',
    role: (u.role || 'store_manager') as AdminRoleId,
    passwordHash: '',
    active: Boolean(u.is_active ?? u.status === 'active'),
    lastActiveAt: u.last_login || u.date_joined || new Date().toISOString(),
  };
}

export function applyBootstrapToState(prev: NuhaStoreState, boot: any): NuhaStoreState {
  const zones = Array.isArray(boot.delivery_zones)
    ? boot.delivery_zones.map(mapBackendDeliveryZone)
    : prev.deliverySettings.zones;

  return {
    ...prev,
    categories: Array.isArray(boot.categories)
      ? boot.categories.map(mapBackendCategory)
      : prev.categories,
    products: Array.isArray(boot.products)
      ? boot.products.map(mapBackendProduct)
      : prev.products,
    banners: Array.isArray(boot.banners) ? boot.banners.map(mapBackendBanner) : prev.banners,
    homepageSections: Array.isArray(boot.homepage_sections)
      ? boot.homepage_sections.map(mapBackendHomepageSection)
      : prev.homepageSections,
    faqs: Array.isArray(boot.faqs) ? boot.faqs.map(mapBackendFaq) : prev.faqs,
    navLinks: Array.isArray(boot.nav_links)
      ? boot.nav_links.map(mapBackendNavLink)
      : prev.navLinks,
    reviews: Array.isArray(boot.reviews) ? boot.reviews.map(mapBackendReview) : prev.reviews,
    storeSettings: boot.store_settings
      ? mapBackendStoreSettings(boot.store_settings)
      : prev.storeSettings,
    paymentSettings: boot.payment_settings
      ? mapBackendPaymentSettings(boot.payment_settings)
      : prev.paymentSettings,
    deliverySettings: boot.delivery_settings
      ? mapBackendDeliverySettings(boot.delivery_settings, zones)
      : prev.deliverySettings,
    pageContent: boot.page_content ? mapBackendPageContent(boot.page_content) : prev.pageContent,
    footerConfig: boot.footer_config
      ? mapBackendFooterConfig(boot.footer_config)
      : prev.footerConfig,
  };
}

export function mapRolePermissionsList(
  rows: any[],
  fallback: Record<AdminRoleId, PermissionKey[]>
): Record<AdminRoleId, PermissionKey[]> {
  if (!Array.isArray(rows) || rows.length === 0) return fallback;
  const next = { ...fallback };
  for (const row of rows) {
    if (row.role && Array.isArray(row.permissions)) {
      next[row.role as AdminRoleId] = row.permissions as PermissionKey[];
    }
  }
  return next;
}
