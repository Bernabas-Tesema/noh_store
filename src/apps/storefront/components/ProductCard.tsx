import React, { useState } from 'react';
import { Check, Heart, ShoppingBag, Star } from 'lucide-react';
import { Product } from '../../../shared/types';
import { useNuhaStore } from '../../../shared/store';
import { formatPrimaryPrice, formatSecondaryPrice } from '../../../shared/crypto';

interface ProductCardProps {
  product: Product;
  onOpenProduct: (productId: string) => void;
  variant?: 'grid' | 'carousel';
}

function getProductRatingMeta(
  product: Product,
  approvedReviewsCount: number,
  approvedAvg: number | null
) {
  if (approvedAvg !== null && approvedReviewsCount > 0) {
    return {
      rating: Number(approvedAvg.toFixed(1)),
      count: approvedReviewsCount + 12 + (product.order % 18),
    };
  }
  const seed = product.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const rating = Number((4.5 + (seed % 5) * 0.1).toFixed(1));
  const count = 14 + (seed % 42);
  return { rating, count };
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onOpenProduct,
  variant = 'grid',
}) => {
  const { state, wishlistIds, toggleWishlist, addToCart } = useNuhaStore();
  const { storeSettings, reviews } = state;
  const [justAdded, setJustAdded] = useState(false);

  const wished = wishlistIds.includes(product.id);
  const defaultVariation =
    product.variations.find((v) => v.stock > 0) || product.variations[0];
  const totalStock = product.variations.reduce((sum, v) => sum + v.stock, 0);

  const hasDiscount = Boolean(product.compareAtPrice && product.compareAtPrice > product.price);
  const discountPercent =
    hasDiscount && product.compareAtPrice
      ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
      : 0;

  const productApprovedReviews = reviews.filter(
    (r) => r.productId === product.id && r.status === 'approved'
  );
  const avgReview =
    productApprovedReviews.length > 0
      ? productApprovedReviews.reduce((s, r) => s + r.rating, 0) / productApprovedReviews.length
      : null;

  const { rating, count } = getProductRatingMeta(
    product,
    productApprovedReviews.length,
    avgReview
  );

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!defaultVariation || totalStock === 0) return;
    addToCart(product.id, defaultVariation.id, 1);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1400);
  };

  return (
    <article
      className={`group bg-[#FFFFFF] border border-[#E3D9CA] hover:border-[#C9BEB0] rounded-xl overflow-hidden transition-colors flex flex-col h-full ${
        variant === 'carousel'
          ? 'w-[39vw] min-w-[144px] max-w-[188px] sm:w-[214px] lg:w-[232px] shrink-0 snap-start'
          : 'w-full'
      }`}
    >
      {/* Image Canvas — Full uncropped presentation */}
      <div className="relative aspect-square bg-[#FFFFFF] border-b border-[#EFE7DC] p-2 sm:p-3 overflow-hidden">
        <button
          type="button"
          onClick={() => onOpenProduct(product.id)}
          className="w-full h-full flex items-center justify-center cursor-pointer"
          aria-label={`View ${product.name}`}
        >
          <img
            src={product.images[0]}
            alt={product.name}
            referrerPolicy="no-referrer"
            loading="lazy"
            className="w-full h-full object-contain object-center group-hover:scale-[1.03] transition-transform duration-300"
          />
        </button>

        {/* Discount Badge (top-left) */}
        {hasDiscount && discountPercent > 0 && (
          <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-[#731014] text-[#FAF7F2] text-[10px] font-mono font-semibold tracking-wide uppercase tabular-nums pointer-events-none">
            -{discountPercent}%
          </span>
        )}

        {/* Favorite Toggle (top-right) */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleWishlist(product.id);
          }}
          aria-label={wished ? 'Remove from favorites' : 'Save to favorites'}
          className={`absolute top-1.5 right-1.5 w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-full bg-[#FFFFFF]/90 border border-[#EAE2D6] transition-colors cursor-pointer ${
            wished ? 'text-[#731014]' : 'text-[#786D65] hover:text-[#181412]'
          }`}
        >
          <Heart className={`w-4 h-4 ${wished ? 'fill-current' : ''}`} />
        </button>
      </div>

      {/* Card Body */}
      <div className="p-2.5 sm:p-3.5 flex-1 flex flex-col justify-between gap-2">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => onOpenProduct(product.id)}
            className="text-left w-full cursor-pointer"
          >
            <h3 className="text-[12px] sm:text-sm font-medium text-[#181412] group-hover:text-[#731014] transition-colors line-clamp-2 leading-snug min-h-[2.15rem] sm:min-h-[2.4rem]">
              {product.name}
            </h3>
          </button>

          {/* Star Rating & Review Count */}
          <div className="flex items-center gap-1 text-[10px] sm:text-[11px]">
            <div className="flex items-center text-[#731014]" aria-label={`Rated ${rating} out of 5`}>
              {Array.from({ length: 5 }).map((_, i) => (
                <Star
                  key={i}
                  className={`w-2.5 h-2.5 sm:w-3 sm:h-3 ${
                    i < Math.round(rating) ? 'fill-current' : 'text-[#DED3C4]'
                  }`}
                />
              ))}
            </div>
            <span className="font-mono text-[#6F655E] tabular-nums">({count})</span>
          </div>

          {/* Pricing Block: Current ETB / USD + Original Strikethrough + Discount % */}
          <div className="space-y-0.5 font-mono tabular-nums pt-0.5">
            <div className="flex flex-wrap items-baseline gap-x-1 gap-y-0.5">
              <span className="text-[12px] sm:text-[15px] font-bold text-[#181412]">
                {formatPrimaryPrice(product.price, storeSettings)}
              </span>
              <span className="text-[10px] sm:text-xs text-[#6F655E]">
                / {formatSecondaryPrice(product.price, storeSettings)}
              </span>
            </div>

            {hasDiscount && product.compareAtPrice && (
              <div className="flex flex-wrap items-center gap-x-1 text-[10px]">
                <span className="text-[#8E837A] line-through">
                  {formatPrimaryPrice(product.compareAtPrice, storeSettings)}
                </span>
                <span className="text-[#731014] font-semibold">-{discountPercent}%</span>
              </div>
            )}
          </div>
        </div>

        {/* Rounded-Full Add-to-Cart Button */}
        <button
          type="button"
          disabled={!defaultVariation || totalStock === 0}
          onClick={handleQuickAdd}
          className={`mt-1 w-full min-h-[36px] sm:min-h-[38px] px-2.5 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:bg-[#E3D9CA] disabled:text-[#786D65] disabled:cursor-not-allowed ${
            justAdded
              ? 'bg-[#731014] text-[#FAF7F2]'
              : 'bg-[#181412] hover:bg-[#731014] text-[#FAF7F2]'
          }`}
        >
          {justAdded ? (
            <>
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span className="whitespace-nowrap">Added</span>
            </>
          ) : (
            <>
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
              <span className="whitespace-nowrap">
                {totalStock === 0 ? 'Sold Out' : 'Add to cart'}
              </span>
            </>
          )}
        </button>
      </div>
    </article>
  );
};
