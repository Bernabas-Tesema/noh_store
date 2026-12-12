import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  ActivityLog,
  AdminRoleId,
  AdminUser,
  Banner,
  CartItem,
  Category,
  ContactMessage,
  Coupon,
  CustomerAccount,
  DeliverySettings,
  FaqItem,
  FooterConfig,
  HomepageSection,
  MediaAsset,
  NavLinkItem,
  NuhaStoreState,
  Order,
  OrderStatus,
  PageContent,
  PaymentSettings,
  PermissionKey,
  Product,
  Review,
  StoreSettings,
} from './types';
import { INITIAL_STORE_STATE } from './seedData';
import { hashPassword, verifyPassword } from './crypto';

const STORAGE_KEY = 'nuha_store_state_v6';
const AUTH_CUSTOMER_KEY = 'nuha_customer_session_id';
const CART_KEY = 'nuha_customer_cart_v1';
const GUEST_WISHLIST_KEY = 'nuha_guest_wishlist_v1';
const SYNC_CHANNEL = 'nuha_store_realtime_sync';

interface AdminSession {
  adminId: string;
  email: string;
  name: string;
  role: AdminRoleId;
}

interface CheckoutPayload {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  deliveryZoneId: string;
  paymentMethod: 'chapa' | 'cod' | 'bank_transfer';
  couponCode?: string;
  chapaTxRef?: string;
}

interface NuhaStoreContextValue {
  state: NuhaStoreState;
  // Customer session & shopping state
  currentCustomer: CustomerAccount | null;
  cart: CartItem[];
  wishlistIds: string[];
  addToCart: (productId: string, variationId: string, qty?: number) => void;
  updateCartQty: (productId: string, variationId: string, qty: number) => void;
  removeFromCart: (productId: string, variationId: string) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => void;
  registerCustomer: (data: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    defaultAddress: string;
    city: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  loginCustomer: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logoutCustomer: () => void;
  updateCustomerProfile: (patch: Partial<Pick<CustomerAccount, 'fullName' | 'phone' | 'defaultAddress' | 'city'>>) => void;
  placeOrder: (payload: CheckoutPayload) => { ok: boolean; order?: Order; error?: string };
  submitReview: (payload: {
    productId: string;
    customerName: string;
    rating: number;
    title: string;
    comment: string;
    verifiedPurchase?: boolean;
    orderNumber?: string;
  }) => void;
  submitContactMessage: (payload: {
    name: string;
    email: string;
    subject: string;
    message: string;
  }) => void;
  validateCoupon: (code: string, subtotalUsd: number) => {
    valid: boolean;
    coupon?: Coupon;
    discountUsd: number;
    error?: string;
  };

  // Admin session & RBAC
  adminSession: AdminSession | null;
  loginAdmin: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  switchDemoAdminRole: (adminId: string) => void;
  logoutAdmin: () => void;
  hasPermission: (perm: PermissionKey) => boolean;

  // Admin CRUD actions (All sync immediately to Customer Website)
  upsertProduct: (product: Product) => void;
  deleteProduct: (productId: string) => void;
  toggleProductPublished: (productId: string) => void;
  updateProductVariationStock: (productId: string, variationId: string, stock: number) => void;
  bulkAdjustProductPrice: (productId: string, newPrice: number, newCompareAt?: number) => void;

  upsertCategory: (category: Category) => void;
  deleteCategory: (categoryId: string) => void;
  reorderCategory: (categoryId: string, dir: 'up' | 'down') => void;

  addMediaAsset: (asset: Omit<MediaAsset, 'id' | 'uploadedAt'>) => MediaAsset;
  deleteMediaAsset: (assetId: string) => void;

  updateHomepageSection: (section: HomepageSection) => void;
  reorderHomepageSection: (sectionId: string, dir: 'up' | 'down') => void;

  upsertBanner: (banner: Banner) => void;
  deleteBanner: (bannerId: string) => void;

  upsertCoupon: (coupon: Coupon) => void;
  deleteCoupon: (couponId: string) => void;

  updateOrderStatus: (orderId: string, status: OrderStatus, note: string) => void;
  verifyOrderPayment: (orderId: string) => void;

  toggleCustomerStatus: (customerId: string) => void;
  moderateReview: (reviewId: string, status: Review['status']) => void;
  deleteReview: (reviewId: string) => void;

  updatePageContent: (content: PageContent) => void;
  upsertFaq: (faq: FaqItem) => void;
  deleteFaq: (faqId: string) => void;
  reorderFaq: (faqId: string, dir: 'up' | 'down') => void;

  upsertNavLink: (link: NavLinkItem) => void;
  deleteNavLink: (linkId: string) => void;
  reorderNavLink: (linkId: string, dir: 'up' | 'down') => void;

  updateFooterConfig: (config: FooterConfig) => void;
  updatePaymentSettings: (settings: PaymentSettings) => void;
  updateDeliverySettings: (settings: DeliverySettings) => void;
  updateStoreSettings: (settings: StoreSettings) => void;

  upsertAdminUser: (admin: AdminUser) => void;
  toggleRolePermission: (role: AdminRoleId, perm: PermissionKey) => void;
  markContactReplied: (msgId: string) => void;
  resetDemoStore: () => void;
}

const NuhaStoreContext = createContext<NuhaStoreContextValue | null>(null);

function loadInitialState(): NuhaStoreState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as NuhaStoreState;
      if (parsed && Array.isArray(parsed.products) && Array.isArray(parsed.categories)) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Could not read NUHA store state:', err);
  }
  return INITIAL_STORE_STATE;
}

