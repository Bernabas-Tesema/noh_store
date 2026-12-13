import React from 'react';
import { Heart, ShoppingBag, Trash2 } from 'lucide-react';
import { useNuhaStore } from '../../../shared/store';
import { formatPrimaryPrice, formatSecondaryPrice } from '../../../shared/crypto';

interface WishlistViewProps {
  onOpenProduct: (productId: string) => void;
  onBrowseCatalog: () => void;
  onAddedToBag: () => void;
}

export const WishlistView: React.FC<WishlistViewProps> = ({
  onOpenProduct,
  onBrowseCatalog,
  onAddedToBag,
}) => {
  const { state, wishlistIds, toggleWishlist, addToCart } = useNuhaStore();

  const savedProducts = state.products.filter(
    (p) => p.published && p.variations.some((v) => v.stock > 0) && wishlistIds.includes(p.id)
  );

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      <div className="border-b border-[#DED3C4] pb-4 flex items-end justify-between">
        <div>
          <span className="text-xs uppercase tracking-[0.16em] text-[#731014] font-semibold block">
            Private Selection
          </span>
          <h1 className="font-editorial text-2xl sm:text-4xl font-semibold text-[#181412] mt-1">
            Favorites ({savedProducts.length})
          </h1>
        </div>
      </div>

      {savedProducts.length === 0 ? (
        <div className="bg-[#FFFFFF] border border-[#E3D9CA] p-10 sm:p-14 text-center space-y-4">
          <Heart className="w-10 h-10 text-[#C9BEB0] mx-auto" />
          <h3 className="font-editorial text-2xl text-[#181412]">Your favorites list is empty</h3>
          <p className="text-sm text-[#6F655E]">
            Tap the heart icon on any item while browsing to save it for later.
          </p>
          <button
            type="button"
            onClick={onBrowseCatalog}
            className="px-6 py-3 bg-[#181412] hover:bg-[#731014] text-[#FAF7F2] text-xs uppercase tracking-[0.12em] font-semibold cursor-pointer"
          >
            Explore Catalogue
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-4">
          {savedProducts.map((product) => {
            const defaultVar =
              product.variations.find((v) => v.stock > 0) || product.variations[0];
            return (
              <div
                key={product.id}
                className="bg-[#FFFFFF] border border-[#E3D9CA] flex flex-col justify-between h-full"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => onOpenProduct(product.id)}
                    className="aspect-square w-full bg-[#FFFFFF] border-b border-[#EFE7DC] p-3 overflow-hidden block cursor-pointer"
                  >
                    <img
                      src={product.images[0]}
                      alt={product.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  </button>
                  <div className="p-3 sm:p-4 space-y-1">
                    <div className="text-[10px] uppercase tracking-[0.08em] text-[#786D65] truncate">
                      {product.material}
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenProduct(product.id)}
                      className="text-left w-full cursor-pointer"
                    >
                      <h3 className="text-xs sm:text-sm font-medium text-[#181412] hover:text-[#731014] line-clamp-2 min-h-[2.35rem]">
                        {product.name}
                      </h3>
                    </button>
                    <div className="font-mono tabular-nums pt-0.5">
                      <div className="text-xs sm:text-sm font-bold text-[#181412]">
                        {formatPrimaryPrice(product.price, state.storeSettings)}
                      </div>
                      <div className="text-[11px] text-[#6F655E]">
                        {formatSecondaryPrice(product.price, state.storeSettings)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="px-3 pb-3 sm:px-4 sm:pb-4 flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!defaultVar || defaultVar.stock === 0}
                    onClick={() => {
                      if (!defaultVar) return;
                      addToCart(product.id, defaultVar.id, 1);
                      onAddedToBag();
                    }}
                    className="flex-1 py-2.5 bg-[#181412] hover:bg-[#731014] disabled:bg-[#C9BEB0] text-[#FAF7F2] text-[11px] uppercase tracking-[0.08em] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                    <span className="whitespace-nowrap">Add to Bag</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleWishlist(product.id)}
                    className="p-2.5 border border-[#DED3C4] text-[#6F655E] hover:text-[#731014] cursor-pointer"
                    aria-label="Remove from favorites"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
