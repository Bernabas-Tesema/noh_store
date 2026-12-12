import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Star,
} from 'lucide-react';
import { useNuhaStore } from '../../../shared/store';
import { formatPrimaryPrice, formatSecondaryPrice } from '../../../shared/crypto';
import { Product } from '../../../shared/types';
import { StorefrontRoute } from './StorefrontHeader';
import { ProductCard } from './ProductCard';

interface HomeViewProps {
  onNavigate: (route: StorefrontRoute, param?: string) => void;
  onOpenProduct: (productId: string) => void;
  recentlyViewedIds: string[];
}

interface CarouselShelfProps {
  title: string;
  subtitle?: string;
  items: Product[];
  onSeeAll: () => void;
  seeAllLabel?: string;
  onOpenProduct: (productId: string) => void;
}

const ProductCarouselShelf: React.FC<CarouselShelfProps> = ({
  title,
  subtitle,
  items,
  onSeeAll,
  seeAllLabel = 'See more',
  onOpenProduct,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  if (items.length === 0) return null;

  const scrollBy = (offset: number) => {
    scrollRef.current?.scrollBy({ left: offset, behavior: 'smooth' });
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-editorial text-lg sm:text-2xl font-semibold text-[#181412] leading-tight">
            {title}
          </h2>
          {subtitle && (
            <p className="text-[11px] sm:text-sm text-[#6F655E] mt-0.5 truncate">{subtitle}</p>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden md:flex items-center gap-1">
            <button
              type="button"
              onClick={() => scrollBy(-460)}
              aria-label={`Scroll ${title} left`}
              className="w-8 h-8 rounded-full flex items-center justify-center bg-[#FFFFFF] border border-[#DED3C4] text-[#181412] hover:border-[#731014] hover:text-[#731014] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollBy(460)}
              aria-label={`Scroll ${title} right`}
              className="w-8 h-8 rounded-full flex items-center justify-center bg-[#FFFFFF] border border-[#DED3C4] text-[#181412] hover:border-[#731014] hover:text-[#731014] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={onSeeAll}
            className="text-xs font-semibold text-[#731014] hover:text-[#181412] whitespace-nowrap cursor-pointer"
          >
            {seeAllLabel}
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex gap-2.5 sm:gap-4 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-1"
      >
        {items.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            onOpenProduct={onOpenProduct}
            variant="carousel"
          />
        ))}
      </div>
    </div>
  );
};

export const HomeView: React.FC<HomeViewProps> = ({
  onNavigate,
  onOpenProduct,
  recentlyViewedIds,
}) => {
  const { state, addToCart } = useNuhaStore();
  const { homepageSections, banners, products, categories, reviews, pageContent, storeSettings } =
    state;

  const [filterCat, setFilterCat] = useState<string>('all');
  const [filterCollection, setFilterCollection] = useState<string>('all');
  const [filterMaterial, setFilterMaterial] = useState<string>('all');
  const [sortOrder, setSortOrder] = useState<'suggested' | 'price-asc' | 'price-desc'>('suggested');
  const [visibleLimit, setVisibleLimit] = useState<number>(10);
  const [categoriesExpanded, setCategoriesExpanded] = useState<boolean>(false);
  const [quickAddedId, setQuickAddedId] = useState<string | null>(null);

  // Promotional Carousel state (keep only hero & editorial slides — exclude 3rd promo banner image)
  const activeBanners = useMemo(
    () =>
      [...banners]
        .filter((b) => b.active && b.position !== 'promo')
        .sort((a, b) => a.order - b.order),
    [banners]
  );
  const [bannerIdx, setBannerIdx] = useState<number>(0);
  const [bannerPaused, setBannerPaused] = useState<boolean>(false);

  useEffect(() => {
    if (activeBanners.length <= 1 || bannerPaused) return;
    const timer = setInterval(() => {
      setBannerIdx((prev) => (prev + 1) % activeBanners.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [activeBanners.length, bannerPaused]);

  const safeBannerIdx = activeBanners.length > 0 ? bannerIdx % activeBanners.length : 0;

  const publishedProducts = useMemo(
    () =>
      products
        .filter((p) => p.published && p.variations.some((v) => v.stock > 0))
        .sort((a, b) => a.order - b.order),
    [products]
  );

  const publishedCategories = useMemo(
    () => categories.filter((c) => c.published).sort((a, b) => a.order - b.order),
    [categories]
  );

  // Curated shelves derived directly from live store products
  const todaysDeals = useMemo(
    () =>
      publishedProducts
        .filter((p) => p.compareAtPrice && p.compareAtPrice > p.price)
        .sort((a, b) => {
          const discA = a.compareAtPrice ? (a.compareAtPrice - a.price) / a.compareAtPrice : 0;
          const discB = b.compareAtPrice ? (b.compareAtPrice - b.price) / b.compareAtPrice : 0;
          return discB - discA;
        })
        .slice(0, 12),
    [publishedProducts]
  );

  const mobileSpotlightPair = useMemo(
    () => (todaysDeals.length >= 2 ? todaysDeals.slice(0, 2) : publishedProducts.slice(0, 2)),
    [todaysDeals, publishedProducts]
  );

  const bestSellers = useMemo(
    () =>
      [...publishedProducts]
        .sort((a, b) => {
          if (a.featured !== b.featured) return a.featured ? -1 : 1;
          return a.order - b.order;
        })
        .slice(0, 12),
    [publishedProducts]
  );

  const newArrivals = useMemo(
    () =>
      [...publishedProducts]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 12),
    [publishedProducts]
  );

  const recommendedProducts = useMemo(() => {
    const byCategory: Product[] = [];
    publishedCategories.forEach((cat) => {
      const catItems = publishedProducts.filter((p) => p.categoryId === cat.id);
      if (catItems[0]) byCategory.push(catItems[0]);
      if (catItems[1]) byCategory.push(catItems[1]);
    });
    return byCategory.slice(0, 14);
  }, [publishedProducts, publishedCategories]);

  const recentlyViewedProducts = useMemo(() => {
    const mapped = recentlyViewedIds
      .map((id) => publishedProducts.find((p) => p.id === id))
      .filter(Boolean) as Product[];
    if (mapped.length > 0) return mapped.slice(0, 10);
    return publishedProducts.slice(0, 8);
  }, [recentlyViewedIds, publishedProducts]);

  const uniqueCollections = useMemo(
    () => Array.from(new Set(publishedProducts.map((p) => p.collection))),
    [publishedProducts]
  );
  const uniqueMaterials = useMemo(
    () => Array.from(new Set(publishedProducts.map((p) => p.material))),
    [publishedProducts]
  );

  const filteredGridProducts = useMemo(() => {
    const list = publishedProducts.filter((p) => {
      if (filterCat !== 'all' && p.categoryId !== filterCat) return false;
      if (filterCollection !== 'all' && p.collection !== filterCollection) return false;
      if (filterMaterial !== 'all' && p.material !== filterMaterial) return false;
      return true;
    });
    if (sortOrder === 'price-asc') return [...list].sort((a, b) => a.price - b.price);
    if (sortOrder === 'price-desc') return [...list].sort((a, b) => b.price - a.price);
    return list;
  }, [publishedProducts, filterCat, filterCollection, filterMaterial, sortOrder]);

  const orderedSections = useMemo(
    () => [...homepageSections].filter((s) => s.visible).sort((a, b) => a.order - b.order),
    [homepageSections]
  );

  const editorialBanner = useMemo(
    () => banners.find((b) => b.position === 'editorial' && b.active) || banners[0],
    [banners]
  );

  const promoBanner = useMemo(
    () => banners.find((b) => b.position === 'promo' && b.active),
    [banners]
  );

  const approvedReviews = useMemo(
    () => reviews.filter((r) => r.status === 'approved'),
    [reviews]
  );

  const handleBannerAction = (target: string) => {
    if (target.startsWith('category:')) {
      onNavigate('catalog', target.replace('category:', ''));
      return;
    }
    onNavigate((target as StorefrontRoute) || 'catalog');
  };

  return (
    <div className="bg-[#F5EFE6]">
      {/* Mobile Quick-Compare 2-Column Deal Row + Dark Store Bar (Matching Reference Mobile Layout) */}
      {mobileSpotlightPair.length >= 2 && (
        <div className="md:hidden bg-[#FFFFFF] border-b border-[#E3D9CA]">
          <div className="grid grid-cols-2 divide-x divide-[#EFE7DC] px-2 py-2.5">
            {mobileSpotlightPair.map((item) => {
              const firstVar = item.variations.find((v) => v.stock > 0) || item.variations[0];
              const isJustAdded = quickAddedId === item.id;
              return (
                <div key={item.id} className="px-2 flex flex-col justify-between gap-1.5">
                  <button
                    type="button"
                    onClick={() => onOpenProduct(item.id)}
                    className="text-left space-y-0.5 cursor-pointer"
                  >
                    <div className="text-base font-mono font-bold text-[#181412] tabular-nums leading-tight">
                      {formatPrimaryPrice(item.price, storeSettings)}
                    </div>
                    <div className="text-[11px] font-mono text-[#731014] font-semibold">
                      {formatSecondaryPrice(item.price, storeSettings)} · Verified
                    </div>
                    <div className="text-[11px] text-[#6F655E] line-clamp-1">{item.name}</div>
                  </button>

                  <button
                    type="button"
                    disabled={!firstVar || firstVar.stock === 0}
                    onClick={() => {
                      if (!firstVar) return;
                      addToCart(item.id, firstVar.id, 1);
                      setQuickAddedId(item.id);
                      setTimeout(() => setQuickAddedId(null), 1300);
                    }}
                    className={`w-full py-1.5 rounded-full text-xs font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer ${
                      isJustAdded
                        ? 'bg-[#731014] text-[#FAF7F2]'
                        : 'bg-[#181412] text-[#FAF7F2]'
                    }`}
                  >
                    {isJustAdded ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Added</span>
                      </>
                    ) : (
                      <span>Add to cart</span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="bg-[#181412] text-[#FAF7F2] px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">
                China &amp; Dubai Direct Imports
              </div>
              <div className="text-[11px] text-[#BDB3A8] truncate">
                Dual ETB &amp; USD pricing · Addis delivery
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('about')}
              className="px-3 py-1 rounded-full bg-[#FFFFFF] text-[#181412] text-[11px] font-semibold shrink-0 cursor-pointer"
            >
              Learn more
            </button>
          </div>
        </div>
      )}

      {orderedSections.map((section) => {
        if (section.type === 'hero_banner' && activeBanners.length > 0) {
          const currentBanner = activeBanners[safeBannerIdx];
          const isPortraitSlide = currentBanner.position === 'editorial';

          return (
            <section
              key={section.id}
              onMouseEnter={() => setBannerPaused(true)}
              onMouseLeave={() => setBannerPaused(false)}
              className={`relative w-full ${
                isPortraitSlide
                  ? 'min-h-[340px] sm:min-h-[440px] lg:min-h-[500px] items-end'
                  : 'min-h-[240px] sm:min-h-[360px] lg:min-h-[430px] items-center'
              } bg-[#240608] overflow-hidden flex justify-center`}
            >
              {isPortraitSlide ? (
                <>
                  {/* Ambient edge-to-edge backdrop so wide screens stay seamless */}
                  <img
                    src={currentBanner.image}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="hidden md:block absolute inset-0 w-full h-full object-cover object-[50%_25%] blur-xl opacity-45 scale-105 pointer-events-none"
                  />
                  {/* Sharp foreground portrait anchored to keep her full face & headscarf visible */}
                  <img
                    src={currentBanner.image}
                    alt={currentBanner.title}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 mx-auto w-full md:w-auto h-full object-cover md:object-contain object-[50%_22%] transition-opacity duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#181412]/92 via-[#240608]/45 to-transparent" />

                  <div className="relative z-10 max-w-3xl mx-auto px-10 sm:px-14 text-center space-y-2 sm:space-y-3 pt-28 pb-9 sm:pt-36 sm:pb-11">
                    {currentBanner.eyebrow && (
                      <p className="text-[10px] sm:text-xs uppercase tracking-[0.2em] text-[#E9DFD3] font-medium">
                        {currentBanner.eyebrow}
                      </p>
                    )}
                    <h1 className="font-editorial text-xl sm:text-4xl lg:text-5xl font-semibold tracking-[0.05em] text-[#FAF7F2] uppercase text-balance leading-tight drop-shadow-sm">
                      {currentBanner.title}
                    </h1>
                    <p className="text-xs sm:text-base text-[#EFE7DC]/95 max-w-xl mx-auto leading-relaxed line-clamp-2 sm:line-clamp-none">
                      {currentBanner.subtitle || section.subtitle}
                    </p>
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => handleBannerAction(currentBanner.ctaTarget)}
                        className="inline-flex items-center gap-2 px-5 sm:px-7 py-2 sm:py-3 rounded-full bg-[#FAF7F2] hover:bg-[#FFFFFF] text-[#181412] text-[11px] sm:text-xs uppercase tracking-[0.12em] font-semibold transition-colors cursor-pointer shadow-md"
                      >
                        <span>{currentBanner.ctaLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <img
                    src={currentBanner.image}
                    alt={currentBanner.title}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#240608]/85 via-[#3F080B]/50 to-[#240608]/35" />

                  <div className="relative z-10 max-w-3xl mx-auto px-10 sm:px-14 text-center space-y-2.5 sm:space-y-4 py-6 sm:py-8">
                    {currentBanner.eyebrow && (
                      <p className="text-[10px] sm:text-xs uppercase tracking-[0.2em] text-[#E9DFD3] font-medium">
                        {currentBanner.eyebrow}
                      </p>
                    )}
                    <h1 className="font-editorial text-2xl sm:text-5xl lg:text-6xl font-semibold tracking-[0.06em] text-[#FAF7F2] uppercase text-balance">
                      {safeBannerIdx === 0 ? section.title || currentBanner.title : currentBanner.title}
                    </h1>
                    <p className="text-xs sm:text-base text-[#EFE7DC]/90 max-w-xl mx-auto leading-relaxed line-clamp-2 sm:line-clamp-none">
                      {currentBanner.subtitle || section.subtitle}
                    </p>
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => handleBannerAction(currentBanner.ctaTarget)}
                        className="inline-flex items-center gap-2 px-5 sm:px-7 py-2 sm:py-3 rounded-full bg-[#FAF7F2] hover:bg-[#FFFFFF] text-[#181412] text-[11px] sm:text-xs uppercase tracking-[0.12em] font-semibold transition-colors cursor-pointer"
                      >
                        <span>{currentBanner.ctaLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </>
              )}

              {activeBanners.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous banner"
                    onClick={() =>
                      setBannerIdx(
                        (prev) => (prev - 1 + activeBanners.length) % activeBanners.length
                      )
                    }
                    className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-20 w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center bg-[#181412]/55 hover:bg-[#181412]/85 text-[#FAF7F2] cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next banner"
                    onClick={() => setBannerIdx((prev) => (prev + 1) % activeBanners.length)}
                    className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-20 w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center bg-[#181412]/55 hover:bg-[#181412]/85 text-[#FAF7F2] cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>

                  <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2">
                    {activeBanners.map((b, idx) => (
                      <button
                        key={b.id}
                        type="button"
                        aria-label={`Show slide ${idx + 1}`}
                        onClick={() => setBannerIdx(idx)}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${
                          idx === safeBannerIdx
                            ? 'w-6 bg-[#FAF7F2]'
                            : 'w-2 bg-[#FAF7F2]/45 hover:bg-[#FAF7F2]/80'
                        }`}
                      />
                    ))}
                  </div>
                </>
              )}
            </section>
          );
        }

        if (section.type === 'featured_categories') {
          const visibleCats = publishedCategories.slice(0, Math.max(section.maxItems || 12, 9));
          if (visibleCats.length === 0) return null;

          return (
            <section
              key={section.id}
              className="border-y border-[#E3D9CA] bg-[#EFE7DC]/75 py-5 sm:py-7"
            >
              <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-[#181412]">
                      {section.title} ({visibleCats.length})
                    </h2>
                    <p className="text-xs text-[#6F655E] mt-0.5 line-clamp-1">{section.subtitle}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="relative inline-flex items-center">
                      <select
                        aria-label="Jump to category"
                        defaultValue=""
                        onChange={(e) => {
                          if (e.target.value) onNavigate('catalog', e.target.value);
                        }}
                        className="appearance-none bg-[#FFFFFF] border border-[#DED3C4] rounded-full pl-3.5 pr-8 py-2 text-xs font-semibold text-[#181412] focus:border-[#731014] focus:outline-hidden cursor-pointer"
                      >
                        <option value="">Jump to Category...</option>
                        {visibleCats.map((cat) => {
                          const count = publishedProducts.filter((p) => p.categoryId === cat.id).length;
                          return (
                            <option key={cat.id} value={cat.id}>
                              {cat.name} ({count})
                            </option>
                          );
                        })}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 pointer-events-none -ml-6 text-[#463F3A]" />
                    </div>

                    <button
                      type="button"
                      onClick={() => setCategoriesExpanded((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#181412] hover:bg-[#731014] text-[#FAF7F2] text-xs font-medium transition-colors cursor-pointer"
                    >
                      <span>{categoriesExpanded ? 'Compact Strip' : 'All Cards'}</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform ${
                          categoriesExpanded ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {!categoriesExpanded ? (
                  <div className="flex gap-2.5 sm:gap-4 overflow-x-auto no-scrollbar pb-1">
                    {visibleCats.map((cat) => {
                      const count = publishedProducts.filter((p) => p.categoryId === cat.id).length;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => onNavigate('catalog', cat.id)}
                          className="group w-[112px] sm:w-[138px] shrink-0 bg-[#FFFFFF] border border-[#E3D9CA] hover:border-[#731014] rounded-xl p-2 text-left transition-colors cursor-pointer"
                        >
                          <div className="aspect-square bg-[#FFFFFF] mb-2 overflow-hidden flex items-center justify-center">
                            <img
                              src={cat.image}
                              alt={cat.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-contain group-hover:scale-[1.04] transition-transform duration-300"
                            />
                          </div>
                          <div className="text-xs font-semibold text-[#181412] group-hover:text-[#731014] truncate">
                            {cat.name}
                          </div>
                          <div className="text-[10px] font-mono text-[#786D65]">{count} items</div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-5 pt-1">
                    {visibleCats.map((cat) => {
                      const count = publishedProducts.filter((p) => p.categoryId === cat.id).length;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => onNavigate('catalog', cat.id)}
                          className="group bg-[#FFFFFF] border border-[#E3D9CA] rounded-xl text-left overflow-hidden flex flex-col cursor-pointer"
                        >
                          <div className="aspect-square bg-[#FFFFFF] border-b border-[#EFE7DC] p-3 overflow-hidden">
                            <img
                              src={cat.image}
                              alt={cat.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-contain group-hover:scale-[1.03] transition-transform duration-300"
                            />
                          </div>
                          <div className="p-3.5 space-y-1 flex-1 flex flex-col justify-between">
                            <div>
                              <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.1em]">
                                <span className="text-[#731014] font-semibold truncate">
                                  {cat.collectionTag}
                                </span>
                                <span className="font-mono text-[#786D65] shrink-0">{count}</span>
                              </div>
                              <h3 className="font-editorial text-lg font-semibold text-[#181412] mt-0.5">
                                {cat.name}
                              </h3>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          );
        }

        if (section.type === 'catalog_grid') {
          const sliceLimit = Math.max(section.maxItems || 10, visibleLimit);
          const displayItems = filteredGridProducts.slice(0, sliceLimit);

          return (
            <section
              key={section.id}
              className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-12 space-y-7 sm:space-y-11"
            >
              {/* 1. Today's Deals Horizontal Carousel */}
              <ProductCarouselShelf
                title="Today's Deals"
                subtitle="Limited seasonal offers priced in Ethiopian Birr & USD"
                items={todaysDeals}
                onSeeAll={() => onNavigate('catalog')}
                seeAllLabel="See more"
                onOpenProduct={onOpenProduct}
              />

              {/* 2. Best Sellers Horizontal Carousel */}
              <ProductCarouselShelf
                title="Best Sellers"
                subtitle="Top Cosmetics, Virgin Human Hair, Fashion & Perfume"
                items={bestSellers}
                onSeeAll={() => onNavigate('catalog')}
                onOpenProduct={onOpenProduct}
              />

              {/* 3. New Arrivals Horizontal Carousel */}
              <ProductCarouselShelf
                title="New Arrivals"
                subtitle="Fresh imports from Dubai & China ready for dispatch"
                items={newArrivals}
                onSeeAll={() => onNavigate('catalog')}
                onOpenProduct={onOpenProduct}
              />

              {/* 4. Recommended Products Horizontal Carousel */}
              <ProductCarouselShelf
                title="Recommended For You"
                subtitle="Curated picks across all 9 NUHA categories"
                items={recommendedProducts}
                onSeeAll={() => onNavigate('catalog')}
                onOpenProduct={onOpenProduct}
              />

              {/* 5. Featured Products Grid (2-col mobile -> 3-col tablet -> 4/5-col desktop) */}
              <div className="space-y-4 pt-2 border-t border-[#DED3C4]">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div>
                    <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#181412]">
                      Featured Products
                    </h2>
                    <p className="text-xs sm:text-sm text-[#6F655E] mt-0.5">
                      {section.subtitle || 'Complete studio selection with ETB and USD dual pricing'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('catalog')}
                    className="text-xs font-semibold text-[#731014] hover:text-[#181412] self-start sm:self-auto cursor-pointer"
                  >
                    See all ({publishedProducts.length})
                  </button>
                </div>

                {/* Compact Filter Bar */}
                <div className="border-y border-[#DED3C4] py-3 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-[11px] font-medium text-[#181412]">
                    <div className="relative inline-flex items-center">
                      <select
                        aria-label="Filter by category"
                        value={filterCat}
                        onChange={(e) => setFilterCat(e.target.value)}
                        className="appearance-none bg-[#FFFFFF] border border-[#DED3C4] rounded-full pl-3 pr-7 py-1.5 font-medium text-[#181412] focus:outline-hidden cursor-pointer"
                      >
                        <option value="all">Category: All</option>
                        {publishedCategories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 pointer-events-none -ml-5 text-[#463F3A]" />
                    </div>

                    <div className="relative inline-flex items-center">
                      <select
                        aria-label="Filter by collection"
                        value={filterCollection}
                        onChange={(e) => setFilterCollection(e.target.value)}
                        className="appearance-none bg-[#FFFFFF] border border-[#DED3C4] rounded-full pl-3 pr-7 py-1.5 font-medium text-[#181412] focus:outline-hidden cursor-pointer"
                      >
                        <option value="all">Collection: All</option>
                        {uniqueCollections.map((col) => (
                          <option key={col} value={col}>
                            {col}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 pointer-events-none -ml-5 text-[#463F3A]" />
                    </div>

                    <div className="relative hidden sm:inline-flex items-center">
                      <select
                        aria-label="Filter by material"
                        value={filterMaterial}
                        onChange={(e) => setFilterMaterial(e.target.value)}
                        className="appearance-none bg-[#FFFFFF] border border-[#DED3C4] rounded-full pl-3 pr-7 py-1.5 font-medium text-[#181412] focus:outline-hidden cursor-pointer max-w-[190px]"
                      >
                        <option value="all">Material: All</option>
                        {uniqueMaterials.map((mat) => (
                          <option key={mat} value={mat}>
                            {mat}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 pointer-events-none -ml-5 text-[#463F3A]" />
                    </div>
                  </div>

                  <div className="relative inline-flex items-center text-[11px] font-medium">
                    <select
                      aria-label="Sort products"
                      value={sortOrder}
                      onChange={(e) =>
                        setSortOrder(e.target.value as 'suggested' | 'price-asc' | 'price-desc')
                      }
                      className="appearance-none bg-[#FFFFFF] border border-[#DED3C4] rounded-full pl-3 pr-7 py-1.5 font-medium text-[#181412] focus:outline-hidden cursor-pointer"
                    >
                      <option value="suggested">Sort: Suggested</option>
                      <option value="price-asc">Price: Low to High</option>
                      <option value="price-desc">Price: High to Low</option>
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 pointer-events-none -ml-5 text-[#463F3A]" />
                  </div>
                </div>

                {displayItems.length === 0 ? (
                  <div className="py-14 text-center space-y-3 bg-[#FAF7F2] border border-[#E3D9CA] rounded-xl">
                    <p className="text-sm text-[#463F3A]">No pieces match the selected filters.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setFilterCat('all');
                        setFilterCollection('all');
                        setFilterMaterial('all');
                      }}
                      className="text-xs uppercase tracking-[0.12em] underline text-[#731014] font-semibold cursor-pointer"
                    >
                      Reset Filters
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-4 lg:gap-5">
                    {displayItems.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        onOpenProduct={onOpenProduct}
                      />
                    ))}
                  </div>
                )}

                <div className="pt-2 text-center space-y-2">
                  <p className="text-[11px] uppercase tracking-[0.14em] text-[#786D65] font-mono tabular-nums">
                    Showing {displayItems.length} of {filteredGridProducts.length} items
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      if (displayItems.length < filteredGridProducts.length) {
                        setVisibleLimit((v) => v + 10);
                      } else {
                        onNavigate('catalog');
                      }
                    }}
                    className="px-6 py-2.5 rounded-full bg-[#181412] hover:bg-[#731014] text-[#FAF7F2] text-xs uppercase tracking-[0.1em] font-semibold transition-colors cursor-pointer"
                  >
                    {displayItems.length < filteredGridProducts.length
                      ? 'Load More Products'
                      : 'Explore Full Catalogue'}
                  </button>
                </div>
              </div>

              {/* 6. Recently Viewed Carousel */}
              <div className="pt-4 border-t border-[#DED3C4]">
                <ProductCarouselShelf
                  title="Recently Viewed"
                  subtitle={
                    recentlyViewedIds.length > 0
                      ? 'Pick up where you left off'
                      : 'Popular studio highlights to explore next'
                  }
                  items={recentlyViewedProducts}
                  onSeeAll={() => onNavigate('catalog')}
                  onOpenProduct={onOpenProduct}
                />
              </div>
            </section>
          );
        }

        if (section.type === 'editorial_story') {
          return (
            <section
              key={section.id}
              className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-8 sm:py-14"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center bg-[#FFFFFF] border border-[#E3D9CA] rounded-2xl overflow-hidden">
                <div className="lg:col-span-5 aspect-[3/4] max-h-[540px] lg:max-h-none w-full bg-[#181412] flex items-center justify-center overflow-hidden">
                  <img
                    src={editorialBanner?.image || state.banners[0]?.image}
                    alt={section.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain object-top"
                  />
                </div>
                <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center space-y-5">
                  <span className="text-xs uppercase tracking-[0.16em] text-[#731014] font-semibold">
                    {pageContent.aboutEyebrow}
                  </span>
                  <h2 className="font-editorial text-2xl sm:text-4xl font-semibold text-[#181412] leading-tight">
                    {section.title}
                  </h2>
                  <p className="text-sm sm:text-base text-[#463F3A] leading-relaxed">
                    {pageContent.aboutIntro}
                  </p>
                  <p className="text-sm text-[#6F655E] leading-relaxed">
                    {pageContent.aboutStoryBody}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#EFE7DC]">
                    {pageContent.aboutPillars.map((pillar) => (
                      <div key={pillar.id} className="space-y-1">
                        <div className="text-xs uppercase tracking-[0.1em] font-semibold text-[#731014]">
                          {pillar.title}
                        </div>
                        <p className="text-xs text-[#6F655E] leading-relaxed">{pillar.detail}</p>
                      </div>
                    ))}
                  </div>

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => onNavigate('about')}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#181412] hover:bg-[#731014] text-[#FAF7F2] text-xs uppercase tracking-[0.12em] font-medium transition-colors cursor-pointer"
                    >
                      <span>Inside NUHA STORE</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </section>
          );
        }

        if (section.type === 'promo_banner') {
          return (
            <section key={section.id} className="bg-[#731014] text-[#FAF7F2] py-8 sm:py-10 px-4 sm:px-8">
              <div className="max-w-[1200px] mx-auto flex flex-col md:flex-row items-center justify-between gap-5 text-center md:text-left">
                <div className="space-y-1">
                  <span className="text-[11px] uppercase tracking-[0.18em] text-[#E6D5C3]">
                    {promoBanner?.eyebrow || 'NUHA HOUSE PRIVILEGE'}
                  </span>
                  <h3 className="font-editorial text-2xl sm:text-3xl font-semibold">
                    {section.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#EFE7DC]/85">{section.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleBannerAction(promoBanner?.ctaTarget || 'catalog')}
                  className="px-6 py-3 rounded-full bg-[#FAF7F2] hover:bg-white text-[#181412] text-xs uppercase tracking-[0.12em] font-semibold shrink-0 transition-colors cursor-pointer"
                >
                  {promoBanner?.ctaLabel || 'Shop Collection'}
                </button>
              </div>
            </section>
          );
        }

        if (section.type === 'reviews_showcase') {
          const shown = approvedReviews.slice(0, section.maxItems || 3);
          if (shown.length === 0) return null;

          return (
            <section
              key={section.id}
              className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-6"
            >
              <div className="text-center max-w-xl mx-auto space-y-1.5">
                <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#181412]">
                  {section.title}
                </h2>
                <p className="text-xs sm:text-sm text-[#6F655E]">{section.subtitle}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
                {shown.map((rev) => (
                  <div
                    key={rev.id}
                    className="bg-[#FFFFFF] border border-[#E3D9CA] rounded-xl p-5 sm:p-7 space-y-3.5 flex flex-col justify-between"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-1 text-[#731014]">
                        {Array.from({ length: rev.rating }).map((_, idx) => (
                          <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                        ))}
                      </div>
                      <h4 className="font-semibold text-sm sm:text-base text-[#181412]">{rev.title}</h4>
                      <p className="text-xs sm:text-sm text-[#463F3A] leading-relaxed">“{rev.comment}”</p>
                    </div>
                    <div className="pt-3 border-t border-[#EFE7DC] text-xs text-[#786D65] flex items-center justify-between gap-2">
                      <span className="font-medium text-[#181412] truncate">{rev.customerName}</span>
                      <span className="truncate">{rev.productName}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        }

        return null;
      })}
    </div>
  );
};