export const NuhaStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<NuhaStoreState>(loadInitialState);
  const [customerId, setCustomerId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(AUTH_CUSTOMER_KEY);
    } catch {
      return null;
    }
  });
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [guestWishlist, setGuestWishlist] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(GUEST_WISHLIST_KEY);
      return raw ? JSON.parse(raw) : ['prod-2'];
    } catch {
      return ['prod-2'];
    }
  });
  const [adminSession, setAdminSession] = useState<AdminSession | null>(null);

  const channelRef = useRef<BroadcastChannel | null>(null);

  // Seed default hashed credentials once if empty
  useEffect(() => {
    let active = true;
    const ensureHashes = async () => {
      const needsAdminHash = state.adminUsers.some((a) => !a.passwordHash);
      const needsCustHash = state.customers.some((c) => !c.passwordHash);
      if (!needsAdminHash && !needsCustHash) return;

      const defaultAdminHash = await hashPassword('NuhaAdmin2026!');
      const defaultCustHash = await hashPassword('NuhaClient2026!');
      if (!active) return;

      setState((prev) => ({
        ...prev,
        adminUsers: prev.adminUsers.map((a) => (a.passwordHash ? a : { ...a, passwordHash: defaultAdminHash })),
        customers: prev.customers.map((c) => (c.passwordHash ? c : { ...c, passwordHash: defaultCustHash })),
      }));
    };
    ensureHashes();
    return () => {
      active = false;
    };
  }, [state.adminUsers, state.customers]);

  // Persist state & broadcast cross-tab live updates
  const commitState = useCallback((updater: (prev: NuhaStoreState) => NuhaStoreState) => {
    setState((prev) => {
      const next = updater(prev);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        channelRef.current?.postMessage({ type: 'SYNC', payload: next });
      } catch (err) {
        console.warn('Storage quota or sync warning:', err);
      }
      return next;
    });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota
    }
  }, [state]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(guestWishlist));
    } catch {
      // ignore
    }
  }, [guestWishlist]);

  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(SYNC_CHANNEL);
      channelRef.current = bc;
      bc.onmessage = (event) => {
        if (event.data?.type === 'SYNC' && event.data.payload) {
          setState(event.data.payload);
        }
      };
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          setState(JSON.parse(e.newValue));
        } catch {
          // ignore parse error
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
      channelRef.current?.close();
    };
  }, []);

  const appendLog = useCallback(
    (
      currentLogs: ActivityLog[],
      action: string,
      entityType: string,
      entityLabel: string,
      actorOverride?: { name: string; role: string }
    ): ActivityLog[] => {
      const actor = actorOverride || {
        name: adminSession?.name || 'System Admin',
        role: adminSession?.role || 'super_admin',
      };
      const entry: ActivityLog = {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        actorName: actor.name,
        actorRole: actor.role,
        action,
        entityType,
        entityLabel,
        timestamp: new Date().toISOString(),
      };
      return [entry, ...currentLogs].slice(0, 120);
    },
    [adminSession]
  );

  // Derived customer
  const currentCustomer = customerId
    ? state.customers.find((c) => c.id === customerId && c.status === 'active') || null
    : null;

  const wishlistIds = currentCustomer ? currentCustomer.wishlistIds : guestWishlist;

  // Cart & Wishlist Actions
  const addToCart = useCallback(
    (productId: string, variationId: string, qty = 1) => {
      const prod = state.products.find((p) => p.id === productId && p.published);
      const variant = prod?.variations.find((v) => v.id === variationId);
      if (!prod || !variant || variant.stock <= 0) return;

      setCart((prev) => {
        const existing = prev.find((i) => i.productId === productId && i.variationId === variationId);
        if (existing) {
          const nextQty = Math.min(variant.stock, existing.quantity + qty);
          return prev.map((i) =>
            i.productId === productId && i.variationId === variationId
              ? { ...i, quantity: nextQty }
              : i
          );
        }
        return [...prev, { productId, variationId, quantity: Math.min(variant.stock, Math.max(1, qty)) }];
      });
    },
    [state.products]
  );

  const updateCartQty = useCallback(
    (productId: string, variationId: string, qty: number) => {
      if (qty <= 0) {
        setCart((prev) => prev.filter((i) => !(i.productId === productId && i.variationId === variationId)));
        return;
      }
      const prod = state.products.find((p) => p.id === productId);
      const variant = prod?.variations.find((v) => v.id === variationId);
      const maxStock = variant ? variant.stock : 0;
      if (maxStock <= 0) {
        setCart((prev) => prev.filter((i) => !(i.productId === productId && i.variationId === variationId)));
        return;
      }
      const clampedQty = Math.min(qty, maxStock);
      setCart((prev) =>
        prev.map((i) =>
          i.productId === productId && i.variationId === variationId ? { ...i, quantity: clampedQty } : i
        )
      );
    },
    [state.products]
  );

  const removeFromCart = useCallback((productId: string, variationId: string) => {
    setCart((prev) => prev.filter((i) => !(i.productId === productId && i.variationId === variationId)));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const toggleWishlist = useCallback(
    (productId: string) => {
      if (currentCustomer) {
        commitState((prev) => ({
          ...prev,
          customers: prev.customers.map((c) => {
            if (c.id !== currentCustomer.id) return c;
            const exists = c.wishlistIds.includes(productId);
            return {
              ...c,
              wishlistIds: exists
                ? c.wishlistIds.filter((id) => id !== productId)
                : [...c.wishlistIds, productId],
            };
          }),
        }));
      } else {
        setGuestWishlist((prev) =>
          prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
        );
      }
    },
    [currentCustomer, commitState]
  );

  // Customer Auth
  const registerCustomer = useCallback(
    async (data: {
      fullName: string;
      email: string;
      phone: string;
      password: string;
      defaultAddress: string;
      city: string;
    }) => {
      const cleanEmail = data.email.trim().toLowerCase();
      if (!cleanEmail || !data.fullName.trim() || data.password.length < 6) {
        return { ok: false, error: 'Please complete all fields (password min 6 characters).' };
      }
      if (state.customers.some((c) => c.email.toLowerCase() === cleanEmail)) {
        return { ok: false, error: 'An account with this email already exists.' };
      }

      const passwordHash = await hashPassword(data.password);
      const newCust: CustomerAccount = {
        id: `cust-${Date.now()}`,
        fullName: data.fullName.trim(),
        email: cleanEmail,
        phone: data.phone.trim(),
        passwordHash,
        defaultAddress: data.defaultAddress.trim(),
        city: data.city.trim() || 'Addis Ababa',
        wishlistIds: [...guestWishlist],
        status: 'active',
        createdAt: new Date().toISOString(),
      };

      commitState((prev) => ({
        ...prev,
        customers: [newCust, ...prev.customers],
        activityLogs: appendLog(
          prev.activityLogs,
          'Registered New Client Account',
          'Customer',
          newCust.email,
          { name: newCust.fullName, role: 'customer' }
        ),
      }));

      setCustomerId(newCust.id);
      try {
        localStorage.setItem(AUTH_CUSTOMER_KEY, newCust.id);
      } catch {
        // ignore
      }
      return { ok: true };
    },
    [state.customers, guestWishlist, commitState, appendLog]
  );

  const loginCustomer = useCallback(
    async (email: string, password: string) => {
      const cleanEmail = email.trim().toLowerCase();
      const found = state.customers.find((c) => c.email.toLowerCase() === cleanEmail);
      if (!found) {
        return { ok: false, error: 'No client account found for this email.' };
      }
      if (found.status === 'blocked') {
        return { ok: false, error: 'This account is suspended. Please contact concierge.' };
      }
      const valid = await verifyPassword(password, found.passwordHash);
      if (!valid) {
        return { ok: false, error: 'Incorrect password.' };
      }
      setCustomerId(found.id);
      try {
        localStorage.setItem(AUTH_CUSTOMER_KEY, found.id);
      } catch {
        // ignore
      }
      return { ok: true };
    },
    [state.customers]
  );

  const logoutCustomer = useCallback(() => {
    setCustomerId(null);
    try {
      localStorage.removeItem(AUTH_CUSTOMER_KEY);
    } catch {
      // ignore
    }
  }, []);

  const updateCustomerProfile = useCallback(
    (patch: Partial<Pick<CustomerAccount, 'fullName' | 'phone' | 'defaultAddress' | 'city'>>) => {
      if (!currentCustomer) return;
      commitState((prev) => ({
        ...prev,
        customers: prev.customers.map((c) => (c.id === currentCustomer.id ? { ...c, ...patch } : c)),
      }));
    },
    [currentCustomer, commitState]
  );

  // Coupons & Checkout
  const validateCoupon = useCallback(
    (code: string, subtotalUsd: number) => {
      const clean = code.trim().toUpperCase();
      if (!clean) return { valid: false, discountUsd: 0, error: 'Enter a promo code.' };
      const coupon = state.coupons.find((c) => c.code.toUpperCase() === clean);
      if (!coupon || !coupon.active) {
        return { valid: false, discountUsd: 0, error: 'Code is invalid or inactive.' };
      }
      if (coupon.usageCount >= coupon.maxUses) {
        return { valid: false, discountUsd: 0, error: 'Coupon redemption limit reached.' };
      }
      if (subtotalUsd < coupon.minOrderAmount) {
        return {
          valid: false,
          discountUsd: 0,
          error: `Minimum order of $${coupon.minOrderAmount.toLocaleString()} required.`,
        };
      }
      const discountUsd =
        coupon.type === 'percent'
          ? Math.round((subtotalUsd * coupon.value) / 100 * 100) / 100
          : Math.min(subtotalUsd, coupon.value);
      return { valid: true, coupon, discountUsd };
    },
    [state.coupons]
  );

  const placeOrder = useCallback(
    (payload: CheckoutPayload) => {
      if (cart.length === 0) {
        return { ok: false, error: 'Your shopping bag is empty.' };
      }

      const zone =
        state.deliverySettings.zones.find((z) => z.id === payload.deliveryZoneId && z.active) ||
        state.deliverySettings.zones[0];

      const orderItems: Order['items'] = [];
      let subtotal = 0;

      for (const ci of cart) {
        const prod = state.products.find((p) => p.id === ci.productId && p.published);
        if (!prod) return { ok: false, error: 'One or more products are no longer available.' };
        const variant = prod.variations.find((v) => v.id === ci.variationId) || prod.variations[0];
        if (!variant || variant.stock < ci.quantity) {
          return {
            ok: false,
            error: `Insufficient stock for ${prod.name} (${variant?.size || ''}).`,
          };
        }
        const unitPrice = prod.price + (variant.priceDelta || 0);
        subtotal += unitPrice * ci.quantity;
        orderItems.push({
          productId: prod.id,
          productName: prod.name,
          image: prod.images[0] || '',
          variationId: variant.id,
          color: variant.color,
          size: variant.size,
          sku: variant.sku,
          unitPrice,
          quantity: ci.quantity,
        });
      }

      let discountAmount = 0;
      let appliedCode: string | undefined;
      if (payload.couponCode) {
        const check = validateCoupon(payload.couponCode, subtotal);
        if (check.valid && check.coupon) {
          discountAmount = check.discountUsd;
          appliedCode = check.coupon.code;
        }
      }

      const afterDiscount = Math.max(0, subtotal - discountAmount);
      const deliveryFee =
        afterDiscount >= state.deliverySettings.freeShippingThreshold ? 0 : zone?.fee || 0;
      const taxAmount =
        Math.round(afterDiscount * (state.storeSettings.taxPercent / 100) * 100) / 100;
      const totalAmount = Math.round((afterDiscount + deliveryFee + taxAmount) * 100) / 100;

      const isChapaPaid = payload.paymentMethod === 'chapa' && !!payload.chapaTxRef;
      const now = new Date().toISOString();
      const orderNumber = `NUHA-${1043 + state.orders.length}`;

      const newOrder: Order = {
        id: `ord-${Date.now()}`,
        orderNumber,
        customerId: currentCustomer?.id,
        customerName: payload.customerName.trim(),
        customerEmail: payload.customerEmail.trim().toLowerCase(),
        customerPhone: payload.customerPhone.trim(),
        shippingAddress: payload.shippingAddress.trim(),
        city: payload.city.trim(),
        deliveryZoneName: zone?.name || 'Standard Courier',
        items: orderItems,
        subtotal,
        discountAmount,
        couponCode: appliedCode,
        deliveryFee,
        taxAmount,
        totalAmount,
        paymentMethod: payload.paymentMethod,
        paymentStatus: isChapaPaid ? 'paid' : 'pending',
        chapaTxRef: payload.chapaTxRef,
        chapaVerifiedAt: isChapaPaid ? now : undefined,
        status: isChapaPaid ? 'confirmed' : 'pending',
        timeline: isChapaPaid
          ? [
              {
                status: 'pending',
                label: 'Order Placed',
                note: 'Submitted online via NUHA STORE Checkout.',
                timestamp: now,
              },
              {
                status: 'confirmed',
                label: 'Chapa Payment Verified',
                note: `Server-verified Chapa ref ${payload.chapaTxRef}.`,
                timestamp: now,
              },
            ]
          : [
              {
                status: 'pending',
                label: 'Order Placed',
                note: `Awaiting ${payload.paymentMethod === 'cod' ? 'Cash on Delivery verification' : 'Bank Transfer confirmation'}.`,
                timestamp: now,
              },
            ],
        createdAt: now,
      };

      commitState((prev) => ({
        ...prev,
        orders: [newOrder, ...prev.orders],
        products: prev.products.map((p) => ({
          ...p,
          variations: p.variations.map((v) => {
            const ordered = orderItems.find((oi) => oi.productId === p.id && oi.variationId === v.id);
            return ordered ? { ...v, stock: Math.max(0, v.stock - ordered.quantity) } : v;
          }),
        })),
        coupons: appliedCode
          ? prev.coupons.map((c) =>
              c.code === appliedCode ? { ...c, usageCount: c.usageCount + 1 } : c
            )
          : prev.coupons,
        activityLogs: appendLog(
          prev.activityLogs,
          isChapaPaid ? 'Placed Order & Verified Chapa Payment' : 'Placed New Order',
          'Order',
          newOrder.orderNumber,
          { name: newOrder.customerName, role: 'customer' }
        ),
      }));

      setCart([]);
      return { ok: true, order: newOrder };
    },
    [
      cart,
      state.deliverySettings,
      state.products,
      state.storeSettings.taxPercent,
      state.orders.length,
      currentCustomer?.id,
      validateCoupon,
      commitState,
      appendLog,
    ]
  );

  const submitReview = useCallback(
    (payload: {
      productId: string;
      customerName: string;
      rating: number;
      title: string;
      comment: string;
      verifiedPurchase?: boolean;
      orderNumber?: string;
    }) => {
      const prod = state.products.find((p) => p.id === payload.productId);
      const isVerifiedBuyer =
        Boolean(payload.verifiedPurchase) ||
        state.orders.some(
          (ord) =>
            (currentCustomer &&
              (ord.customerId === currentCustomer.id ||
                ord.customerEmail.toLowerCase() === currentCustomer.email.toLowerCase())) &&
            ord.items.some((it) => it.productId === payload.productId)
        );
      const shouldAutoPublish = state.storeSettings.autoApproveReviews || isVerifiedBuyer;
      const review: Review = {
        id: `rev-${Date.now()}`,
        productId: payload.productId,
        productName: prod?.name || 'NUHA Piece',
        customerName: payload.customerName.trim() || 'Verified Client',
        rating: Math.max(1, Math.min(5, payload.rating)),
        title: payload.title.trim(),
        comment: payload.comment.trim(),
        status: shouldAutoPublish ? 'approved' : 'pending',
        verifiedPurchase: isVerifiedBuyer,
        orderNumber: payload.orderNumber,
        createdAt: new Date().toISOString(),
      };
      commitState((prev) => ({
        ...prev,
        reviews: [review, ...prev.reviews],
        activityLogs: appendLog(
          prev.activityLogs,
          shouldAutoPublish ? 'Published Verified Buyer Rating' : 'Submitted Review for Moderation',
          'Review',
          review.productName,
          { name: review.customerName, role: 'customer' }
        ),
      }));
    },
    [
      state.products,
      state.orders,
      state.storeSettings.autoApproveReviews,
      currentCustomer,
      commitState,
      appendLog,
    ]
  );

  const submitContactMessage = useCallback(
    (payload: { name: string; email: string; subject: string; message: string }) => {
      const msg: ContactMessage = {
        id: `msg-${Date.now()}`,
        name: payload.name.trim(),
        email: payload.email.trim(),
        subject: payload.subject.trim() || 'Client Inquiry',
        message: payload.message.trim(),
        status: 'new',
        createdAt: new Date().toISOString(),
      };
      commitState((prev) => ({
        ...prev,
        contactMessages: [msg, ...prev.contactMessages],
        activityLogs: appendLog(prev.activityLogs, 'Submitted Concierge Inquiry', 'Message', msg.subject, {
          name: msg.name,
          role: 'customer',
        }),
      }));
    },
    [commitState, appendLog]
  );

  // Admin Auth & RBAC
  const loginAdmin = useCallback(
    async (email: string, password: string) => {
      const cleanEmail = email.trim().toLowerCase();
      const found = state.adminUsers.find((a) => a.email.toLowerCase() === cleanEmail);
      if (!found || !found.active) {
        return { ok: false, error: 'Admin account not found or deactivated.' };
      }
      const ok = await verifyPassword(password, found.passwordHash);
      if (!ok) {
        return { ok: false, error: 'Invalid admin credentials.' };
      }
      const sess: AdminSession = {
        adminId: found.id,
        email: found.email,
        name: found.name,
        role: found.role,
      };
      setAdminSession(sess);
      commitState((prev) => ({
        ...prev,
        adminUsers: prev.adminUsers.map((a) =>
          a.id === found.id ? { ...a, lastActiveAt: new Date().toISOString() } : a
        ),
        activityLogs: appendLog(prev.activityLogs, 'Signed Into Admin Console', 'Auth', found.email, {
          name: found.name,
          role: found.role,
        }),
      }));
      return { ok: true };
    },
    [state.adminUsers, commitState, appendLog]
  );

  const switchDemoAdminRole = useCallback(
    (adminId: string) => {
      const found = state.adminUsers.find((a) => a.id === adminId && a.active);
      if (!found) return;
      setAdminSession({
        adminId: found.id,
        email: found.email,
        name: found.name,
        role: found.role,
      });
    },
    [state.adminUsers]
  );

  const logoutAdmin = useCallback(() => setAdminSession(null), []);

  const hasPermission = useCallback(
    (perm: PermissionKey) => {
      if (!adminSession) return false;
      const perms = state.rolePermissions[adminSession.role] || [];
      return perms.includes(perm);
    },
    [adminSession, state.rolePermissions]
  );

  // Admin CRUD Mutations
  const upsertProduct = useCallback(
    (product: Product) => {
      commitState((prev) => {
        const byId = prev.products.some((p) => p.id === product.id);
        if (byId) {
          return {
            ...prev,
            products: prev.products.map((p) => (p.id === product.id ? product : p)),
            activityLogs: appendLog(
              prev.activityLogs,
              'Updated Product',
              'Product',
              product.name
            ),
          };
        }

        // Prevent duplicate cards: if an item with the same name & category already exists,
        // merge and increment stock quantity onto that single existing product object.
        const normName = product.name.trim().toLowerCase();
        const existingMatch = prev.products.find(
          (p) =>
            p.name.trim().toLowerCase() === normName &&
            p.categoryId === product.categoryId
        );

        if (existingMatch) {
          const mergedVariations = [...existingMatch.variations];
          product.variations.forEach((incomingVar) => {
            const matchIdx = mergedVariations.findIndex(
              (ev) =>
                (ev.sku && incomingVar.sku && ev.sku.toLowerCase() === incomingVar.sku.toLowerCase()) ||
                (ev.color.trim().toLowerCase() === incomingVar.color.trim().toLowerCase() &&
                  ev.size.trim().toLowerCase() === incomingVar.size.trim().toLowerCase())
            );
            if (matchIdx >= 0) {
              mergedVariations[matchIdx] = {
                ...mergedVariations[matchIdx],
                stock: mergedVariations[matchIdx].stock + Math.max(0, incomingVar.stock),
              };
            } else {
              mergedVariations.push(incomingVar);
            }
          });

          const mergedProduct: Product = {
            ...existingMatch,
            price: product.price || existingMatch.price,
            compareAtPrice: product.compareAtPrice ?? existingMatch.compareAtPrice,
            published: product.published || existingMatch.published,
            variations: mergedVariations,
          };

          const addedUnits = product.variations.reduce((s, v) => s + Math.max(0, v.stock), 0);
          return {
            ...prev,
            products: prev.products.map((p) => (p.id === existingMatch.id ? mergedProduct : p)),
            activityLogs: appendLog(
              prev.activityLogs,
              `Restocked Existing Product (+${addedUnits} qty)`,
              'Inventory',
              existingMatch.name
            ),
          };
        }

        return {
          ...prev,
          products: [product, ...prev.products],
          activityLogs: appendLog(
            prev.activityLogs,
            'Created Product',
            'Product',
            product.name
          ),
        };
      });
    },
    [commitState, appendLog]
  );

  const deleteProduct = useCallback(
    (productId: string) => {
      commitState((prev) => {
        const target = prev.products.find((p) => p.id === productId);
        return {
          ...prev,
          products: prev.products.filter((p) => p.id !== productId),
          activityLogs: appendLog(
            prev.activityLogs,
            'Deleted Product',
            'Product',
            target?.name || productId
          ),
        };
      });
    },
    [commitState, appendLog]
  );

  const toggleProductPublished = useCallback(
    (productId: string) => {
      commitState((prev) => {
        const target = prev.products.find((p) => p.id === productId);
        const nextPub = target ? !target.published : true;
        return {
          ...prev,
          products: prev.products.map((p) =>
            p.id === productId ? { ...p, published: !p.published } : p
          ),
          activityLogs: appendLog(
            prev.activityLogs,
            nextPub ? 'Published Product' : 'Unpublished Product',
            'Product',
            target?.name || productId
          ),
        };
      });
    },
    [commitState, appendLog]
  );

  const updateProductVariationStock = useCallback(
    (productId: string, variationId: string, stock: number) => {
      commitState((prev) => {
        const target = prev.products.find((p) => p.id === productId);
        return {
          ...prev,
          products: prev.products.map((p) =>
            p.id === productId
              ? {
                  ...p,
                  variations: p.variations.map((v) =>
                    v.id === variationId ? { ...v, stock: Math.max(0, stock) } : v
                  ),
                }
              : p
          ),
          activityLogs: appendLog(
            prev.activityLogs,
            `Updated Stock to ${Math.max(0, stock)}`,
            'Inventory',
            target?.name || productId
          ),
        };
      });
    },
    [commitState, appendLog]
  );

  const bulkAdjustProductPrice = useCallback(
    (productId: string, newPrice: number, newCompareAt?: number) => {
      commitState((prev) => {
        const target = prev.products.find((p) => p.id === productId);
        return {
          ...prev,
          products: prev.products.map((p) =>
            p.id === productId
              ? {
                  ...p,
                  price: Math.max(1, newPrice),
                  compareAtPrice: newCompareAt && newCompareAt > 0 ? newCompareAt : undefined,
                }
              : p
          ),
          activityLogs: appendLog(
            prev.activityLogs,
            `Updated Price to $${newPrice}`,
            'Pricing',
            target?.name || productId
          ),
        };
      });
    },
    [commitState, appendLog]
  );

  const upsertCategory = useCallback(
    (category: Category) => {
      commitState((prev) => {
        const exists = prev.categories.some((c) => c.id === category.id);
        const categories = exists
          ? prev.categories.map((c) => (c.id === category.id ? category : c))
          : [...prev.categories, category];
        return {
          ...prev,
          categories,
          activityLogs: appendLog(
            prev.activityLogs,
            exists ? 'Updated Category' : 'Created Category',
            'Category',
            category.name
          ),
        };
      });
    },
    [commitState, appendLog]
  );

  const deleteCategory = useCallback(
    (categoryId: string) => {
      commitState((prev) => {
        const target = prev.categories.find((c) => c.id === categoryId);
        return {
          ...prev,
          categories: prev.categories.filter((c) => c.id !== categoryId),
          activityLogs: appendLog(
            prev.activityLogs,
            'Deleted Category',
            'Category',
            target?.name || categoryId
          ),
        };
      });
    },
    [commitState, appendLog]
  );

  const reorderCategory = useCallback(
    (categoryId: string, dir: 'up' | 'down') => {
      commitState((prev) => {
        const sorted = [...prev.categories].sort((a, b) => a.order - b.order);
        const idx = sorted.findIndex((c) => c.id === categoryId);
        if (idx === -1) return prev;
        const swapIdx = dir === 'up' ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= sorted.length) return prev;
        const next = [...sorted];
        [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
        return {
          ...prev,
          categories: next.map((c, i) => ({ ...c, order: i + 1 })),
          activityLogs: appendLog(prev.activityLogs, 'Reordered Categories', 'Category', sorted[idx].name),
        };
      });
    },
    [commitState, appendLog]
  );

  const addMediaAsset = useCallback(
    (asset: Omit<MediaAsset, 'id' | 'uploadedAt'>) => {
      const created: MediaAsset = {
        ...asset,
        id: `med-${Date.now()}`,
        uploadedAt: new Date().toISOString(),
      };
      commitState((prev) => ({
        ...prev,
        mediaLibrary: [created, ...prev.mediaLibrary],
        activityLogs: appendLog(prev.activityLogs, 'Uploaded Media Asset', 'Media', created.name),
      }));
      return created;
    },
    [commitState, appendLog]
  );

  const deleteMediaAsset = useCallback(
    (assetId: string) => {
      commitState((prev) => {
        const target = prev.mediaLibrary.find((m) => m.id === assetId);
        return {
          ...prev,
          mediaLibrary: prev.mediaLibrary.filter((m) => m.id !== assetId),
          activityLogs: appendLog(
            prev.activityLogs,
            'Removed Media Asset',
            'Media',
            target?.name || assetId
          ),
        };
      });
    },
    [commitState, appendLog]
  );

  const updateHomepageSection = useCallback(
    (section: HomepageSection) => {
      commitState((prev) => ({
        ...prev,
        homepageSections: prev.homepageSections.map((s) => (s.id === section.id ? section : s)),
        activityLogs: appendLog(
          prev.activityLogs,
          `${section.visible ? 'Updated/Shown' : 'Hidden'} Homepage Section`,
          'Homepage',
          section.label
        ),
      }));
    },
    [commitState, appendLog]
  );

  const reorderHomepageSection = useCallback(
    (sectionId: string, dir: 'up' | 'down') => {
      commitState((prev) => {
        const sorted = [...prev.homepageSections].sort((a, b) => a.order - b.order);
        const idx = sorted.findIndex((s) => s.id === sectionId);
        if (idx === -1) return prev;
        const swapIdx = dir === 'up' ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= sorted.length) return prev;
        const next = [...sorted];
        [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
        return {
          ...prev,
          homepageSections: next.map((s, i) => ({ ...s, order: i + 1 })),
          activityLogs: appendLog(
            prev.activityLogs,
            'Reordered Homepage Layout',
            'Homepage',
            sorted[idx].label
          ),
        };
      });
    },
    [commitState, appendLog]
  );

  const upsertBanner = useCallback(
    (banner: Banner) => {
      commitState((prev) => {
        const exists = prev.banners.some((b) => b.id === banner.id);
        const banners = exists
          ? prev.banners.map((b) => (b.id === banner.id ? banner : b))
          : [...prev.banners, banner];
        return {
          ...prev,
          banners,
          activityLogs: appendLog(
            prev.activityLogs,
            exists ? 'Updated Banner' : 'Created Banner',
            'Banner',
            banner.title
          ),
        };
      });
    },
    [commitState, appendLog]
  );

  const deleteBanner = useCallback(
    (bannerId: string) => {
      commitState((prev) => {
        const target = prev.banners.find((b) => b.id === bannerId);
        return {
          ...prev,
          banners: prev.banners.filter((b) => b.id !== bannerId),
          activityLogs: appendLog(prev.activityLogs, 'Deleted Banner', 'Banner', target?.title || bannerId),
        };
      });
    },
    [commitState, appendLog]
  );

  const upsertCoupon = useCallback(
    (coupon: Coupon) => {
      commitState((prev) => {
        const exists = prev.coupons.some((c) => c.id === coupon.id);
        const coupons = exists
          ? prev.coupons.map((c) => (c.id === coupon.id ? coupon : c))
          : [coupon, ...prev.coupons];
        return {
          ...prev,
          coupons,
          activityLogs: appendLog(
            prev.activityLogs,
            exists ? 'Updated Promotion Code' : 'Created Promotion Code',
            'Coupon',
            coupon.code
          ),
        };
      });
    },
    [commitState, appendLog]
  );

  const deleteCoupon = useCallback(
    (couponId: string) => {
      commitState((prev) => {
        const target = prev.coupons.find((c) => c.id === couponId);
        return {
          ...prev,
          coupons: prev.coupons.filter((c) => c.id !== couponId),
          activityLogs: appendLog(prev.activityLogs, 'Deleted Coupon', 'Coupon', target?.code || couponId),
        };
      });
    },
    [commitState, appendLog]
  );

  const updateOrderStatus = useCallback(
    (orderId: string, status: OrderStatus, note: string) => {
      const labelMap: Record<OrderStatus, string> = {
        pending: 'Order Pending',
        confirmed: 'Order Confirmed',
        preparing: 'Atelier Preparation',
        shipped: 'Dispatched with Courier',
        delivered: 'Delivered to Client',
        cancelled: 'Order Cancelled',
      };
      commitState((prev) => {
        const target = prev.orders.find((o) => o.id === orderId);
        return {
          ...prev,
          orders: prev.orders.map((o) => {
            if (o.id !== orderId) return o;
            return {
              ...o,
              status,
              timeline: [
                ...o.timeline,
                {
                  status,
                  label: labelMap[status],
                  note: note.trim() || `Status updated to ${labelMap[status]}.`,
                  timestamp: new Date().toISOString(),
                },
              ],
            };
          }),
          activityLogs: appendLog(
            prev.activityLogs,
            `Set Order Status -> ${status}`,
            'Order',
            target?.orderNumber || orderId
          ),
        };
      });
    },
    [commitState, appendLog]
  );

  const verifyOrderPayment = useCallback(
    (orderId: string) => {
      commitState((prev) => {
        const target = prev.orders.find((o) => o.id === orderId);
        const now = new Date().toISOString();
        return {
          ...prev,
          orders: prev.orders.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  paymentStatus: 'paid',
                  chapaVerifiedAt: now,
                  status: o.status === 'pending' ? 'confirmed' : o.status,
                  timeline: [
                    ...o.timeline,
                    {
                      status: 'confirmed',
                      label: 'Payment Manually Verified',
                      note: 'Confirmed by NUHA Order Operations.',
                      timestamp: now,
                    },
                  ],
                }
              : o
          ),
          activityLogs: appendLog(
            prev.activityLogs,
            'Verified Order Payment',
            'Order',
            target?.orderNumber || orderId
          ),
        };
      });
    },
    [commitState, appendLog]
  );

  const toggleCustomerStatus = useCallback(
    (customerIdTarget: string) => {
      commitState((prev) => {
        const target = prev.customers.find((c) => c.id === customerIdTarget);
        const nextStatus = target?.status === 'active' ? 'blocked' : 'active';
        return {
          ...prev,
          customers: prev.customers.map((c) =>
            c.id === customerIdTarget ? { ...c, status: nextStatus } : c
          ),
          activityLogs: appendLog(
            prev.activityLogs,
            `Customer Account -> ${nextStatus}`,
            'Customer',
            target?.email || customerIdTarget
          ),
        };
      });
    },
    [commitState, appendLog]
  );

  const moderateReview = useCallback(
    (reviewId: string, status: Review['status']) => {
      commitState((prev) => {
        const target = prev.reviews.find((r) => r.id === reviewId);
        return {
          ...prev,
          reviews: prev.reviews.map((r) => (r.id === reviewId ? { ...r, status } : r)),
          activityLogs: appendLog(
            prev.activityLogs,
            `Review Marked ${status}`,
            'Review',
            target?.productName || reviewId
          ),
        };
      });
    },
    [commitState, appendLog]
  );

  const deleteReview = useCallback(
    (reviewId: string) => {
      commitState((prev) => ({
        ...prev,
        reviews: prev.reviews.filter((r) => r.id !== reviewId),
        activityLogs: appendLog(prev.activityLogs, 'Deleted Review', 'Review', reviewId),
      }));
    },
    [commitState, appendLog]
  );

  const updatePageContent = useCallback(
    (content: PageContent) => {
      commitState((prev) => ({
        ...prev,
        pageContent: content,
        activityLogs: appendLog(prev.activityLogs, 'Updated Editorial Pages', 'PageContent', 'About & Contact'),
      }));
    },
    [commitState, appendLog]
  );

  const upsertFaq = useCallback(
    (faq: FaqItem) => {
      commitState((prev) => {
        const exists = prev.faqs.some((f) => f.id === faq.id);
        const faqs = exists ? prev.faqs.map((f) => (f.id === faq.id ? faq : f)) : [...prev.faqs, faq];
        return {
          ...prev,
          faqs,
          activityLogs: appendLog(prev.activityLogs, exists ? 'Updated FAQ' : 'Added FAQ', 'FAQ', faq.question),
        };
      });
    },
    [commitState, appendLog]
  );

  const deleteFaq = useCallback(
    (faqId: string) => {
      commitState((prev) => ({
        ...prev,
        faqs: prev.faqs.filter((f) => f.id !== faqId),
        activityLogs: appendLog(prev.activityLogs, 'Removed FAQ', 'FAQ', faqId),
      }));
    },
    [commitState, appendLog]
  );

  const reorderFaq = useCallback(
    (faqId: string, dir: 'up' | 'down') => {
      commitState((prev) => {
        const sorted = [...prev.faqs].sort((a, b) => a.order - b.order);
        const idx = sorted.findIndex((f) => f.id === faqId);
        if (idx === -1) return prev;
        const swapIdx = dir === 'up' ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= sorted.length) return prev;
        const next = [...sorted];
        [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
        return {
          ...prev,
          faqs: next.map((f, i) => ({ ...f, order: i + 1 })),
        };
      });
    },
    [commitState]
  );

  const upsertNavLink = useCallback(
    (link: NavLinkItem) => {
      commitState((prev) => {
        const exists = prev.navLinks.some((n) => n.id === link.id);
        const navLinks = exists
          ? prev.navLinks.map((n) => (n.id === link.id ? link : n))
          : [...prev.navLinks, link];
        return {
          ...prev,
          navLinks,
          activityLogs: appendLog(prev.activityLogs, 'Updated Navigation', 'Navigation', link.label),
        };
      });
    },
    [commitState, appendLog]
  );

  const deleteNavLink = useCallback(
    (linkId: string) => {
      commitState((prev) => ({
        ...prev,
        navLinks: prev.navLinks.filter((n) => n.id !== linkId),
        activityLogs: appendLog(prev.activityLogs, 'Deleted Nav Link', 'Navigation', linkId),
      }));
    },
    [commitState, appendLog]
  );

  const reorderNavLink = useCallback(
    (linkId: string, dir: 'up' | 'down') => {
      commitState((prev) => {
        const sorted = [...prev.navLinks].sort((a, b) => a.order - b.order);
        const idx = sorted.findIndex((n) => n.id === linkId);
        if (idx === -1) return prev;
        const swapIdx = dir === 'up' ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= sorted.length) return prev;
        const next = [...sorted];
        [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
        return {
          ...prev,
          navLinks: next.map((n, i) => ({ ...n, order: i + 1 })),
        };
      });
    },
    [commitState]
  );

  const updateFooterConfig = useCallback(
    (config: FooterConfig) => {
      commitState((prev) => ({
        ...prev,
        footerConfig: config,
        activityLogs: appendLog(prev.activityLogs, 'Updated Footer Configuration', 'Footer', 'Store Footer'),
      }));
    },
    [commitState, appendLog]
  );

  const updatePaymentSettings = useCallback(
    (settings: PaymentSettings) => {
      commitState((prev) => ({
        ...prev,
        paymentSettings: settings,
        activityLogs: appendLog(prev.activityLogs, 'Updated Payment Gateway Settings', 'Settings', 'Chapa / Payments'),
      }));
    },
    [commitState, appendLog]
  );

  const updateDeliverySettings = useCallback(
    (settings: DeliverySettings) => {
      commitState((prev) => ({
        ...prev,
        deliverySettings: settings,
        activityLogs: appendLog(prev.activityLogs, 'Updated Delivery & Zone Fees', 'Settings', 'Logistics'),
      }));
    },
    [commitState, appendLog]
  );

  const updateStoreSettings = useCallback(
    (settings: StoreSettings) => {
      commitState((prev) => ({
        ...prev,
        storeSettings: settings,
        activityLogs: appendLog(prev.activityLogs, 'Updated Store Configuration', 'Settings', settings.storeName),
      }));
    },
    [commitState, appendLog]
  );

  const upsertAdminUser = useCallback(
    (admin: AdminUser) => {
      commitState((prev) => {
        const exists = prev.adminUsers.some((a) => a.id === admin.id);
        const adminUsers = exists
          ? prev.adminUsers.map((a) => (a.id === admin.id ? admin : a))
          : [...prev.adminUsers, admin];
        return {
          ...prev,
          adminUsers,
          activityLogs: appendLog(
            prev.activityLogs,
            exists ? 'Updated Admin Account' : 'Created Admin Account',
            'AdminUser',
            admin.email
          ),
        };
      });
    },
    [commitState, appendLog]
  );

  const toggleRolePermission = useCallback(
    (role: AdminRoleId, perm: PermissionKey) => {
      commitState((prev) => {
        const current = prev.rolePermissions[role] || [];
        const has = current.includes(perm);
        const updated = has ? current.filter((p) => p !== perm) : [...current, perm];
        return {
          ...prev,
          rolePermissions: {
            ...prev.rolePermissions,
            [role]: updated,
          },
          activityLogs: appendLog(
            prev.activityLogs,
            `${has ? 'Revoked' : 'Granted'} ${perm}`,
            'Permissions',
            role
          ),
        };
      });
    },
    [commitState, appendLog]
  );

  const markContactReplied = useCallback(
    (msgId: string) => {
      commitState((prev) => ({
        ...prev,
        contactMessages: prev.contactMessages.map((m) =>
          m.id === msgId ? { ...m, status: 'replied' } : m
        ),
        activityLogs: appendLog(prev.activityLogs, 'Marked Inquiry Replied', 'Message', msgId),
      }));
    },
    [commitState, appendLog]
  );

  const resetDemoStore = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    setState(INITIAL_STORE_STATE);
  }, []);

  return (
    <NuhaStoreContext.Provider
      value={{
        state,
        currentCustomer,
        cart,
        wishlistIds,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        toggleWishlist,
        registerCustomer,
        loginCustomer,
        logoutCustomer,
        updateCustomerProfile,
        placeOrder,
        submitReview,
        submitContactMessage,
        validateCoupon,
        adminSession,
        loginAdmin,
        switchDemoAdminRole,
        logoutAdmin,
        hasPermission,
        upsertProduct,
        deleteProduct,
        toggleProductPublished,
        updateProductVariationStock,
        bulkAdjustProductPrice,
        upsertCategory,
        deleteCategory,
        reorderCategory,
        addMediaAsset,
        deleteMediaAsset,
        updateHomepageSection,
        reorderHomepageSection,
        upsertBanner,
        deleteBanner,
        upsertCoupon,
        deleteCoupon,
        updateOrderStatus,
        verifyOrderPayment,
        toggleCustomerStatus,
        moderateReview,
        deleteReview,
        updatePageContent,
        upsertFaq,
        deleteFaq,
        reorderFaq,
        upsertNavLink,
        deleteNavLink,
        reorderNavLink,
        updateFooterConfig,
        updatePaymentSettings,
        updateDeliverySettings,
        updateStoreSettings,
        upsertAdminUser,
        toggleRolePermission,
        markContactReplied,
        resetDemoStore,
      }}
    >
      {children}
    </NuhaStoreContext.Provider>
  );
};

export function useNuhaStore(): NuhaStoreContextValue {
  const ctx = useContext(NuhaStoreContext);
  if (!ctx) throw new Error('useNuhaStore must be used inside NuhaStoreProvider');
  return ctx;
}
