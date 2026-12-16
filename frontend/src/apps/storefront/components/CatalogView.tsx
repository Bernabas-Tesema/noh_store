import React, { useMemo, useState } from 'react';
import { ChevronDown, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { useNuhaStore } from '../../../shared/store';
import { formatMoney } from '../../../shared/crypto';
import { ProductCard } from './ProductCard';

interface CatalogViewProps {
  initialCategoryId?: string;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenProduct: (productId: string) => void;
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  initialCategoryId,
  searchQuery,
  onSearchChange,
  onOpenProduct,
}) => {
  const { state } = useNuhaStore();
  const [selectedCat, setSelectedCat] = useState<string>(initialCategoryId || 'all');
  const [selectedMaterial, setSelectedMaterial] = useState<string>('all');
  const [selectedSize, setSelectedSize] = useState<string>('all');
  const [maxPrice, setMaxPrice] = useState<number>(2000);
  const [dealsOnly, setDealsOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<
    'featured' | 'discount' | 'price-asc' | 'price-desc' | 'newest'
  >('featured');
  const [mobileFilterOpen, setMobileFilterOpen] = useState<boolean>(false);

  const publishedCategories = useMemo(
    () => state.categories.filter((c) => c.published).sort((a, b) => a.order - b.order),
    [state.categories]
  );

  const publishedProducts = useMemo(
    () =>
      state.products.filter(
        (p) => p.published && p.variations.some((v) => v.stock > 0)
      ),
    [state.products]
  );

  const categoryScopedProducts = useMemo(
    () =>
      selectedCat === 'all'
        ? publishedProducts
        : publishedProducts.filter((p) => p.categoryId === selectedCat),
    [publishedProducts, selectedCat]
  );

  const materials = useMemo(
    () => Array.from(new Set(categoryScopedProducts.map((p) => p.material))),
    [categoryScopedProducts]
  );

  const sizes = useMemo(
    () => Array.from(new Set(categoryScopedProducts.flatMap((p) => p.variations.map((v) => v.size)))),
    [categoryScopedProducts]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = publishedProducts.filter((p) => {
      if (selectedCat !== 'all' && p.categoryId !== selectedCat) return false;
      if (selectedMaterial !== 'all' && p.material !== selectedMaterial) return false;
      if (selectedSize !== 'all' && !p.variations.some((v) => v.size === selectedSize)) return false;
      if (p.price > maxPrice) return false;
      if (dealsOnly && !(p.compareAtPrice && p.compareAtPrice > p.price)) return false;
      if (q) {
        const hay = `${p.name} ${p.collection} ${p.material} ${p.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') return [...list].sort((a, b) => a.price - b.price);
    if (sortBy === 'price-desc') return [...list].sort((a, b) => b.price - a.price);
    if (sortBy === 'discount') {
      return [...list].sort((a, b) => {
        const dA = a.compareAtPrice ? (a.compareAtPrice - a.price) / a.compareAtPrice : 0;
        const dB = b.compareAtPrice ? (b.compareAtPrice - b.price) / b.compareAtPrice : 0;
        return dB - dA;
      });
    }
    if (sortBy === 'newest') {
      return [...list].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }
    return [...list].sort((a, b) => a.order - b.order);
  }, [
    publishedProducts,
    selectedCat,
    selectedMaterial,
    selectedSize,
    maxPrice,
    dealsOnly,
    searchQuery,
    sortBy,
  ]);

  const activeFiltersCount =
    (selectedCat !== 'all' ? 1 : 0) +
    (selectedMaterial !== 'all' ? 1 : 0) +
    (selectedSize !== 'all' ? 1 : 0) +
    (maxPrice !== 2000 ? 1 : 0) +
    (dealsOnly ? 1 : 0);

  const resetAll = () => {
    setSelectedCat('all');
    setSelectedMaterial('all');
    setSelectedSize('all');
    setMaxPrice(2000);
    setDealsOnly(false);
    onSearchChange('');
  };

  const activeCategoryName =
    selectedCat === 'all'
      ? 'Full Catalogue'
      : publishedCategories.find((c) => c.id === selectedCat)?.name || 'Full Catalogue';

  const priceBrackets = [
    { value: 2000, label: 'Any Price' },
    { value: 100, label: `Up to ${formatMoney(100, state.storeSettings)}` },
    { value: 180, label: `Up to ${formatMoney(180, state.storeSettings)}` },
    { value: 300, label: `Up to ${formatMoney(300, state.storeSettings)}` },
    { value: 500, label: `Up to ${formatMoney(500, state.storeSettings)}` },
  ];

  const renderCategoryFilter = () => (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-[#EFE7DC] pb-3">
        <span className="text-xs uppercase tracking-[0.12em] font-semibold text-[#181412]">
          Refine Selection
        </span>
        {(activeFiltersCount > 0 || searchQuery) && (
          <button
            type="button"
            onClick={resetAll}
            className="inline-flex items-center gap-1 text-xs text-[#731014] hover:underline cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Clear All
          </button>
        )}
      </div>

      {/* Deals Filter */}
      <label className="flex items-center gap-2.5 text-sm text-[#181412] cursor-pointer">
        <input
          type="checkbox"
          checked={dealsOnly}
          onChange={(e) => setDealsOnly(e.target.checked)}
          className="accent-[#731014] w-4 h-4"
        />
        <span className="font-medium">Today&apos;s Deals Only</span>
      </label>

      {/* Categories List */}
      <div className="space-y-2">
        <div className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[#786D65]">
          Category
        </div>
        <div className="space-y-1 max-h-72 overflow-y-auto pr-1">
          <button
            type="button"
            onClick={() => {
              setSelectedCat('all');
              setSelectedMaterial('all');
              setSelectedSize('all');
            }}
            className={`w-full px-2.5 py-1.5 text-left text-xs flex items-center justify-between cursor-pointer ${
              selectedCat === 'all'
                ? 'bg-[#181412] text-[#FAF7F2] font-semibold'
                : 'text-[#463F3A] hover:bg-[#F5EFE6]'
            }`}
          >
            <span>All Categories</span>
            <span className="font-mono text-[11px] opacity-80">{publishedProducts.length}</span>
          </button>
          {publishedCategories.map((cat) => {
            const count = publishedProducts.filter((p) => p.categoryId === cat.id).length;
            const active = selectedCat === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCat(cat.id);
                  setSelectedMaterial('all');
                  setSelectedSize('all');
                }}
                className={`w-full px-2.5 py-1.5 text-left text-xs flex items-center justify-between cursor-pointer ${
                  active
                    ? 'bg-[#731014] text-[#FAF7F2] font-semibold'
                    : 'text-[#463F3A] hover:bg-[#F5EFE6]'
                }`}
              >
                <span className="truncate">{cat.name}</span>
                <span className="font-mono text-[11px] opacity-80 shrink-0">{count}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  const renderFilterControls = () => (
    <div className="space-y-6">
      {renderCategoryFilter()}

      {/* Price Ceiling */}
      <div className="space-y-2 border-t border-[#EFE7DC] pt-4">
        <div className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[#786D65]">
          Price Budget
        </div>
        <div className="space-y-1.5">
          {priceBrackets.map((b) => (
            <label
              key={b.value}
              className="flex items-center gap-2 text-xs text-[#463F3A] cursor-pointer hover:text-[#181412]"
            >
              <input
                type="radio"
                name="maxPriceFilter"
                checked={maxPrice === b.value}
                onChange={() => setMaxPrice(b.value)}
                className="accent-[#731014]"
              />
              <span>{b.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Material Filter */}
      <div className="space-y-2 border-t border-[#EFE7DC] pt-4">
        <label className="block text-[11px] uppercase tracking-[0.12em] font-semibold text-[#786D65]">
          Material / Composition
        </label>
        <div className="relative">
          <select
            aria-label="Material filter"
            value={selectedMaterial}
            onChange={(e) => setSelectedMaterial(e.target.value)}
            className="w-full appearance-none bg-[#FAF7F2] border border-[#DED3C4] pl-3 pr-7 py-2 text-xs text-[#181412] focus:border-[#731014] focus:outline-hidden cursor-pointer"
          >
            <option value="all">All Materials</option>
            {materials.map((mat) => (
              <option key={mat} value={mat}>
                {mat}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#463F3A]" />
        </div>
      </div>

      {/* Size Filter */}
      <div className="space-y-2 border-t border-[#EFE7DC] pt-4">
        <label className="block text-[11px] uppercase tracking-[0.12em] font-semibold text-[#786D65]">
          Size / Volume
        </label>
        <div className="relative">
          <select
            aria-label="Size filter"
            value={selectedSize}
            onChange={(e) => setSelectedSize(e.target.value)}
            className="w-full appearance-none bg-[#FAF7F2] border border-[#DED3C4] pl-3 pr-7 py-2 text-xs text-[#181412] focus:border-[#731014] focus:outline-hidden cursor-pointer"
          >
            <option value="all">All Sizes</option>
            {sizes.map((sz) => (
              <option key={sz} value={sz}>
                {sz}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#463F3A]" />
        </div>
      </div>
    </div>
  );

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-5 sm:space-y-7">
      {/* Header & Result Count */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 border-b border-[#DED3C4] pb-4">
        <div>
          <span className="text-[11px] uppercase tracking-[0.14em] text-[#731014] font-semibold block">
            NUHA STORE · {filtered.length} {filtered.length === 1 ? 'Result' : 'Results'}
          </span>
          <h1 className="font-editorial text-2xl sm:text-4xl font-semibold text-[#181412] mt-0.5">
            {activeCategoryName}
          </h1>
          {searchQuery && (
            <div className="mt-1.5 inline-flex items-center gap-2 text-xs text-[#463F3A]">
              <span>
                Search: <strong className="text-[#181412]">“{searchQuery}”</strong>
              </span>
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="text-[#731014] underline cursor-pointer"
              >
                Clear
              </button>
            </div>
          )}
        </div>

        {/* Desktop Sort + Refine Search */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative hidden md:block">
            <Search className="w-4 h-4 text-[#6F655E] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Filter results..."
              className="pl-9 pr-3 py-2 bg-[#FFFFFF] border border-[#DED3C4] text-xs text-[#181412] focus:border-[#731014] focus:outline-hidden w-56"
            />
          </div>

          {/* Sort Select (Desktop & Tablet) */}
          <div className="hidden lg:inline-flex relative items-center text-xs">
            <select
              aria-label="Sort products"
              value={sortBy}
              onChange={(e) =>
                setSortBy(
                  e.target.value as 'featured' | 'discount' | 'price-asc' | 'price-desc' | 'newest'
                )
              }
              className="appearance-none bg-[#FFFFFF] border border-[#DED3C4] pl-3 pr-8 py-2 text-xs font-medium text-[#181412] focus:border-[#731014] focus:outline-hidden cursor-pointer"
            >
              <option value="featured">Sort: Featured</option>
              <option value="discount">Sort: Biggest Savings</option>
              <option value="newest">Sort: Newest Arrivals</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 pointer-events-none -ml-6 text-[#463F3A]" />
          </div>
        </div>
      </div>

      {/* Mobile Filter & Sort Sticky-Style Action Bar */}
      <div className="lg:hidden flex items-center justify-between gap-2.5 bg-[#FFFFFF] border border-[#DED3C4] p-2">
        <button
          type="button"
          onClick={() => setMobileFilterOpen(true)}
          className="flex-1 min-h-[40px] px-3 py-2 bg-[#FAF7F2] border border-[#DED3C4] text-xs font-semibold text-[#181412] flex items-center justify-center gap-2 cursor-pointer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#731014]" />
          <span>Filters {activeFiltersCount > 0 ? `(${activeFiltersCount})` : ''}</span>
        </button>

        <div className="relative flex-1">
          <select
            aria-label="Sort products"
            value={sortBy}
            onChange={(e) =>
              setSortBy(
                e.target.value as 'featured' | 'discount' | 'price-asc' | 'price-desc' | 'newest'
              )
            }
            className="w-full min-h-[40px] appearance-none bg-[#FAF7F2] border border-[#DED3C4] pl-3 pr-7 py-2 text-xs font-semibold text-[#181412] focus:outline-hidden cursor-pointer"
          >
            <option value="featured">Sort: Featured</option>
            <option value="discount">Sort: Deals First</option>
            <option value="newest">Sort: Newest</option>
            <option value="price-asc">Price: Low–High</option>
            <option value="price-desc">Price: High–Low</option>
          </select>
          <ChevronDown className="w-3.5 h-3.5 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#463F3A]" />
        </div>
      </div>

      {/* Main Layout: Desktop Left Category Sidebar + Top Attribute Bar & Product Grid */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* Desktop Sidebar (Categories) */}
        <aside className="hidden lg:block w-64 shrink-0 bg-[#FFFFFF] border border-[#E3D9CA] p-5 sticky top-32">
          {renderCategoryFilter()}
        </aside>

        {/* Product Grid Area */}
        <div className="flex-1 min-w-0 w-full space-y-4">
          {/* Desktop Horizontal Attribute Filter Bar (Price Budget, Material, Size) */}
          <div className="hidden lg:flex flex-wrap items-center gap-3 bg-[#FFFFFF] border border-[#E3D9CA] px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[#786D65] whitespace-nowrap">
                Price Budget
              </span>
              <div className="relative">
                <select
                  aria-label="Price Budget filter"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(Number(e.target.value))}
                  className="appearance-none bg-[#FAF7F2] border border-[#DED3C4] pl-3 pr-8 py-1.5 text-xs text-[#181412] focus:border-[#731014] focus:outline-hidden cursor-pointer"
                >
                  {priceBrackets.map((b) => (
                    <option key={b.value} value={b.value}>
                      {b.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#463F3A]" />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[#786D65] whitespace-nowrap">
                Material
              </span>
              <div className="relative">
                <select
                  aria-label="Material filter"
                  value={selectedMaterial}
                  onChange={(e) => setSelectedMaterial(e.target.value)}
                  className="appearance-none bg-[#FAF7F2] border border-[#DED3C4] pl-3 pr-8 py-1.5 text-xs text-[#181412] focus:border-[#731014] focus:outline-hidden cursor-pointer"
                >
                  <option value="all">All Materials</option>
                  {materials.map((mat) => (
                    <option key={mat} value={mat}>
                      {mat}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#463F3A]" />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[#786D65] whitespace-nowrap">
                Size / Volume
              </span>
              <div className="relative">
                <select
                  aria-label="Size filter"
                  value={selectedSize}
                  onChange={(e) => setSelectedSize(e.target.value)}
                  className="appearance-none bg-[#FAF7F2] border border-[#DED3C4] pl-3 pr-8 py-1.5 text-xs text-[#181412] focus:border-[#731014] focus:outline-hidden cursor-pointer"
                >
                  <option value="all">All Sizes</option>
                  {sizes.map((sz) => (
                    <option key={sz} value={sz}>
                      {sz}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#463F3A]" />
              </div>
            </div>

            {(maxPrice > 0 || selectedMaterial !== 'all' || selectedSize !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setMaxPrice(0);
                  setSelectedMaterial('all');
                  setSelectedSize('all');
                }}
                className="ml-auto text-xs font-semibold text-[#731014] hover:underline cursor-pointer"
              >
                Clear Filters
              </button>
            )}
          </div>
          {filtered.length === 0 ? (
            <div className="bg-[#FFFFFF] border border-[#E3D9CA] p-10 text-center space-y-3">
              <p className="text-base font-medium text-[#181412]">
                No items matched your current search or filter selection.
              </p>
              <button
                type="button"
                onClick={resetAll}
                className="px-5 py-2.5 bg-[#181412] hover:bg-[#731014] text-[#FAF7F2] text-xs uppercase tracking-[0.12em] font-medium cursor-pointer"
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-2.5 sm:gap-4">
              {filtered.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onOpenProduct={onOpenProduct}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFilterOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#181412]/60 backdrop-blur-xs flex items-end sm:items-center justify-center lg:hidden"
          onClick={() => setMobileFilterOpen(false)}
        >
          <div
            className="bg-[#FFFFFF] border-t sm:border border-[#DED3C4] w-full max-w-lg max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#E3D9CA] bg-[#F5EFE6] flex items-center justify-between">
              <span className="font-editorial text-xl font-semibold text-[#181412]">
                Filter Products
              </span>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="p-1.5 text-[#463F3A] hover:text-[#181412] cursor-pointer"
                aria-label="Close filter drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1">{renderFilterControls()}</div>

            <div className="p-4 border-t border-[#E3D9CA] bg-[#FAF7F2] flex items-center gap-3">
              <button
                type="button"
                onClick={resetAll}
                className="px-4 py-3 border border-[#DED3C4] text-xs uppercase tracking-wider font-semibold text-[#463F3A] cursor-pointer"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="flex-1 py-3 bg-[#181412] hover:bg-[#731014] text-[#FAF7F2] text-xs uppercase tracking-[0.12em] font-semibold cursor-pointer"
              >
                Show {filtered.length} Results
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
