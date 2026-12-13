export type CurrencyCode = 'USD' | 'ETB';

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  collectionTag: string;
  image: string;
  published: boolean;
  order: number;
}

export interface ProductVariation {
  id: string;
  color: string;
  colorHex: string;
  size: string;
  sku: string;
  priceDelta: number;
  stock: number;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  categoryId: string;
  collection: string;
  material: string;
  description: string;
  craftsmanshipNotes: string;
  price: number; // Base price in USD (converted dynamically if currency is ETB)
  compareAtPrice?: number;
  images: string[];
  variations: ProductVariation[];
  published: boolean;
  featured: boolean;
  order: number;
  createdAt: string;
}

export interface MediaAsset {
  id: string;
  name: string;
  url: string;
  category: 'product' | 'banner' | 'editorial';
  source: 'studio' | 'upload' | 'cloudinary';
  uploadedAt: string;
}

export type HomepageSectionType =
  | 'hero_banner'
  | 'promo_banner'
  | 'catalog_grid'
  | 'featured_categories'
  | 'editorial_story'
  | 'reviews_showcase';

export interface HomepageSection {
  id: string;
  type: HomepageSectionType;
  label: string;
  title: string;
  subtitle: string;
  visible: boolean;
  order: number;
  maxItems?: number;
}

export interface Banner {
  id: string;
  title: string;
  subtitle: string;
  eyebrow: string;
  ctaLabel: string;
  ctaTarget: string; // e.g. 'catalog', 'about', 'category:knitwear'
  image: string;
  position: 'hero' | 'editorial' | 'promo';
  active: boolean;
  order: number;
}

export interface Coupon {
  id: string;
  code: string;
  description: string;
  type: 'percent' | 'fixed';
  value: number;
  minOrderAmount: number;
  active: boolean;
  usageCount: number;
  maxUses: number;
  expiresAt: string;
}

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';

export interface OrderTimelineEvent {
  status: OrderStatus;
  label: string;
  note: string;
  timestamp: string;
}

export interface OrderItem {
  productId: string;
  productName: string;
  image: string;
  variationId: string;
  color: string;
  size: string;
  sku: string;
  unitPrice: number;
  quantity: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId?: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  deliveryZoneName: string;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  couponCode?: string;
  deliveryFee: number;
  taxAmount: number;
  totalAmount: number;
  paymentMethod: 'chapa' | 'cod' | 'bank_transfer';
  paymentStatus: PaymentStatus;
  chapaTxRef?: string;
  chapaVerifiedAt?: string;
  status: OrderStatus;
  timeline: OrderTimelineEvent[];
  createdAt: string;
}

export interface CustomerAccount {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  passwordHash: string;
  defaultAddress: string;
  city: string;
  wishlistIds: string[];
  status: 'active' | 'blocked';
  createdAt: string;
}

export interface Review {
  id: string;
  productId: string;
  productName: string;
  customerName: string;
  rating: number;
  title: string;
  comment: string;
  status: 'pending' | 'approved' | 'hidden';
  verifiedPurchase?: boolean;
  orderNumber?: string;
  createdAt: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  category: string;
  visible: boolean;
  order: number;
}

export interface PageContent {
  aboutEyebrow: string;
  aboutHeadline: string;
  aboutIntro: string;
  aboutStoryBody: string;
  aboutPillars: { id: string; title: string; detail: string }[];
  contactHeadline: string;
  contactSubtitle: string;
  contactAddress: string;
  contactHours: string;
  contactPhone: string;
  dubaiPhone?: string;
  telegramHandle?: string;
  contactEmail: string;
}

export interface NavLinkItem {
  id: string;
  label: string;
  target: string; // 'home' | 'catalog' | 'about' | 'contact' | 'faq' | 'track'
  visible: boolean;
  order: number;
}

export interface FooterColumnLink {
  id: string;
  label: string;
  target: string;
  visible: boolean;
}

export interface FooterConfig {
  brandStatement: string;
  newsletterHeadline: string;
  copyrightText: string;
  showWhatsAppButton: boolean;
  shopLinks: FooterColumnLink[];
  clientCareLinks: FooterColumnLink[];
}

export interface PaymentSettings {
  chapaEnabled: boolean;
  chapaMode: 'sandbox' | 'live';
  chapaMerchantName: string;
  chapaPublicKeyMask: string;
  codEnabled: boolean;
  bankTransferEnabled: boolean;
  bankAccountInfo: string;
}

export interface DeliveryZone {
  id: string;
  name: string;
  region: string;
  fee: number;
  estimatedDays: string;
  active: boolean;
}

export interface DeliverySettings {
  freeShippingThreshold: number;
  packagingNote: string;
  whatsappConciergeEnabled: boolean;
  zones: DeliveryZone[];
}

export interface StoreSettings {
  storeName: string;
  tagline: string;
  currencyCode: CurrencyCode;
  currencySymbol: string;
  exchangeRateEtb: number;
  taxPercent: number;
  whatsappNumber: string;
  supportEmail: string;
  cloudinaryCloudName: string;
  cloudinaryUploadPreset: string;
  autoApproveReviews: boolean;
}

export type AdminRoleId =
  | 'super_admin'
  | 'store_manager'
  | 'merchandiser'
  | 'order_ops'
  | 'content_editor';

export type PermissionKey =
  | 'view_analytics'
  | 'manage_catalog'
  | 'manage_pricing_inventory'
  | 'manage_orders'
  | 'manage_customers_reviews'
  | 'manage_content_layout'
  | 'manage_settings'
  | 'manage_admins_logs';

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: AdminRoleId;
  passwordHash: string;
  active: boolean;
  lastActiveAt: string;
}

export interface ActivityLog {
  id: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityLabel: string;
  timestamp: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'new' | 'replied';
  createdAt: string;
}

export interface CartItem {
  productId: string;
  variationId: string;
  quantity: number;
}

export interface NuhaStoreState {
  categories: Category[];
  products: Product[];
  mediaLibrary: MediaAsset[];
  homepageSections: HomepageSection[];
  banners: Banner[];
  coupons: Coupon[];
  orders: Order[];
  customers: CustomerAccount[];
  reviews: Review[];
  faqs: FaqItem[];
  pageContent: PageContent;
  navLinks: NavLinkItem[];
  footerConfig: FooterConfig;
  paymentSettings: PaymentSettings;
  deliverySettings: DeliverySettings;
  storeSettings: StoreSettings;
  adminUsers: AdminUser[];
  rolePermissions: Record<AdminRoleId, PermissionKey[]>;
  activityLogs: ActivityLog[];
  contactMessages: ContactMessage[];
}
