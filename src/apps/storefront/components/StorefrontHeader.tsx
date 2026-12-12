import React, { useMemo, useState } from 'react';
import {
  Bell,
  ChevronDown,
  Heart,
  Menu,
  Package,
  Search,
  ShoppingBag,
  Tag,
  User,
  X,
} from 'lucide-react';
import { useNuhaStore } from '../../../shared/store';

export type StorefrontRoute =
  | 'home'
  | 'catalog'
  | 'product'
  | 'wishlist'
  | 'checkout'
  | 'account'
  | 'track'
  | 'about'
  | 'contact'
  | 'faq';

interface StorefrontHeaderProps {
  route: StorefrontRoute;
  activeCategoryId?: string;
  onNavigate: (route: StorefrontRoute, param?: string) => void;
  onOpenCart: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSwitchToAdmin?: () => void;
}

export const StorefrontHeader: React.FC<StorefrontHeaderProps> = ({
  route,
  activeCategoryId = 'all',
  onNavigate,
  onOpenCart,
  searchQuery,
  onSearchChange,
  onSwitchToAdmin,
}) => {
  const { state, cart, wishlistIds, currentCustomer } = useNuhaStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);

  const visibleNav = useMemo(
    () =>
      [...state.navLinks]
        .filter((n) => n.visible)
        .sort((a, b) => a.order - b.order)
        .slice(0, 5),
    [state.navLinks]
  );

  const publishedCategories = useMemo(
    () =>
      [...state.categories]
        .filter((c) => c.published)
        .sort((a, b) => a.order - b.order),
    [state.categories]
  );

  const bagCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const activeCoupons = useMemo(
    () => state.coupons.filter((c) => c.active),
    [state.coupons]
  );

  const recentOrder = useMemo(() => {
    if (currentCustomer) {
      return state.orders.find(
        (o) =>
          o.customerId === currentCustomer.id ||
          o.customerEmail.toLowerCase() === currentCustomer.email.toLowerCase()
      );
    }
    return state.orders[0];
  }, [state.orders, currentCustomer]);

  const notificationsCount = activeCoupons.length + (recentOrder ? 1 : 0);

  const handleLinkClick = (target: string) => {
    setMobileMenuOpen(false);
    if (target.startsWith('category:')) {
      onNavigate('catalog', target.replace('category:', ''));
      return;
    }
    const validRoutes: StorefrontRoute[] = [
      'home',
      'catalog',
      'about',
      'contact',
      'faq',
      'track',
      'wishlist',
      'account',
    ];
    if (validRoutes.includes(target as StorefrontRoute)) {
      onNavigate(target as StorefrontRoute);
    } else {
      onNavigate('catalog');
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onNavigate('catalog', activeCategoryId !== 'all' ? activeCategoryId : undefined);
  };

  return (
    <>
      {/* Sticky Compact Top Bar (Mobile: 48px, Desktop: 64px) */}
      <header className="sticky top-0 z-40 bg-[#F5EFE6]/95 backdrop-blur-md border-b border-[#E3D9CA]">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 h-12 md:h-16 flex items-center justify-between gap-3 md:gap-5">
          {/* Left: Mobile Drawer Trigger + Brand Wordmark */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden w-10 h-10 -ml-1.5 flex items-center justify-center text-[#181412] hover:text-[#731014] cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="font-editorial text-lg sm:text-2xl font-semibold tracking-[0.18em] sm:tracking-[0.22em] text-[#181412] hover:text-[#731014] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {state.storeSettings.storeName}
            </button>
          </div>

          {/* Desktop Standalone Search Bar (Separated from Categories Dropdown) */}
          <form
            onSubmit={handleSearchSubmit}
            className="hidden md:flex flex-1 max-w-xl items-center bg-[#FFFFFF] border border-[#DED3C4] focus-within:border-[#731014] rounded-full overflow-hidden transition-colors h-10 px-1.5"
          >
            <Search className="w-4 h-4 text-[#6F655E] ml-2.5 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search cosmetics, human hair, fashion, perfume, shoes..."
              className="flex-1 min-w-0 px-3 text-sm text-[#181412] placeholder:text-[#8E837A] bg-transparent focus:outline-hidden"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="p-1.5 text-[#8E837A] hover:text-[#181412] cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="submit"
              className="px-4 py-1.5 rounded-full bg-[#181412] hover:bg-[#731014] text-[#FAF7F2] text-xs font-semibold transition-colors cursor-pointer"
            >
              Search
            </button>
          </form>

          {/* Desktop Separate Categories Dropdown */}
          <div className="hidden md:flex relative items-center shrink-0">
            <select
              aria-label="Categories dropdown"
              value={route === 'catalog' ? activeCategoryId : 'all'}
              onChange={(e) => onNavigate('catalog', e.target.value || undefined)}
              className="appearance-none bg-[#FFFFFF] border border-[#DED3C4] hover:border-[#731014] rounded-full pl-4 pr-8 h-10 text-xs font-semibold text-[#181412] focus:border-[#731014] focus:outline-hidden cursor-pointer max-w-[175px]"
            >
              <option value="all">Categories: All</option>
              {publishedCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 pointer-events-none -ml-6 text-[#463F3A]" />
          </div>

          {/* Right Actions: Account, Notifications, Wishlist (Desktop), Cart */}
          <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('account')}
              className="inline-flex items-center justify-center gap-1.5 min-w-[40px] min-h-[40px] px-1.5 sm:px-2 text-[#181412] hover:text-[#731014] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              aria-label="Account"
            >
              <User className="w-[18px] h-[18px]" />
              <span className="hidden xl:inline text-xs tracking-[0.04em] font-medium">
                {currentCustomer ? currentCustomer.fullName.split(' ')[0] : 'Account'}
              </span>
            </button>

            {/* Notifications Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative inline-flex items-center justify-center min-w-[40px] min-h-[40px] text-[#181412] hover:text-[#731014] transition-colors cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="w-[18px] h-[18px]" />
                {notificationsCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-[15px] h-[15px] px-0.5 rounded-full bg-[#731014] text-[#FAF7F2] text-[9px] font-mono font-semibold flex items-center justify-center tabular-nums">
                    {notificationsCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />
                  <div className="absolute right-0 top-full mt-2 w-72 sm:w-80 bg-[#FFFFFF] border border-[#DED3C4] shadow-xl z-50 p-4 space-y-3 text-left rounded-xl">
                    <div className="flex items-center justify-between border-b border-[#EFE7DC] pb-2">
                      <span className="text-xs uppercase tracking-[0.12em] font-semibold text-[#181412]">
                        Store Alerts &amp; Offers
                      </span>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-[#8E837A] hover:text-[#181412] cursor-pointer"
                        aria-label="Close notifications"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {recentOrder && (
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          onNavigate('track', recentOrder.orderNumber);
                        }}
                        className="w-full p-2.5 bg-[#FAF7F2] border border-[#E3D9CA] hover:border-[#731014] rounded-lg text-left flex items-start gap-2.5 cursor-pointer"
                      >
                        <Package className="w-4 h-4 text-[#731014] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#181412]">
                            Order {recentOrder.orderNumber} · {recentOrder.status.toUpperCase()}
                          </div>
                          <div className="text-[11px] text-[#6F655E] truncate">
                            Tap to track or rate purchased items
                          </div>
                        </div>
                      </button>
                    )}

                    {activeCoupons.slice(0, 2).map((coupon) => (
                      <button
                        key={coupon.id}
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          onNavigate('catalog');
                        }}
                        className="w-full p-2.5 bg-[#F5EFE6]/70 border border-[#E3D9CA] hover:border-[#731014] rounded-lg text-left flex items-start gap-2.5 cursor-pointer"
                      >
                        <Tag className="w-4 h-4 text-[#731014] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#181412]">
                            Code <span className="font-mono text-[#731014]">{coupon.code}</span>
                          </div>
                          <div className="text-[11px] text-[#6F655E] line-clamp-2">
                            {coupon.description}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => onNavigate('wishlist')}
              className="hidden md:inline-flex relative items-center justify-center min-w-[40px] min-h-[40px] text-[#181412] hover:text-[#731014] transition-colors cursor-pointer"
              aria-label="Favorites"
            >
              <Heart className="w-[18px] h-[18px]" />
              {wishlistIds.length > 0 && (
                <span className="absolute top-1.5 right-1 min-w-[15px] h-[15px] px-0.5 rounded-full bg-[#181412] text-[#FAF7F2] text-[9px] font-mono font-semibold flex items-center justify-center tabular-nums">
                  {wishlistIds.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              className="relative inline-flex items-center justify-center gap-1.5 min-w-[40px] min-h-[40px] px-2 md:px-4 md:py-2 md:rounded-full md:bg-[#181412] md:hover:bg-[#731014] text-[#181412] md:text-[#FAF7F2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              aria-label="Shopping cart"
            >
              <ShoppingBag className="w-[18px] h-[18px] md:w-4 md:h-4" />
              <span className="hidden md:inline text-xs uppercase tracking-[0.06em] font-semibold">
                Cart ({bagCount})
              </span>
              <span className="md:hidden absolute top-1.5 right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[#181412] text-[#FAF7F2] text-[9px] font-mono font-semibold flex items-center justify-center tabular-nums">
                {bagCount}
              </span>
            </button>
          </div>
        </div>

        {/* Desktop Organized Category & Navigation Bar */}
        <div className="hidden md:block border-t border-[#E3D9CA] bg-[#FAF7F2]">
          <div className="max-w-[1440px] mx-auto px-6 lg:px-8 h-10 flex items-center justify-between gap-6">
            <div className="flex items-center gap-5 overflow-x-auto no-scrollbar py-1">
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setCatDropdownOpen((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.06em] text-[#731014] hover:text-[#181412] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Menu className="w-3.5 h-3.5" />
                  <span>All Categories</span>
                  <ChevronDown className="w-3 h-3" />
                </button>

                {catDropdownOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setCatDropdownOpen(false)}
                    />
                    <div className="absolute left-0 top-full mt-2 w-64 bg-[#FFFFFF] border border-[#E3D9CA] rounded-xl shadow-xl py-2 z-50">
                      <button
                        type="button"
                        onClick={() => {
                          setCatDropdownOpen(false);
                          onNavigate('catalog');
                        }}
                        className="w-full px-4 py-2 text-left text-xs uppercase tracking-wider font-semibold text-[#731014] hover:bg-[#F5EFE6] cursor-pointer"
                      >
                        View All Products (
                        {
                          state.products.filter(
                            (p) => p.published && p.variations.some((v) => v.stock > 0)
                          ).length
                        }
                        )
                      </button>
                      <div className="border-t border-[#EFE7DC] my-1" />
                      {publishedCategories.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            setCatDropdownOpen(false);
                            onNavigate('catalog', cat.id);
                          }}
                          className="w-full px-4 py-2 text-left text-sm text-[#181412] hover:bg-[#F5EFE6] hover:text-[#731014] transition-colors cursor-pointer flex items-center justify-between"
                        >
                          <span>{cat.name}</span>
                          <span className="text-[11px] font-mono text-[#8E837A]">
                            {
                              state.products.filter(
                                (p) =>
                                  p.published &&
                                  p.categoryId === cat.id &&
                                  p.variations.some((v) => v.stock > 0)
                              ).length
                            }
                          </span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              <span className="h-3.5 w-px bg-[#DED3C4] shrink-0" />

              {publishedCategories.map((cat) => {
                const isSelected = route === 'catalog' && activeCategoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onNavigate('catalog', cat.id)}
                    className={`text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isSelected
                        ? 'font-semibold text-[#731014] underline underline-offset-4'
                        : 'text-[#463F3A] hover:text-[#181412] font-medium'
                    }`}
                  >
                    {cat.name}
                  </button>
                );
              })}
            </div>

            <nav className="hidden xl:flex items-center gap-5 shrink-0 border-l border-[#DED3C4] pl-5">
              {visibleNav.map((item) => {
                const active = route === item.target;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleLinkClick(item.target)}
                    className={`text-[11px] uppercase tracking-[0.08em] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'text-[#731014] font-semibold'
                        : 'text-[#6F655E] hover:text-[#181412] font-medium'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Mobile Slide-Down Drawer Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#E3D9CA] bg-[#FAF7F2] px-4 py-4 space-y-3 max-h-[75vh] overflow-y-auto shadow-lg">
            <div className="space-y-1.5">
              <div className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[#731014]">
                Shop By Category
              </div>
              <div className="grid grid-cols-2 gap-2">
                {publishedCategories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigate('catalog', cat.id);
                    }}
                    className="px-3 py-2 bg-[#FFFFFF] border border-[#E3D9CA] rounded-lg text-left text-xs font-medium text-[#181412] hover:border-[#731014] truncate cursor-pointer"
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-[#E3D9CA] space-y-1">
              {visibleNav.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleLinkClick(item.target)}
                  className="block w-full text-left py-2 text-xs uppercase tracking-[0.08em] text-[#181412] font-medium border-b border-[#EFE7DC]"
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate('account');
                }}
                className="block w-full text-left py-2 text-xs uppercase tracking-[0.08em] text-[#731014] font-semibold border-b border-[#EFE7DC]"
              >
                {currentCustomer ? `My Account (${currentCustomer.fullName})` : 'Sign In / Create Account'}
              </button>
              {onSwitchToAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onSwitchToAdmin();
                  }}
                  className="block w-full text-left py-2 text-xs uppercase tracking-[0.08em] text-[#463F3A] font-medium"
                >
                  Admin Management Console
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Mobile View: Standalone Full-Width Search Bar + Separate Categories Dropdown Row */}
      <div className="md:hidden bg-[#F5EFE6] border-b border-[#E3D9CA] px-3 py-2.5 space-y-2.5">
        {/* 1. Separate Rounded-Full Search Bar (Matching Reference Phone Layout) */}
        <form
          onSubmit={handleSearchSubmit}
          className="flex items-center bg-[#FFFFFF] border border-[#DED3C4] focus-within:border-[#731014] rounded-full h-10 px-3 shadow-xs"
        >
          <Search className="w-4 h-4 text-[#463F3A] shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search NUHA cosmetics, hair, fashion..."
            className="flex-1 min-w-0 px-2.5 text-sm text-[#181412] placeholder:text-[#8E837A] bg-transparent focus:outline-hidden"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="p-1 text-[#8E837A] hover:text-[#181412] cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          ) : null}
          <button
            type="submit"
            aria-label="Search"
            className="ml-1 px-3 py-1 rounded-full bg-[#181412] text-[#FAF7F2] text-[11px] font-semibold cursor-pointer"
          >
            Go
          </button>
        </form>

        {/* 2. Separate Categories Dropdown + Scrollable Category Navigation */}
        <div className="flex items-center gap-2">
          <div className="relative shrink-0">
            <select
              aria-label="Select Category"
              value={route === 'catalog' ? activeCategoryId : 'all'}
              onChange={(e) => onNavigate('catalog', e.target.value || undefined)}
              className="appearance-none bg-[#FFFFFF] border border-[#DED3C4] rounded-full pl-3 pr-7 py-1.5 text-xs font-semibold text-[#181412] focus:border-[#731014] focus:outline-hidden cursor-pointer max-w-[145px]"
            >
              <option value="all">Categories</option>
              {publishedCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#463F3A]" />
          </div>

          <div className="flex-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {publishedCategories.map((cat) => {
              const active = route === 'catalog' && activeCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onNavigate('catalog', cat.id)}
                  className={`px-3 py-1.5 rounded-full text-xs whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#731014] text-[#FAF7F2] border-[#731014] font-semibold'
                      : 'bg-[#FFFFFF] text-[#463F3A] border-[#DED3C4] font-medium'
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
};
