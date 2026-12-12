import React from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useNuhaStore } from '../../../shared/store';
import { formatMoney } from '../../../shared/crypto';

interface BagDrawerProps {
  open: boolean;
  onClose: () => void;
  onCheckout: () => void;
  onOpenProduct: (productId: string) => void;
}

export const BagDrawer: React.FC<BagDrawerProps> = ({
  open,
  onClose,
  onCheckout,
  onOpenProduct,
}) => {
  const { state, cart, updateCartQty, removeFromCart } = useNuhaStore();

  if (!open) return null;

  const resolvedItems = cart
    .map((ci) => {
      const product = state.products.find((p) => p.id === ci.productId);
      if (!product) return null;
      const variant =
        product.variations.find((v) => v.id === ci.variationId) || product.variations[0];
      const unitPrice = product.price + (variant?.priceDelta || 0);
      return { ci, product, variant, unitPrice };
    })
    .filter(Boolean) as {
    ci: (typeof cart)[number];
    product: (typeof state.products)[number];
    variant: (typeof state.products)[number]['variations'][number] | undefined;
    unitPrice: number;
  }[];

  const subtotal = resolvedItems.reduce(
    (sum, item) => sum + item.unitPrice * item.ci.quantity,
    0
  );
  const freeThresh = state.deliverySettings.freeShippingThreshold;
  const remainingForFree = Math.max(0, freeThresh - subtotal);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#181412]/55 backdrop-blur-xs flex justify-end"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#FAF7F2] h-full flex flex-col border-l border-[#DED3C4] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-[#E3D9CA] flex items-center justify-between bg-[#F5EFE6]">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-4 h-4 text-[#731014]" />
            <h2 className="font-editorial text-xl font-semibold text-[#181412]">
              Shopping Bag ({resolvedItems.reduce((s, i) => s + i.ci.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#6F655E] hover:text-[#181412] cursor-pointer"
            aria-label="Close bag"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {resolvedItems.length > 0 && (
            <div className="p-3.5 bg-[#FFFFFF] border border-[#E3D9CA] text-xs text-[#463F3A]">
              {remainingForFree === 0 ? (
                <span className="text-[#731014] font-semibold">
                  Your order qualifies for complimentary armored garment courier.
                </span>
              ) : (
                <span>
                  Add{' '}
                  <strong className="font-mono text-[#181412]">
                    {formatMoney(remainingForFree, state.storeSettings)}
                  </strong>{' '}
                  more for complimentary shipping.
                </span>
              )}
            </div>
          )}

          {resolvedItems.length === 0 ? (
            <div className="py-20 text-center space-y-3">
              <ShoppingBag className="w-10 h-10 text-[#C9BEB0] mx-auto" />
              <p className="font-editorial text-xl text-[#181412]">Your bag is empty</p>
              <p className="text-sm text-[#6F655E]">
                Explore NUHA STORE seasonal silhouettes to begin your selection.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {resolvedItems.map(({ ci, product, variant, unitPrice }) => (
                <div
                  key={`${ci.productId}-${ci.variationId}`}
                  className="bg-[#FFFFFF] border border-[#E3D9CA] p-4 flex gap-4"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenProduct(product.id);
                    }}
                    className="w-20 h-20 bg-[#F5EFE6] shrink-0 overflow-hidden cursor-pointer"
                  >
                    <img
                      src={product.images[0]}
                      alt={product.name}
                      className="w-full h-full object-cover"
                    />
                  </button>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-sm font-medium text-[#181412] truncate">
                        {product.name}
                      </h4>
                      <button
                        type="button"
                        onClick={() => removeFromCart(ci.productId, ci.variationId)}
                        className="text-[#8E837A] hover:text-[#731014] cursor-pointer"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {variant && (
                      <p className="text-xs text-[#6F655E]">
                        {variant.color} · Size {variant.size}
                      </p>
                    )}

                    <div className="pt-2 flex items-center justify-between">
                      <div className="inline-flex items-center border border-[#DED3C4]">
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQty(ci.productId, ci.variationId, ci.quantity - 1)
                          }
                          className="px-2 py-1 text-[#463F3A] hover:bg-[#F5EFE6] cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="px-2.5 text-xs font-mono tabular-nums text-[#181412]">
                          {ci.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={variant ? ci.quantity >= variant.stock : false}
                          onClick={() =>
                            updateCartQty(ci.productId, ci.variationId, ci.quantity + 1)
                          }
                          className="px-2 py-1 text-[#463F3A] hover:bg-[#F5EFE6] disabled:opacity-40 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      <span className="text-sm font-mono font-semibold tabular-nums text-[#181412]">
                        {formatMoney(unitPrice * ci.quantity, state.storeSettings)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {resolvedItems.length > 0 && (
          <div className="p-6 border-t border-[#E3D9CA] bg-[#F5EFE6] space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="uppercase tracking-[0.1em] text-[#463F3A]">Subtotal</span>
              <span className="text-lg font-mono font-semibold tabular-nums text-[#181412]">
                {formatMoney(subtotal, state.storeSettings)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onCheckout();
              }}
              className="w-full py-3.5 bg-[#181412] hover:bg-[#731014] text-[#FAF7F2] text-xs uppercase tracking-[0.14em] font-semibold transition-colors cursor-pointer"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
