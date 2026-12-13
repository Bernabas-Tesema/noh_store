import React, { useState } from 'react';
import { Heart, Home, LayoutGrid, ShoppingBag, User, X } from 'lucide-react';
import { useNuhaStore } from '../../shared/store';
import { StorefrontHeader, StorefrontRoute } from './components/StorefrontHeader';
import { StorefrontFooter } from './components/StorefrontFooter';
import { HomeView } from './components/HomeView';
import { CatalogView } from './components/CatalogView';
import { ProductDetailView } from './components/ProductDetailView';
import { BagDrawer } from './components/BagDrawer';
import { WishlistView } from './components/WishlistView';
import { CheckoutView } from './components/CheckoutView';
import { AccountView, OrderTrackingView } from './components/AccountAndOrdersView';
import { AboutView, ContactView, FaqView } from './components/CmsViews';

const RECENTLY_VIEWED_KEY = 'nuha_recently_viewed_v1';

interface CustomerAppProps {
  onSwitchToAdmin: () => void;
}

export const CustomerApp: React.FC<CustomerAppProps> = ({ onSwitchToAdmin }) => {
  const { state, cart, wishlistIds, addToCart } = useNuhaStore();
  const [route, setRoute] = useState<StorefrontRoute>('home');
  const [activeProductId, setActiveProductId] = useState<string>('');
  const [catalogCategoryId, setCatalogCategoryId] = useState<string>('all');
  const [trackingOrderNum, setTrackingOrderNum] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [bagOpen, setBagOpen] = useState<boolean>(false);
  const [mobileCatSheetOpen, setMobileCatSheetOpen] = useState<boolean>(false);
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENTLY_VIEWED_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const publishedCategories = [...state.categories]
    .filter((c) => c.published)
    .sort((a, b) => a.order - b.order);

  const bagCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const navigate = (nextRoute: StorefrontRoute, param?: string) => {
    if (nextRoute === 'catalog' && param) {
      setCatalogCategoryId(param);
    } else if (nextRoute === 'catalog') {
      setCatalogCategoryId('all');
    }
    if (nextRoute === 'track' && param) {
      setTrackingOrderNum(param);
    }
    setMobileCatSheetOpen(false);
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openProduct = (productId: string) => {
    setActiveProductId(productId);
    setMobileCatSheetOpen(false);
    setRecentlyViewedIds((prev) => {
      const updated = [productId, ...prev.filter((id) => id !== productId)].slice(0, 12);
      try {
        localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(updated));
      } catch {
        // ignore storage quota
      }
      return updated;
    });
    setRoute('product');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBuyNow = (productId: string, variationId: string, qty: number) => {
    addToCart(productId, variationId, qty);
    setBagOpen(false);
    navigate('checkout');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5EFE6] text-[#181412] overflow-x-clip">
      <StorefrontHeader
        route={route}
        activeCategoryId={catalogCategoryId}
        onNavigate={navigate}
        onOpenCart={() => setBagOpen(true)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSwitchToAdmin={onSwitchToAdmin}
      />

      <main className="flex-1">
        {route === 'home' && (
          <HomeView
            onNavigate={navigate}
            onOpenProduct={openProduct}
            recentlyViewedIds={recentlyViewedIds}
          />
        )}

        {route === 'catalog' && (
          <CatalogView
            key={catalogCategoryId}
            initialCategoryId={catalogCategoryId}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onOpenProduct={openProduct}
          />
        )}

        {route === 'product' && (
          <ProductDetailView
            key={activeProductId}
            productId={activeProductId}
            onBack={() => navigate('catalog')}
            onAddedToBag={() => setBagOpen(true)}
            onBuyNow={handleBuyNow}
          />
        )}

        {route === 'wishlist' && (
          <WishlistView
            onOpenProduct={openProduct}
            onBrowseCatalog={() => navigate('catalog')}
            onAddedToBag={() => setBagOpen(true)}
          />
        )}

        {route === 'checkout' && (
          <CheckoutView
            onOrderConfirmed={(orderNumber) => navigate('track', orderNumber)}
            onContinueShopping={() => navigate('catalog')}
          />
        )}

        {route === 'account' && (
          <AccountView onTrackOrder={(orderNumber) => navigate('track', orderNumber)} />
        )}

        {route === 'track' && <OrderTrackingView initialOrderNumber={trackingOrderNum} />}

        {route === 'about' && <AboutView />}
        {route === 'contact' && <ContactView />}
        {route === 'faq' && <FaqView />}
      </main>

      <BagDrawer
        open={bagOpen}
        onClose={() => setBagOpen(false)}
        onCheckout={() => navigate('checkout')}
        onOpenProduct={openProduct}
      />

      {/* Mobile Bottom Sheet for Categories */}
      {mobileCatSheetOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-[#181412]/60 backdrop-blur-xs flex items-end"
          onClick={() => setMobileCatSheetOpen(false)}
        >
          <div
            className="w-full bg-[#FAF7F2] border-t border-[#DED3C4] max-h-[78vh] flex flex-col pb-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3.5 border-b border-[#E3D9CA] bg-[#F5EFE6] flex items-center justify-between">
              <span className="font-editorial text-xl font-semibold text-[#181412]">
                All Categories ({publishedCategories.length})
              </span>
              <button
                type="button"
                onClick={() => setMobileCatSheetOpen(false)}
                className="p-1.5 text-[#463F3A] cursor-pointer"
                aria-label="Close categories sheet"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 overflow-y-auto grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => navigate('catalog')}
                className="col-span-2 p-3 bg-[#181412] text-[#FAF7F2] text-xs uppercase tracking-[0.1em] font-semibold text-center cursor-pointer"
              >
                Browse All Products (
                {
                  state.products.filter(
                    (p) => p.published && p.variations.some((v) => v.stock > 0)
                  ).length
                }
                )
              </button>
              {publishedCategories.map((cat) => {
                const count = state.products.filter(
                  (p) =>
                    p.published &&
                    p.categoryId === cat.id &&
                    p.variations.some((v) => v.stock > 0)
                ).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => navigate('catalog', cat.id)}
                    className="p-2.5 bg-[#FFFFFF] border border-[#E3D9CA] flex items-center gap-2.5 text-left cursor-pointer"
                  >
                    <img
                      src={cat.image}
                      alt={cat.name}
                      className="w-11 h-11 object-contain bg-[#FFFFFF] border border-[#EFE7DC] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#181412] truncate">
                        {cat.name}
                      </div>
                      <div className="text-[10px] font-mono text-[#786D65]">{count} items</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <StorefrontFooter onNavigate={navigate} onSwitchToAdmin={onSwitchToAdmin} />

      {/* Mobile Fixed Bottom Navigation (Home, Categories, Account, Favorites, Cart) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-[#FAF7F2]/95 backdrop-blur-md border-t border-[#DED3C4] grid grid-cols-5 items-center"
      >
        <button
          type="button"
          onClick={() => navigate('home')}
          className={`flex flex-col items-center justify-center h-full gap-0.5 cursor-pointer ${
            route === 'home' ? 'text-[#731014] font-semibold' : 'text-[#463F3A]'
          }`}
        >
          <Home className="w-5 h-5" />
          <span className="text-[10px] tracking-tight">Home</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileCatSheetOpen((v) => !v)}
          className={`flex flex-col items-center justify-center h-full gap-0.5 cursor-pointer ${
            route === 'catalog' || mobileCatSheetOpen
              ? 'text-[#731014] font-semibold'
              : 'text-[#463F3A]'
          }`}
        >
          <LayoutGrid className="w-5 h-5" />
          <span className="text-[10px] tracking-tight">Categories</span>
        </button>

        <button
          type="button"
          onClick={() => navigate('account')}
          className={`flex flex-col items-center justify-center h-full gap-0.5 cursor-pointer ${
            route === 'account' ? 'text-[#731014] font-semibold' : 'text-[#463F3A]'
          }`}
        >
          <User className="w-5 h-5" />
          <span className="text-[10px] tracking-tight">Account</span>
        </button>

        <button
          type="button"
          onClick={() => navigate('wishlist')}
          className={`relative flex flex-col items-center justify-center h-full gap-0.5 cursor-pointer ${
            route === 'wishlist' ? 'text-[#731014] font-semibold' : 'text-[#463F3A]'
          }`}
        >
          <div className="relative">
            <Heart className={`w-5 h-5 ${route === 'wishlist' ? 'fill-current' : ''}`} />
            {wishlistIds.length > 0 && (
              <span className="absolute -top-1 -right-2 min-w-[14px] h-[14px] px-0.5 rounded-full bg-[#731014] text-[#FAF7F2] text-[9px] font-mono font-semibold flex items-center justify-center tabular-nums">
                {wishlistIds.length}
              </span>
            )}
          </div>
          <span className="text-[10px] tracking-tight">Favorites</span>
        </button>

        <button
          type="button"
          onClick={() => setBagOpen(true)}
          className="relative flex flex-col items-center justify-center h-full gap-0.5 text-[#181412] cursor-pointer"
        >
          <div className="relative">
            <ShoppingBag className="w-5 h-5" />
            {bagCount > 0 && (
              <span className="absolute -top-1 -right-2 min-w-[14px] h-[14px] px-0.5 rounded-full bg-[#181412] text-[#FAF7F2] text-[9px] font-mono font-semibold flex items-center justify-center tabular-nums">
                {bagCount}
              </span>
            )}
          </div>
          <span className="text-[10px] tracking-tight">Cart</span>
        </button>
      </nav>
    </div>
  );
};
