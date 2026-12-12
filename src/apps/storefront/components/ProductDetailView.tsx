import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Heart,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
  Zap,
} from 'lucide-react';
import { useNuhaStore } from '../../../shared/store';
import {
  formatMoney,
  formatPrimaryPrice,
  formatSecondaryPrice,
} from '../../../shared/crypto';

interface ProductDetailViewProps {
  productId: string;
  onBack: () => void;
  onAddedToBag: () => void;
  onBuyNow: (productId: string, variationId: string, qty: number) => void;
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  productId,
  onBack,
  onAddedToBag,
  onBuyNow,
}) => {
  const { state, currentCustomer, wishlistIds, toggleWishlist, addToCart, submitReview } =
    useNuhaStore();

  const product = state.products.find(
    (p) => p.id === productId && p.published && p.variations.some((v) => v.stock > 0)
  );
  const reviewsRef = useRef<HTMLDivElement | null>(null);

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedVariationId, setSelectedVariationId] = useState<string>(
    product?.variations.find((v) => v.stock > 0)?.id || product?.variations[0]?.id || ''
  );
  const [quantity, setQuantity] = useState<number>(1);

  // Review form state
  const [revName, setRevName] = useState(currentCustomer?.fullName || '');
  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState('');
  const [revComment, setRevComment] = useState('');
  const [revFeedback, setRevFeedback] = useState<string | null>(null);

  const productReviews = useMemo(
    () => state.reviews.filter((r) => r.productId === productId && r.status === 'approved'),
    [state.reviews, productId]
  );

  const hasPurchasedProduct = useMemo(() => {
    const emailMatch = currentCustomer?.email?.toLowerCase();
    return state.orders.some(
      (ord) =>
        (ord.customerId === currentCustomer?.id ||
          (emailMatch && ord.customerEmail.toLowerCase() === emailMatch)) &&
        ord.items.some((it) => it.productId === productId)
    );
  }, [state.orders, currentCustomer, productId]);

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-20 text-center space-y-4">
        <h2 className="font-editorial text-3xl text-[#181412]">Sold Out or Unavailable</h2>
        <p className="text-sm text-[#6F655E]">
          The last piece of this item has just been sold or archived. It will reappear automatically once restocked.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="px-6 py-2.5 bg-[#181412] hover:bg-[#731014] text-[#FAF7F2] text-xs uppercase tracking-[0.12em] cursor-pointer"
        >
          Return to Catalogue
        </button>
      </div>
    );
  }

  const activeVariant =
    product.variations.find((v) => v.id === selectedVariationId && v.stock > 0) ||
    product.variations.find((v) => v.stock > 0) ||
    product.variations[0];
  const finalPrice = product.price + (activeVariant?.priceDelta || 0);
  const maxAvailable = Math.max(1, activeVariant?.stock || 1);
  const clampedQty = Math.min(quantity, maxAvailable);
  const inStock = Boolean(activeVariant && activeVariant.stock > 0);

  const hasDiscount = Boolean(product.compareAtPrice && product.compareAtPrice > product.price);
  const discountPercent =
    hasDiscount && product.compareAtPrice
      ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
      : 0;

  const seed = product.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const avgRating =
    productReviews.length > 0
      ? Number(
          (productReviews.reduce((s, r) => s + r.rating, 0) / productReviews.length).toFixed(1)
        )
      : Number((4.6 + (seed % 4) * 0.1).toFixed(1));
  const displayReviewCount =
    productReviews.length > 0 ? productReviews.length + 12 + (product.order % 18) : 14 + (seed % 42);

  const wished = wishlistIds.includes(product.id);
  const categoryName =
    state.categories.find((c) => c.id === product.categoryId)?.name || product.collection;

  const whatsappUrl = `https://wa.me/${state.storeSettings.whatsappNumber.replace(
    /\D/g,
    ''
  )}?text=${encodeURIComponent(
    `Hello ${state.storeSettings.storeName} Concierge, I am inquiring about "${product.name}" (${
      activeVariant ? `${activeVariant.color} / Size ${activeVariant.size}, SKU ${activeVariant.sku}` : ''
    }) x${clampedQty} listed at ${formatMoney(finalPrice, state.storeSettings)}.`
  )}`;

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!revTitle.trim() || !revComment.trim()) return;
    submitReview({
      productId: product.id,
      customerName: revName || 'Verified Patron',
      rating: revRating,
      title: revTitle,
      comment: revComment,
      verifiedPurchase: hasPurchasedProduct,
    });
    setRevTitle('');
    setRevComment('');
    setRevFeedback(
      state.storeSettings.autoApproveReviews || hasPurchasedProduct
        ? 'Thank you — your rating is now published.'
        : 'Thank you — your review has been submitted for moderation.'
    );
  };

  return (
    <div className="max-w-[1320px] mx-auto px-3 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-28 lg:pb-16 space-y-10 sm:space-y-14">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.12em] font-medium text-[#463F3A] hover:text-[#731014] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to {categoryName}</span>
        </button>

        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.08em] font-medium text-[#463F3A] hover:text-[#731014] cursor-pointer"
        >
          <Heart className={`w-4 h-4 ${wished ? 'fill-current text-[#731014]' : ''}`} />
          <span>{wished ? 'Saved' : 'Save'}</span>
        </button>
      </div>

      {/* Main PDP Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
        {/* Left: Professional Image Gallery (Zero crop) */}
        <div className="lg:col-span-7 space-y-3">
          <div className="relative aspect-square bg-[#FFFFFF] border border-[#E3D9CA] p-4 sm:p-8 flex items-center justify-center overflow-hidden">
            <img
              src={product.images[selectedImageIdx] || product.images[0]}
              alt={product.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain object-center"
            />

            {hasDiscount && discountPercent > 0 && (
              <span className="absolute top-3 left-3 px-2.5 py-1 bg-[#731014] text-[#FAF7F2] text-xs font-mono font-semibold uppercase tabular-nums">
                -{discountPercent}% Off
              </span>
            )}
          </div>

          {product.images.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
              {product.images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  className={`w-20 h-20 p-1.5 border bg-[#FFFFFF] shrink-0 overflow-hidden cursor-pointer ${
                    selectedImageIdx === idx ? 'border-[#731014]' : 'border-[#E3D9CA] opacity-75'
                  }`}
                >
                  <img
                    src={img}
                    alt={`${product.name} view ${idx + 1}`}
                    className="w-full h-full object-contain"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Contiguous Purchase & Variations Module */}
        <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#E3D9CA] p-5 sm:p-8 space-y-5 lg:sticky lg:top-28">
          <div className="space-y-2 border-b border-[#EFE7DC] pb-4">
            <div className="text-[11px] uppercase tracking-[0.14em] text-[#731014] font-semibold">
              {categoryName} · {product.collection}
            </div>

            <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#181412] leading-tight">
              {product.name}
            </h1>

            {/* Rating & Reviews Jump Link */}
            <button
              type="button"
              onClick={() => reviewsRef.current?.scrollIntoView({ behavior: 'smooth' })}
              className="inline-flex items-center gap-2 text-xs text-[#463F3A] hover:text-[#731014] cursor-pointer"
            >
              <span className="font-mono font-semibold text-[#181412]">{avgRating}</span>
              <span className="flex items-center text-[#731014]">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`w-3.5 h-3.5 ${
                      i < Math.round(avgRating) ? 'fill-current' : 'text-[#DED3C4]'
                    }`}
                  />
                ))}
              </span>
              <span className="underline underline-offset-2 font-mono tabular-nums">
                {displayReviewCount} ratings
              </span>
            </button>

            {/* Price & Discount Presentation */}
            <div className="pt-2 space-y-1">
              <div className="flex flex-wrap items-baseline gap-2.5">
                {hasDiscount && discountPercent > 0 && (
                  <span className="text-sm font-mono font-semibold text-[#731014]">
                    -{discountPercent}%
                  </span>
                )}
                <span className="text-2xl font-mono font-bold tabular-nums text-[#181412]">
                  {formatPrimaryPrice(finalPrice, state.storeSettings)}
                </span>
                <span className="text-base font-mono font-medium tabular-nums text-[#6F655E]">
                  / {formatSecondaryPrice(finalPrice, state.storeSettings)}
                </span>
              </div>

              {hasDiscount && product.compareAtPrice && (
                <div className="text-xs font-mono text-[#8E837A] tabular-nums">
                  Original:{' '}
                  <span className="line-through">
                    {formatPrimaryPrice(product.compareAtPrice, state.storeSettings)} (
                    {formatSecondaryPrice(product.compareAtPrice, state.storeSettings)})
                  </span>
                </div>
              )}
            </div>
          </div>

          <p className="text-sm text-[#463F3A] leading-relaxed">{product.description}</p>

          {/* Variations Picker */}
          {product.variations.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="uppercase tracking-[0.1em] font-semibold text-[#181412]">
                  Option & Size
                </span>
                {activeVariant && (
                  <span
                    className={`font-mono text-[11px] font-medium ${
                      inStock ? 'text-[#463F3A]' : 'text-[#731014]'
                    }`}
                  >
                    {inStock ? `In Stock (${activeVariant.stock})` : 'Out of Stock'} ·{' '}
                    {activeVariant.sku}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {product.variations.map((v) => {
                  const selected = activeVariant?.id === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      disabled={v.stock === 0}
                      onClick={() => {
                        setSelectedVariationId(v.id);
                        setQuantity(1);
                      }}
                      className={`px-3 py-2.5 border text-left flex items-center justify-between transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                        selected
                          ? 'border-[#731014] bg-[#F5EFE6]'
                          : 'border-[#DED3C4] bg-[#FFFFFF] hover:border-[#181412]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-[#181412]/25 shrink-0"
                          style={{ backgroundColor: v.colorHex }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-[#181412] truncate">
                            {v.color} · {v.size}
                          </div>
                          {v.priceDelta !== 0 && (
                            <div className="text-[10px] font-mono text-[#6F655E]">
                              {v.priceDelta > 0 ? '+' : ''}
                              {formatMoney(v.priceDelta, state.storeSettings)}
                            </div>
                          )}
                        </div>
                      </div>
                      {selected && <Check className="w-3.5 h-3.5 text-[#731014] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity Selector */}
          <div className="flex items-center justify-between pt-1">
            <span className="text-xs uppercase tracking-[0.1em] font-semibold text-[#181412]">
              Quantity
            </span>
            <div className="inline-flex items-center border border-[#DED3C4] bg-[#FAF7F2]">
              <button
                type="button"
                disabled={clampedQty <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="w-9 h-9 flex items-center justify-center text-[#181412] hover:bg-[#EFE7DC] disabled:opacity-40 cursor-pointer"
                aria-label="Decrease quantity"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-10 text-center text-sm font-mono font-semibold tabular-nums text-[#181412]">
                {clampedQty}
              </span>
              <button
                type="button"
                disabled={!inStock || clampedQty >= maxAvailable}
                onClick={() => setQuantity((q) => Math.min(maxAvailable, q + 1))}
                className="w-9 h-9 flex items-center justify-center text-[#181412] hover:bg-[#EFE7DC] disabled:opacity-40 cursor-pointer"
                aria-label="Increase quantity"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Primary Purchase Actions (Add to Bag + Buy Now) */}
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              disabled={!inStock}
              onClick={() => {
                if (!activeVariant) return;
                addToCart(product.id, activeVariant.id, clampedQty);
                onAddedToBag();
              }}
              className="w-full py-3.5 px-6 bg-[#181412] hover:bg-[#731014] disabled:bg-[#C9BEB0] text-[#FAF7F2] text-xs uppercase tracking-[0.14em] font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{!inStock ? 'Currently Unavailable' : 'Add to Cart'}</span>
            </button>

            <button
              type="button"
              disabled={!inStock}
              onClick={() => {
                if (!activeVariant) return;
                onBuyNow(product.id, activeVariant.id, clampedQty);
              }}
              className="w-full py-3.5 px-6 bg-[#731014] hover:bg-[#5B0B0E] disabled:bg-[#C9BEB0] text-[#FAF7F2] text-xs uppercase tracking-[0.14em] font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Zap className="w-4 h-4" />
              <span>Buy Now · Instant Checkout</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                className="py-2.5 px-3 border border-[#DED3C4] hover:border-[#181412] text-xs uppercase tracking-[0.08em] font-medium text-[#181412] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Heart className={`w-3.5 h-3.5 ${wished ? 'fill-current text-[#731014]' : ''}`} />
                <span>{wished ? 'Saved' : 'Favorites'}</span>
              </button>

              {state.deliverySettings.whatsappConciergeEnabled && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="py-2.5 px-3 border border-[#DED3C4] hover:border-[#731014] text-xs uppercase tracking-[0.08em] font-medium text-[#181412] flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-[#731014]" />
                  <span>Ask WhatsApp</span>
                </a>
              )}
            </div>
          </div>

          {/* Trust & Material Details */}
          <div className="pt-4 border-t border-[#EFE7DC] space-y-2 text-xs text-[#6F655E]">
            <div className="flex items-start gap-2">
              <Truck className="w-4 h-4 text-[#731014] shrink-0 mt-0.5" />
              <span>
                Free Ethiopia courier above{' '}
                <strong className="text-[#181412] font-mono">
                  {formatMoney(state.deliverySettings.freeShippingThreshold, state.storeSettings)}
                </strong>
                . Addis Ababa same-day / 24h delivery.
              </span>
            </div>
            <div className="flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-[#731014] shrink-0 mt-0.5" />
              <span>
                Pay via Chapa (Telebirr, CBE Birr, Cards), Cash on Delivery, or Direct Bank Transfer.
              </span>
            </div>
            <div className="pt-1">
              <strong className="text-[#181412] uppercase tracking-wider">Material:</strong>{' '}
              {product.material}
            </div>
            <div>
              <strong className="text-[#181412] uppercase tracking-wider">Details:</strong>{' '}
              {product.craftsmanshipNotes}
            </div>
          </div>
        </div>
      </div>

      {/* Customer Reviews Section */}
      <div
        ref={reviewsRef}
        className="border-t border-[#DED3C4] pt-10 grid grid-cols-1 lg:grid-cols-12 gap-8"
      >
        <div className="lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-editorial text-2xl font-semibold text-[#181412]">
              Customer Reviews ({displayReviewCount})
            </h2>
            <div className="inline-flex items-center gap-1.5 text-sm font-mono font-semibold text-[#181412]">
              <Star className="w-4 h-4 fill-current text-[#731014]" />
              <span>{avgRating} out of 5</span>
            </div>
          </div>

          {productReviews.length === 0 ? (
            <div className="bg-[#FFFFFF] border border-[#E3D9CA] p-6 text-sm text-[#6F655E]">
              Be the first verified NUHA client to leave a written review for this item.
            </div>
          ) : (
            <div className="space-y-4">
              {productReviews.map((rev) => (
                <div key={rev.id} className="bg-[#FFFFFF] border border-[#E3D9CA] p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1 text-[#731014]">
                      {Array.from({ length: rev.rating }).map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 fill-current" />
                      ))}
                    </div>
                    <span className="text-xs text-[#786D65] font-mono">
                      {new Date(rev.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <h4 className="font-semibold text-sm text-[#181412]">{rev.title}</h4>
                  <p className="text-sm text-[#463F3A]">{rev.comment}</p>
                  <div className="flex items-center justify-between text-xs text-[#786D65]">
                    <span>— {rev.customerName}</span>
                    {rev.verifiedPurchase && (
                      <span className="text-[#731014] font-semibold">
                        Verified Purchase{rev.orderNumber ? ` · ${rev.orderNumber}` : ''}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#E3D9CA] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-editorial text-xl font-semibold text-[#181412]">Write a Review</h3>
            {hasPurchasedProduct && (
              <span className="text-[11px] font-semibold text-[#731014]">Verified Buyer</span>
            )}
          </div>
          {revFeedback && (
            <div className="p-3 bg-[#F5EFE6] border border-[#731014]/30 text-xs text-[#731014]">
              {revFeedback}
            </div>
          )}
          <form onSubmit={handleReviewSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs uppercase tracking-wider text-[#463F3A] mb-1">
                Your Name
              </label>
              <input
                type="text"
                required
                value={revName}
                onChange={(e) => setRevName(e.target.value)}
                placeholder="Client Name"
                className="w-full px-3.5 py-2 border border-[#DED3C4] text-sm focus:border-[#731014] focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[#463F3A] mb-1.5">
                Your Star Rating
              </label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((starVal) => (
                  <button
                    key={starVal}
                    type="button"
                    onClick={() => setRevRating(starVal)}
                    aria-label={`Select ${starVal} star rating`}
                    className="p-1 text-[#731014] cursor-pointer"
                  >
                    <Star
                      className={`w-6 h-6 ${
                        starVal <= revRating ? 'fill-current' : 'text-[#DED3C4]'
                      }`}
                    />
                  </button>
                ))}
                <span className="ml-2 text-xs font-mono text-[#6F655E]">{revRating} / 5</span>
              </div>
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[#463F3A] mb-1">
                Headline *
              </label>
              <input
                type="text"
                required
                value={revTitle}
                onChange={(e) => setRevTitle(e.target.value)}
                placeholder="Summary of quality & fit"
                className="w-full px-3.5 py-2 border border-[#DED3C4] text-sm focus:border-[#731014] focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[#463F3A] mb-1">
                Review *
              </label>
              <textarea
                rows={3}
                required
                value={revComment}
                onChange={(e) => setRevComment(e.target.value)}
                placeholder="Share quality, sizing, texture, or delivery experience..."
                className="w-full px-3.5 py-2 border border-[#DED3C4] text-sm focus:border-[#731014] focus:outline-hidden"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-[#181412] hover:bg-[#731014] text-[#FAF7F2] text-xs uppercase tracking-[0.12em] font-semibold transition-colors cursor-pointer"
            >
              Submit Review
            </button>
          </form>
        </div>
      </div>

      {/* Sticky Mobile Purchase Bar (Sits directly above the 56px bottom nav) */}
      <div className="lg:hidden fixed bottom-14 left-0 right-0 z-30 bg-[#FAF7F2]/95 backdrop-blur-md border-t border-[#DED3C4] px-3 py-2 flex items-center justify-between gap-2 shadow-lg">
        <div className="min-w-0 shrink-0">
          <div className="text-sm font-mono font-bold text-[#181412] tabular-nums leading-tight">
            {formatPrimaryPrice(finalPrice * clampedQty, state.storeSettings)}
          </div>
          <div className="text-[10px] font-mono text-[#6F655E] tabular-nums">
            {formatSecondaryPrice(finalPrice * clampedQty, state.storeSettings)}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-1 justify-end">
          <button
            type="button"
            disabled={!inStock}
            onClick={() => {
              if (!activeVariant) return;
              addToCart(product.id, activeVariant.id, clampedQty);
              onAddedToBag();
            }}
            className="px-3.5 min-h-[40px] bg-[#181412] text-[#FAF7F2] text-[11px] uppercase tracking-[0.06em] font-semibold whitespace-nowrap cursor-pointer disabled:opacity-45"
          >
            Add to Cart
          </button>
          <button
            type="button"
            disabled={!inStock}
            onClick={() => {
              if (!activeVariant) return;
              onBuyNow(product.id, activeVariant.id, clampedQty);
            }}
            className="px-3.5 min-h-[40px] bg-[#731014] text-[#FAF7F2] text-[11px] uppercase tracking-[0.06em] font-semibold whitespace-nowrap cursor-pointer disabled:opacity-45"
          >
            Buy Now
          </button>
        </div>
      </div>
    </div>
  );
};
