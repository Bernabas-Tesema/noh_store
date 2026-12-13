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
import {
  apiRequest,
  applyBootstrapToState,
  getAuthToken,
  mapBackendActivityLog,
  mapBackendBanner,
  mapBackendCategory,
  mapBackendContactMessage,
  mapBackendCoupon,
  mapBackendDeliveryZone,
  mapBackendFaq,
  mapBackendHomepageSection,
  mapBackendMedia,
  mapBackendNavLink,
  mapBackendOrder,
  mapBackendProduct,
  mapBackendReview,
  mapBackendUserToAdmin,
  mapBackendUserToCustomer,
  mapRolePermissionsList,
  setAuthTokens,
} from './api';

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
  placeOrder: (payload: CheckoutPayload) => Promise<{ ok: boolean; order?: Order; error?: string }>;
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

  const syncBootstrap = useCallback(async () => {
    try {
      const boot = await apiRequest<any>('/bootstrap/');
      setState((prev) => applyBootstrapToState(prev, boot));
    } catch (err) {
      console.warn('Backend bootstrap unavailable, using cached state:', err);
    }
  }, []);

  const syncAdminData = useCallback(async () => {
    if (!getAuthToken('admin')) return;
    try {
      const [
        productsRes,
        categoriesRes,
        ordersRes,
        couponsRes,
        reviewsRes,
        bannersRes,
        sectionsRes,
        faqsRes,
        navRes,
        mediaRes,
        messagesRes,
        customersRes,
        adminUsersRes,
        rolePermsRes,
        logsRes,
        zonesRes,
      ] = await Promise.allSettled([
        apiRequest<any[]>('/products/', { authScope: 'admin' }),
        apiRequest<any[]>('/categories/', { authScope: 'admin' }),
        apiRequest<any[]>('/orders/', { authScope: 'admin' }),
        apiRequest<any[]>('/coupons/', { authScope: 'admin' }),
        apiRequest<any[]>('/reviews/', { authScope: 'admin' }),
        apiRequest<any[]>('/banners/', { authScope: 'admin' }),
        apiRequest<any[]>('/homepage-sections/', { authScope: 'admin' }),
        apiRequest<any[]>('/faqs/', { authScope: 'admin' }),
        apiRequest<any[]>('/nav-links/', { authScope: 'admin' }),
        apiRequest<any[]>('/media/', { authScope: 'admin' }),
        apiRequest<any[]>('/contact-messages/', { authScope: 'admin' }),
        apiRequest<any[]>('/admin/customers/', { authScope: 'admin' }),
        apiRequest<any[]>('/admin/users/', { authScope: 'admin' }),
        apiRequest<any[]>('/admin/role-permissions/', { authScope: 'admin' }),
        apiRequest<any[]>('/admin/activity-logs/', { authScope: 'admin' }),
        apiRequest<any[]>('/delivery-zones/', { authScope: 'admin' }),
      ]);

      setState((prev) => ({
        ...prev,
        products:
          productsRes.status === 'fulfilled' && Array.isArray(productsRes.value)
            ? productsRes.value.map(mapBackendProduct)
            : prev.products,
        categories:
          categoriesRes.status === 'fulfilled' && Array.isArray(categoriesRes.value)
            ? categoriesRes.value.map(mapBackendCategory)
            : prev.categories,
        orders:
          ordersRes.status === 'fulfilled' && Array.isArray(ordersRes.value)
            ? ordersRes.value.map(mapBackendOrder)
            : prev.orders,
        coupons:
          couponsRes.status === 'fulfilled' && Array.isArray(couponsRes.value)
            ? couponsRes.value.map(mapBackendCoupon)
            : prev.coupons,
        reviews:
          reviewsRes.status === 'fulfilled' && Array.isArray(reviewsRes.value)
            ? reviewsRes.value.map(mapBackendReview)
            : prev.reviews,
        banners:
          bannersRes.status === 'fulfilled' && Array.isArray(bannersRes.value)
            ? bannersRes.value.map(mapBackendBanner)
            : prev.banners,
        homepageSections:
          sectionsRes.status === 'fulfilled' && Array.isArray(sectionsRes.value)
            ? sectionsRes.value.map(mapBackendHomepageSection)
            : prev.homepageSections,
        faqs:
          faqsRes.status === 'fulfilled' && Array.isArray(faqsRes.value)
            ? faqsRes.value.map(mapBackendFaq)
            : prev.faqs,
        navLinks:
          navRes.status === 'fulfilled' && Array.isArray(navRes.value)
            ? navRes.value.map(mapBackendNavLink)
            : prev.navLinks,
        mediaLibrary:
          mediaRes.status === 'fulfilled' && Array.isArray(mediaRes.value)
            ? mediaRes.value.map(mapBackendMedia)
            : prev.mediaLibrary,
        contactMessages:
          messagesRes.status === 'fulfilled' && Array.isArray(messagesRes.value)
            ? messagesRes.value.map(mapBackendContactMessage)
            : prev.contactMessages,
        customers:
          customersRes.status === 'fulfilled' && Array.isArray(customersRes.value)
            ? customersRes.value.map(mapBackendUserToCustomer)
            : prev.customers,
        adminUsers:
          adminUsersRes.status === 'fulfilled' && Array.isArray(adminUsersRes.value)
            ? adminUsersRes.value.map(mapBackendUserToAdmin)
            : prev.adminUsers,
        rolePermissions:
          rolePermsRes.status === 'fulfilled' && Array.isArray(rolePermsRes.value)
            ? mapRolePermissionsList(rolePermsRes.value, prev.rolePermissions)
            : prev.rolePermissions,
        activityLogs:
          logsRes.status === 'fulfilled' && Array.isArray(logsRes.value)
            ? logsRes.value.map(mapBackendActivityLog)
            : prev.activityLogs,
        deliverySettings:
          zonesRes.status === 'fulfilled' && Array.isArray(zonesRes.value)
            ? { ...prev.deliverySettings, zones: zonesRes.value.map(mapBackendDeliveryZone) }
            : prev.deliverySettings,
      }));
    } catch (err) {
      console.warn('Admin data sync failed:', err);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const hydrateFromBackend = async () => {
      await syncBootstrap();
      if (!active) return;

      if (getAuthToken('customer')) {
        try {
          const [me, myOrders] = await Promise.all([
            apiRequest<any>('/auth/me/', { authScope: 'customer' }),
            apiRequest<any[]>('/orders/', { authScope: 'customer' }).catch(() => []),
          ]);
          if (!active) return;
          const mappedCustomer = mapBackendUserToCustomer(me);
          setCustomerId(mappedCustomer.id);
          try {
            localStorage.setItem(AUTH_CUSTOMER_KEY, mappedCustomer.id);
          } catch {
            // ignore
          }
          setState((prev) => {
            const exists = prev.customers.some((c) => c.id === mappedCustomer.id);
            return {
              ...prev,
              customers: exists
                ? prev.customers.map((c) => (c.id === mappedCustomer.id ? mappedCustomer : c))
                : [mappedCustomer, ...prev.customers],
              orders: Array.isArray(myOrders) && myOrders.length > 0
                ? myOrders.map(mapBackendOrder)
                : prev.orders,
            };
          });
        } catch {
          setAuthTokens('customer', null, null);
        }
      }

      if (getAuthToken('admin')) {
        try {
          const me = await apiRequest<any>('/auth/me/', { authScope: 'admin' });
          if (!active) return;
          if (me && me.role && me.role !== 'customer') {
            setAdminSession({
              adminId: String(me.id),
              email: me.email,
              name: me.full_name || me.username,
              role: me.role,
            });
            await syncAdminData();
          }
        } catch {
          setAuthTokens('admin', null, null);
        }
      }
    };
    hydrateFromBackend();
    return () => {
      active = false;
    };
  }, [syncBootstrap, syncAdminData]);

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
        if (getAuthToken('customer')) {
          apiRequest('/wishlist/toggle/', {
            method: 'POST',
            authScope: 'customer',
            body: JSON.stringify({ product_id: Number(productId) }),
          }).catch((err) => console.warn('Wishlist sync failed:', err));
        }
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

      try {
        const res = await apiRequest<{ access: string; refresh: string; user: any }>('/auth/register/', {
          method: 'POST',
          body: JSON.stringify({
            full_name: data.fullName.trim(),
            email: cleanEmail,
            phone: data.phone.trim(),
            password: data.password,
            default_address: data.defaultAddress.trim(),
            city: data.city.trim() || 'Addis Ababa',
          }),
        });
        setAuthTokens('customer', res.access, res.refresh);
        const newCust = mapBackendUserToCustomer(res.user);
        newCust.wishlistIds = Array.from(new Set([...newCust.wishlistIds, ...guestWishlist]));

        commitState((prev) => ({
          ...prev,
          customers: [newCust, ...prev.customers.filter((c) => c.id !== newCust.id)],
        }));
        setCustomerId(newCust.id);
        try {
          localStorage.setItem(AUTH_CUSTOMER_KEY, newCust.id);
        } catch {
          // ignore
        }
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to register account.',
        };
      }
    },
    [guestWishlist, commitState]
  );

  const loginCustomer = useCallback(
    async (email: string, password: string) => {
      const cleanEmail = email.trim().toLowerCase();
      try {
        const res = await apiRequest<{ access: string; refresh: string; user: any }>('/auth/login/', {
          method: 'POST',
          body: JSON.stringify({ email: cleanEmail, password }),
        });
        setAuthTokens('customer', res.access, res.refresh);
        const mappedCustomer = mapBackendUserToCustomer(res.user);
        const myOrders = await apiRequest<any[]>('/orders/', { authScope: 'customer' }).catch(() => []);

        commitState((prev) => {
          const exists = prev.customers.some((c) => c.id === mappedCustomer.id);
          return {
            ...prev,
            customers: exists
              ? prev.customers.map((c) => (c.id === mappedCustomer.id ? mappedCustomer : c))
              : [mappedCustomer, ...prev.customers],
            orders:
              Array.isArray(myOrders) && myOrders.length > 0
                ? myOrders.map(mapBackendOrder)
                : prev.orders,
          };
        });
        setCustomerId(mappedCustomer.id);
        try {
          localStorage.setItem(AUTH_CUSTOMER_KEY, mappedCustomer.id);
        } catch {
          // ignore
        }
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Invalid credentials.',
        };
      }
    },
    [commitState]
  );

  const logoutCustomer = useCallback(() => {
    setCustomerId(null);
    setAuthTokens('customer', null, null);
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
      if (getAuthToken('customer')) {
        apiRequest('/auth/me/', {
          method: 'PATCH',
          authScope: 'customer',
          body: JSON.stringify({
            ...(patch.fullName !== undefined ? { full_name: patch.fullName } : {}),
            ...(patch.phone !== undefined ? { phone: patch.phone } : {}),
            ...(patch.defaultAddress !== undefined ? { default_address: patch.defaultAddress } : {}),
            ...(patch.city !== undefined ? { city: patch.city } : {}),
          }),
        }).catch((err) => console.warn('Profile update sync failed:', err));
      }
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
    async (payload: CheckoutPayload) => {
      if (cart.length === 0) {
        return { ok: false, error: 'Your shopping bag is empty.' };
      }

      const zone =
        state.deliverySettings.zones.find((z) => z.id === payload.deliveryZoneId && z.active) ||
        state.deliverySettings.zones[0];

      if (!zone) {
        return { ok: false, error: 'Please select a valid delivery zone.' };
      }

      try {
        const res = await apiRequest<{ order: any }>('/checkout/', {
          method: 'POST',
          authScope: getAuthToken('customer') ? 'customer' : 'none',
          body: JSON.stringify({
            customer_name: payload.customerName.trim(),
            customer_email: payload.customerEmail.trim().toLowerCase(),
            customer_phone: payload.customerPhone.trim(),
            shipping_address: payload.shippingAddress.trim(),
            city: payload.city.trim(),
            delivery_zone_id: Number(zone.id),
            payment_method: payload.paymentMethod,
            coupon_code: payload.couponCode || '',
            items: cart.map((ci) => ({
              product_id: Number(ci.productId),
              variation_id: Number(ci.variationId),
              quantity: ci.quantity,
            })),
          }),
        });

        const newOrder = mapBackendOrder(res.order);
        commitState((prev) => ({
          ...prev,
          orders: [newOrder, ...prev.orders],
        }));
        setCart([]);
        syncBootstrap();
        return { ok: true, order: newOrder };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to place order.',
        };
      }
    },
    [cart, state.deliverySettings.zones, commitState, syncBootstrap]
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
      const tempId = `rev-${Date.now()}`;
      const review: Review = {
        id: tempId,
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
      }));
      apiRequest<any>('/reviews/', {
        method: 'POST',
        authScope: getAuthToken('customer') ? 'customer' : 'none',
        body: JSON.stringify({
          product: Number(payload.productId),
          customer_name: review.customerName,
          rating: review.rating,
          title: review.title,
          comment: review.comment,
          order_number: payload.orderNumber || '',
        }),
      })
        .then((saved) => {
          const mapped = mapBackendReview(saved);
          commitState((prev) => ({
            ...prev,
            reviews: prev.reviews.map((r) => (r.id === tempId ? mapped : r)),
          }));
        })
        .catch((err) => console.warn('Review sync failed:', err));
    },
    [
      state.products,
      state.orders,
      state.storeSettings.autoApproveReviews,
      currentCustomer,
      commitState,
    ]
  );

  const submitContactMessage = useCallback(
    (payload: { name: string; email: string; subject: string; message: string }) => {
      const tempId = `msg-${Date.now()}`;
      const msg: ContactMessage = {
        id: tempId,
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
      }));
      apiRequest<any>('/contact-messages/', {
        method: 'POST',
        body: JSON.stringify({
          name: msg.name,
          email: msg.email,
          subject: msg.subject,
          message: msg.message,
        }),
      })
        .then((saved) => {
          const mapped = mapBackendContactMessage(saved);
          commitState((prev) => ({
            ...prev,
            contactMessages: prev.contactMessages.map((m) => (m.id === tempId ? mapped : m)),
          }));
        })
        .catch((err) => console.warn('Contact message sync failed:', err));
    },
    [commitState]
  );

  // Admin Auth & RBAC
  const loginAdmin = useCallback(
    async (email: string, password: string) => {
      const cleanEmail = email.trim().toLowerCase();
      try {
        const res = await apiRequest<{ access: string; refresh: string; user: any }>('/auth/login/', {
          method: 'POST',
          body: JSON.stringify({ email: cleanEmail, password }),
        });
        if (!res.user || res.user.role === 'customer') {
          return { ok: false, error: 'This account does not have admin access.' };
        }
        setAuthTokens('admin', res.access, res.refresh);
        const sess: AdminSession = {
          adminId: String(res.user.id),
          email: res.user.email,
          name: res.user.full_name || res.user.username,
          role: res.user.role,
        };
        setAdminSession(sess);
        await syncAdminData();
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Invalid admin credentials.',
        };
      }
    },
    [syncAdminData]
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

  const logoutAdmin = useCallback(() => {
    setAdminSession(null);
    setAuthTokens('admin', null, null);
  }, []);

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
      const isExistingId = /^\d+$/.test(product.id);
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

      if (getAuthToken('admin')) {
        const body = {
          category: Number(product.categoryId),
          name: product.name,
          collection: product.collection,
          material: product.material,
          description: product.description,
          craftsmanship_notes: product.craftsmanshipNotes,
          price_usd: product.price,
          compare_at_price_usd: product.compareAtPrice ?? null,
          images: product.images,
          published: product.published,
          featured: product.featured,
          display_order: product.order,
          variations: product.variations.map((v) => ({
            ...(/^\d+$/.test(v.id) ? { id: Number(v.id) } : {}),
            color: v.color,
            color_hex: v.colorHex,
            size: v.size,
            sku: v.sku,
            price_delta_usd: v.priceDelta,
            stock: v.stock,
          })),
        };
        apiRequest<any>(isExistingId ? `/products/${product.id}/` : '/products/', {
          method: isExistingId ? 'PUT' : 'POST',
          authScope: 'admin',
          body: JSON.stringify(body),
        })
          .then((saved) => {
            const mapped = mapBackendProduct(saved);
            commitState((prev) => ({
              ...prev,
              products: prev.products.some((p) => p.id === mapped.id || p.id === product.id)
                ? prev.products.map((p) => (p.id === product.id || p.id === mapped.id ? mapped : p))
                : [mapped, ...prev.products],
            }));
          })
          .catch((err) => console.warn('Product sync failed:', err));
      }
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
      if (getAuthToken('admin') && /^\d+$/.test(productId)) {
        apiRequest(`/products/${productId}/`, { method: 'DELETE', authScope: 'admin' }).catch((err) =>
          console.warn('Delete product sync failed:', err)
        );
      }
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
      if (getAuthToken('admin') && /^\d+$/.test(productId)) {
        apiRequest(`/products/${productId}/toggle-published/`, {
          method: 'POST',
          authScope: 'admin',
        }).catch((err) => console.warn('Toggle product published sync failed:', err));
      }
    },
    [commitState, appendLog]
  );

  const updateProductVariationStock = useCallback(
    (productId: string, variationId: string, stock: number) => {
      const nextStock = Math.max(0, stock);
      commitState((prev) => {
        const target = prev.products.find((p) => p.id === productId);
        return {
          ...prev,
          products: prev.products.map((p) =>
            p.id === productId
              ? {
                  ...p,
                  variations: p.variations.map((v) =>
                    v.id === variationId ? { ...v, stock: nextStock } : v
                  ),
                }
              : p
          ),
          activityLogs: appendLog(
            prev.activityLogs,
            `Updated Stock to ${nextStock}`,
            'Inventory',
            target?.name || productId
          ),
        };
      });
      if (getAuthToken('admin') && /^\d+$/.test(productId) && /^\d+$/.test(variationId)) {
        apiRequest(`/products/${productId}/variations/${variationId}/stock/`, {
          method: 'PATCH',
          authScope: 'admin',
          body: JSON.stringify({ stock: nextStock }),
        }).catch((err) => console.warn('Stock update sync failed:', err));
      }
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
      if (getAuthToken('admin') && /^\d+$/.test(productId)) {
        apiRequest(`/products/${productId}/`, {
          method: 'PATCH',
          authScope: 'admin',
          body: JSON.stringify({
            price_usd: Math.max(1, newPrice),
            compare_at_price_usd: newCompareAt && newCompareAt > 0 ? newCompareAt : null,
          }),
        }).catch((err) => console.warn('Price update sync failed:', err));
      }
    },
    [commitState, appendLog]
  );

  const upsertCategory = useCallback(
    (category: Category) => {
      const isExistingId = /^\d+$/.test(category.id);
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
      if (getAuthToken('admin')) {
        apiRequest<any>(isExistingId ? `/categories/${category.id}/` : '/categories/', {
          method: isExistingId ? 'PUT' : 'POST',
          authScope: 'admin',
          body: JSON.stringify({
            name: category.name,
            slug: category.slug,
            description: category.description,
            collection_tag: category.collectionTag,
            image_url: category.image,
            published: category.published,
            display_order: category.order,
          }),
        })
          .then((saved) => {
            const mapped = mapBackendCategory(saved);
            commitState((prev) => ({
              ...prev,
              categories: prev.categories.map((c) => (c.id === category.id ? mapped : c)),
            }));
          })
          .catch((err) => console.warn('Category sync failed:', err));
      }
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
      if (getAuthToken('admin') && /^\d+$/.test(categoryId)) {
        apiRequest(`/categories/${categoryId}/`, { method: 'DELETE', authScope: 'admin' }).catch((err) =>
          console.warn('Delete category sync failed:', err)
        );
      }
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
      if (getAuthToken('admin') && /^\d+$/.test(categoryId)) {
        apiRequest(`/categories/${categoryId}/reorder/`, {
          method: 'POST',
          authScope: 'admin',
          body: JSON.stringify({ direction: dir }),
        }).catch((err) => console.warn('Reorder category sync failed:', err));
      }
    },
    [commitState, appendLog]
  );

  const addMediaAsset = useCallback(
    (asset: Omit<MediaAsset, 'id' | 'uploadedAt'>) => {
      const tempId = `med-${Date.now()}`;
      const created: MediaAsset = {
        ...asset,
        id: tempId,
        uploadedAt: new Date().toISOString(),
      };
      commitState((prev) => ({
        ...prev,
        mediaLibrary: [created, ...prev.mediaLibrary],
        activityLogs: appendLog(prev.activityLogs, 'Uploaded Media Asset', 'Media', created.name),
      }));
      if (getAuthToken('admin')) {
        apiRequest<any>('/media/', {
          method: 'POST',
          authScope: 'admin',
          body: JSON.stringify({
            name: asset.name,
            url: asset.url,
            category: asset.category,
            source: asset.source,
          }),
        })
          .then((saved) => {
            const mapped = mapBackendMedia(saved);
            commitState((prev) => ({
              ...prev,
              mediaLibrary: prev.mediaLibrary.map((m) => (m.id === tempId ? mapped : m)),
            }));
          })
          .catch((err) => console.warn('Media upload sync failed:', err));
      }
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
      if (getAuthToken('admin') && /^\d+$/.test(assetId)) {
        apiRequest(`/media/${assetId}/`, { method: 'DELETE', authScope: 'admin' }).catch((err) =>
          console.warn('Delete media sync failed:', err)
        );
      }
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
      if (getAuthToken('admin') && /^\d+$/.test(section.id)) {
        apiRequest(`/homepage-sections/${section.id}/`, {
          method: 'PUT',
          authScope: 'admin',
          body: JSON.stringify({
            type: section.type,
            label: section.label,
            title: section.title,
            subtitle: section.subtitle,
            visible: section.visible,
            display_order: section.order,
            max_items: section.maxItems ?? null,
          }),
        }).catch((err) => console.warn('Homepage section sync failed:', err));
      }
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
      if (getAuthToken('admin') && /^\d+$/.test(sectionId)) {
        apiRequest(`/homepage-sections/${sectionId}/reorder/`, {
          method: 'POST',
          authScope: 'admin',
          body: JSON.stringify({ direction: dir }),
        }).catch((err) => console.warn('Reorder section sync failed:', err));
      }
    },
    [commitState, appendLog]
  );

  const upsertBanner = useCallback(
    (banner: Banner) => {
      const isExistingId = /^\d+$/.test(banner.id);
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
      if (getAuthToken('admin')) {
        apiRequest<any>(isExistingId ? `/banners/${banner.id}/` : '/banners/', {
          method: isExistingId ? 'PUT' : 'POST',
          authScope: 'admin',
          body: JSON.stringify({
            title: banner.title,
            subtitle: banner.subtitle,
            eyebrow: banner.eyebrow,
            cta_label: banner.ctaLabel,
            cta_target: banner.ctaTarget,
            image_url: banner.image,
            position: banner.position,
            active: banner.active,
            display_order: banner.order,
          }),
        })
          .then((saved) => {
            const mapped = mapBackendBanner(saved);
            commitState((prev) => ({
              ...prev,
              banners: prev.banners.map((b) => (b.id === banner.id ? mapped : b)),
            }));
          })
          .catch((err) => console.warn('Banner sync failed:', err));
      }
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
      if (getAuthToken('admin') && /^\d+$/.test(bannerId)) {
        apiRequest(`/banners/${bannerId}/`, { method: 'DELETE', authScope: 'admin' }).catch((err) =>
          console.warn('Delete banner sync failed:', err)
        );
      }
    },
    [commitState, appendLog]
  );

  const upsertCoupon = useCallback(
    (coupon: Coupon) => {
      const isExistingId = /^\d+$/.test(coupon.id);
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
      if (getAuthToken('admin')) {
        apiRequest<any>(isExistingId ? `/coupons/${coupon.id}/` : '/coupons/', {
          method: isExistingId ? 'PUT' : 'POST',
          authScope: 'admin',
          body: JSON.stringify({
            code: coupon.code,
            description: coupon.description,
            discount_type: coupon.type,
            value: coupon.value,
            min_order_amount_usd: coupon.minOrderAmount,
            max_uses: coupon.maxUses,
            expires_at: coupon.expiresAt || null,
            active: coupon.active,
          }),
        })
          .then((saved) => {
            const mapped = mapBackendCoupon(saved);
            commitState((prev) => ({
              ...prev,
              coupons: prev.coupons.map((c) => (c.id === coupon.id ? mapped : c)),
            }));
          })
          .catch((err) => console.warn('Coupon sync failed:', err));
      }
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
      if (getAuthToken('admin') && /^\d+$/.test(couponId)) {
        apiRequest(`/coupons/${couponId}/`, { method: 'DELETE', authScope: 'admin' }).catch((err) =>
          console.warn('Delete coupon sync failed:', err)
        );
      }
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
      if (getAuthToken('admin') && /^\d+$/.test(orderId)) {
        apiRequest<any>(`/orders/${orderId}/update-status/`, {
          method: 'POST',
          authScope: 'admin',
          body: JSON.stringify({ status, note }),
        })
          .then((saved) => {
            const mapped = mapBackendOrder(saved);
            commitState((prev) => ({
              ...prev,
              orders: prev.orders.map((o) => (o.id === orderId ? mapped : o)),
            }));
          })
          .catch((err) => console.warn('Order status sync failed:', err));
      }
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
      if (getAuthToken('admin') && /^\d+$/.test(orderId)) {
        apiRequest<any>(`/orders/${orderId}/verify-payment/`, {
          method: 'POST',
          authScope: 'admin',
        })
          .then((saved) => {
            const mapped = mapBackendOrder(saved);
            commitState((prev) => ({
              ...prev,
              orders: prev.orders.map((o) => (o.id === orderId ? mapped : o)),
            }));
          })
          .catch((err) => console.warn('Verify payment sync failed:', err));
      }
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
      if (getAuthToken('admin') && /^\d+$/.test(customerIdTarget)) {
        apiRequest(`/admin/customers/${customerIdTarget}/toggle-status/`, {
          method: 'POST',
          authScope: 'admin',
        }).catch((err) => console.warn('Toggle customer status sync failed:', err));
      }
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
      if (getAuthToken('admin') && /^\d+$/.test(reviewId)) {
        apiRequest(`/reviews/${reviewId}/moderate/`, {
          method: 'POST',
          authScope: 'admin',
          body: JSON.stringify({ status }),
        }).catch((err) => console.warn('Moderate review sync failed:', err));
      }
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
      if (getAuthToken('admin') && /^\d+$/.test(reviewId)) {
        apiRequest(`/reviews/${reviewId}/`, { method: 'DELETE', authScope: 'admin' }).catch((err) =>
          console.warn('Delete review sync failed:', err)
        );
      }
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
      if (getAuthToken('admin')) {
        apiRequest('/cms/page-content/', {
          method: 'PATCH',
          authScope: 'admin',
          body: JSON.stringify({
            about_eyebrow: content.aboutEyebrow,
            about_headline: content.aboutHeadline,
            about_intro: content.aboutIntro,
            about_story_body: content.aboutStoryBody,
            about_pillars: content.aboutPillars,
            contact_headline: content.contactHeadline,
            contact_subtitle: content.contactSubtitle,
            contact_address: content.contactAddress,
            contact_hours: content.contactHours,
            contact_phone: content.contactPhone,
            dubai_phone: content.dubaiPhone || '',
            telegram_handle: content.telegramHandle || '',
            contact_email: content.contactEmail,
          }),
        }).catch((err) => console.warn('Page content sync failed:', err));
      }
    },
    [commitState, appendLog]
  );

  const upsertFaq = useCallback(
    (faq: FaqItem) => {
      const isExistingId = /^\d+$/.test(faq.id);
      commitState((prev) => {
        const exists = prev.faqs.some((f) => f.id === faq.id);
        const faqs = exists ? prev.faqs.map((f) => (f.id === faq.id ? faq : f)) : [...prev.faqs, faq];
        return {
          ...prev,
          faqs,
          activityLogs: appendLog(prev.activityLogs, exists ? 'Updated FAQ' : 'Added FAQ', 'FAQ', faq.question),
        };
      });
      if (getAuthToken('admin')) {
        apiRequest<any>(isExistingId ? `/faqs/${faq.id}/` : '/faqs/', {
          method: isExistingId ? 'PUT' : 'POST',
          authScope: 'admin',
          body: JSON.stringify({
            question: faq.question,
            answer: faq.answer,
            category: faq.category,
            visible: faq.visible,
            display_order: faq.order,
          }),
        })
          .then((saved) => {
            const mapped = mapBackendFaq(saved);
            commitState((prev) => ({
              ...prev,
              faqs: prev.faqs.map((f) => (f.id === faq.id ? mapped : f)),
            }));
          })
          .catch((err) => console.warn('FAQ sync failed:', err));
      }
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
      if (getAuthToken('admin') && /^\d+$/.test(faqId)) {
        apiRequest(`/faqs/${faqId}/`, { method: 'DELETE', authScope: 'admin' }).catch((err) =>
          console.warn('Delete FAQ sync failed:', err)
        );
      }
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
      if (getAuthToken('admin') && /^\d+$/.test(faqId)) {
        apiRequest(`/faqs/${faqId}/reorder/`, {
          method: 'POST',
          authScope: 'admin',
          body: JSON.stringify({ direction: dir }),
        }).catch((err) => console.warn('Reorder FAQ sync failed:', err));
      }
    },
    [commitState]
  );

  const upsertNavLink = useCallback(
    (link: NavLinkItem) => {
      const isExistingId = /^\d+$/.test(link.id);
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
      if (getAuthToken('admin')) {
        apiRequest<any>(isExistingId ? `/nav-links/${link.id}/` : '/nav-links/', {
          method: isExistingId ? 'PUT' : 'POST',
          authScope: 'admin',
          body: JSON.stringify({
            label: link.label,
            target: link.target,
            visible: link.visible,
            display_order: link.order,
          }),
        })
          .then((saved) => {
            const mapped = mapBackendNavLink(saved);
            commitState((prev) => ({
              ...prev,
              navLinks: prev.navLinks.map((n) => (n.id === link.id ? mapped : n)),
            }));
          })
          .catch((err) => console.warn('Nav link sync failed:', err));
      }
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
      if (getAuthToken('admin') && /^\d+$/.test(linkId)) {
        apiRequest(`/nav-links/${linkId}/`, { method: 'DELETE', authScope: 'admin' }).catch((err) =>
          console.warn('Delete nav link sync failed:', err)
        );
      }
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
      if (getAuthToken('admin') && /^\d+$/.test(linkId)) {
        apiRequest(`/nav-links/${linkId}/reorder/`, {
          method: 'POST',
          authScope: 'admin',
          body: JSON.stringify({ direction: dir }),
        }).catch((err) => console.warn('Reorder nav link sync failed:', err));
      }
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
      if (getAuthToken('admin')) {
        apiRequest('/cms/footer/', {
          method: 'PATCH',
          authScope: 'admin',
          body: JSON.stringify({
            brand_statement: config.brandStatement,
            newsletter_headline: config.newsletterHeadline,
            copyright_text: config.copyrightText,
            show_whatsapp_button: config.showWhatsAppButton,
            shop_links: config.shopLinks,
            client_care_links: config.clientCareLinks,
          }),
        }).catch((err) => console.warn('Footer config sync failed:', err));
      }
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
      if (getAuthToken('admin')) {
        apiRequest('/settings/payment/', {
          method: 'PATCH',
          authScope: 'admin',
          body: JSON.stringify({
            chapa_enabled: settings.chapaEnabled,
            chapa_mode: settings.chapaMode,
            chapa_merchant_name: settings.chapaMerchantName,
            chapa_public_key_mask: settings.chapaPublicKeyMask,
            cod_enabled: settings.codEnabled,
            bank_transfer_enabled: settings.bankTransferEnabled,
            bank_account_info: settings.bankAccountInfo,
          }),
        }).catch((err) => console.warn('Payment settings sync failed:', err));
      }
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
      if (getAuthToken('admin')) {
        apiRequest('/settings/delivery/', {
          method: 'PATCH',
          authScope: 'admin',
          body: JSON.stringify({
            free_shipping_threshold_usd: settings.freeShippingThreshold,
            packaging_note: settings.packagingNote,
            whatsapp_concierge_enabled: settings.whatsappConciergeEnabled,
          }),
        }).catch((err) => console.warn('Delivery settings sync failed:', err));
        settings.zones.forEach((z) => {
          if (/^\d+$/.test(z.id)) {
            apiRequest(`/delivery-zones/${z.id}/`, {
              method: 'PUT',
              authScope: 'admin',
              body: JSON.stringify({
                name: z.name,
                region: z.region,
                fee_usd: z.fee,
                estimated_days: z.estimatedDays,
                active: z.active,
              }),
            }).catch((err) => console.warn('Delivery zone sync failed:', err));
          }
        });
      }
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
      if (getAuthToken('admin')) {
        apiRequest('/settings/store/', {
          method: 'PATCH',
          authScope: 'admin',
          body: JSON.stringify({
            store_name: settings.storeName,
            tagline: settings.tagline,
            currency_code: settings.currencyCode,
            currency_symbol: settings.currencySymbol,
            exchange_rate_etb: settings.exchangeRateEtb,
            tax_percent: settings.taxPercent,
            whatsapp_number: settings.whatsappNumber,
            support_email: settings.supportEmail,
            cloudinary_cloud_name: settings.cloudinaryCloudName,
            cloudinary_upload_preset: settings.cloudinaryUploadPreset,
            auto_approve_reviews: settings.autoApproveReviews,
          }),
        }).catch((err) => console.warn('Store settings sync failed:', err));
      }
    },
    [commitState, appendLog]
  );

  const upsertAdminUser = useCallback(
    (admin: AdminUser) => {
      const isExistingId = /^\d+$/.test(admin.id);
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
      if (getAuthToken('admin')) {
        const [firstName, ...rest] = admin.name.trim().split(' ');
        apiRequest<any>(isExistingId ? `/admin/users/${admin.id}/` : '/admin/users/', {
          method: isExistingId ? 'PATCH' : 'POST',
          authScope: 'admin',
          body: JSON.stringify({
            username: admin.email.split('@')[0],
            email: admin.email,
            first_name: firstName || admin.name,
            last_name: rest.join(' '),
            role: admin.role,
            is_active: admin.active,
            status: admin.active ? 'active' : 'blocked',
          }),
        })
          .then((saved) => {
            const mapped = mapBackendUserToAdmin(saved);
            commitState((prev) => ({
              ...prev,
              adminUsers: prev.adminUsers.map((a) => (a.id === admin.id ? mapped : a)),
            }));
          })
          .catch((err) => console.warn('Admin user sync failed:', err));
      }
    },
    [commitState, appendLog]
  );

  const toggleRolePermission = useCallback(
    (role: AdminRoleId, perm: PermissionKey) => {
      let nextPerms: PermissionKey[] = [];
      commitState((prev) => {
        const current = prev.rolePermissions[role] || [];
        const has = current.includes(perm);
        nextPerms = has ? current.filter((p) => p !== perm) : [...current, perm];
        return {
          ...prev,
          rolePermissions: {
            ...prev.rolePermissions,
            [role]: nextPerms,
          },
          activityLogs: appendLog(
            prev.activityLogs,
            `${has ? 'Revoked' : 'Granted'} ${perm}`,
            'Permissions',
            role
          ),
        };
      });
      if (getAuthToken('admin')) {
        apiRequest<any[]>('/admin/role-permissions/', { authScope: 'admin' })
          .then((rows) => {
            const target = rows.find((r) => r.role === role);
            if (target) {
              return apiRequest(`/admin/role-permissions/${target.id}/`, {
                method: 'PATCH',
                authScope: 'admin',
                body: JSON.stringify({ permissions: nextPerms }),
              });
            }
          })
          .catch((err) => console.warn('Role permission sync failed:', err));
      }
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
      if (getAuthToken('admin') && /^\d+$/.test(msgId)) {
        apiRequest(`/contact-messages/${msgId}/mark-replied/`, {
          method: 'POST',
          authScope: 'admin',
        }).catch((err) => console.warn('Mark replied sync failed:', err));
      }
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
