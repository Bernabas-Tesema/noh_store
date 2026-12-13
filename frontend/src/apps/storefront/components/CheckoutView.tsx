import React, { useMemo, useState } from 'react';
import {
  Banknote,
  Building2,
  Check,
  CheckCircle2,
  CreditCard,
  Lock,
  MapPin,
  PackageCheck,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Tag,
  Truck,
} from 'lucide-react';
import { useNuhaStore } from '../../../shared/store';
import {
  formatMoney,
  formatPrimaryPrice,
  formatSecondaryPrice,
} from '../../../shared/crypto';
import { Order } from '../../../shared/types';

interface CheckoutViewProps {
  onOrderConfirmed: (orderNumber: string) => void;
  onContinueShopping: () => void;
}

export const CheckoutView: React.FC<CheckoutViewProps> = ({
  onOrderConfirmed,
  onContinueShopping,
}) => {
  const { state, cart, currentCustomer, validateCoupon, placeOrder, submitReview } = useNuhaStore();
  const { paymentSettings, deliverySettings, storeSettings } = state;

  const [fullName, setFullName] = useState(currentCustomer?.fullName || '');
  const [email, setEmail] = useState(currentCustomer?.email || '');
  const [phone, setPhone] = useState(currentCustomer?.phone || '');
  const [address, setAddress] = useState(currentCustomer?.defaultAddress || '');
  const [city, setCity] = useState(currentCustomer?.city || 'Addis Ababa');
  const [zoneId, setZoneId] = useState(
    deliverySettings.zones.find((z) => z.active)?.id || deliverySettings.zones[0]?.id || ''
  );

  const [paymentMethod, setPaymentMethod] = useState<'chapa' | 'cod' | 'bank_transfer'>(
    paymentSettings.chapaEnabled
      ? 'chapa'
      : paymentSettings.codEnabled
      ? 'cod'
      : 'bank_transfer'
  );

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string>('');
  const [couponFeedback, setCouponFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [checkoutError, setCheckoutError] = useState('');

  // Interactive Chapa Gateway Modal state
  const [chapaModalOpen, setChapaModalOpen] = useState(false);
  const [chapaChannel, setChapaChannel] = useState<'telebirr' | 'cbe' | 'card'>('telebirr');
  const [chapaAccountInput, setChapaAccountInput] = useState('+251 91 123 4567');
  const [verifyingChapa, setVerifyingChapa] = useState(false);

  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);
  const [ratedItems, setRatedItems] = useState<Record<string, number>>({});

  const resolvedItems = useMemo(
    () =>
      cart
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
      }[],
    [cart, state.products]
  );

  const totalUnits = resolvedItems.reduce((s, item) => s + item.ci.quantity, 0);
  const subtotal = resolvedItems.reduce((s, item) => s + item.unitPrice * item.ci.quantity, 0);
  const discountResult = appliedCoupon
    ? validateCoupon(appliedCoupon, subtotal)
    : { valid: false, discountUsd: 0 };
  const discountAmount = discountResult.valid ? discountResult.discountUsd : 0;
  const afterDiscount = Math.max(0, subtotal - discountAmount);
  const activeZone = deliverySettings.zones.find((z) => z.id === zoneId) || deliverySettings.zones[0];
  const freeThreshold = deliverySettings.freeShippingThreshold;
  const deliveryFee = afterDiscount >= freeThreshold ? 0 : activeZone?.fee || 0;
  const remainingForFree = Math.max(0, freeThreshold - afterDiscount);
  const freeProgressPct =
    freeThreshold > 0 ? Math.min(100, Math.round((afterDiscount / freeThreshold) * 100)) : 100;

  const taxAmount = Math.round(afterDiscount * (storeSettings.taxPercent / 100) * 100) / 100;
  const grandTotal = Math.round((afterDiscount + deliveryFee + taxAmount) * 100) / 100;

  const addressCompleted = Boolean(
    fullName.trim() && email.trim() && phone.trim() && address.trim() && city.trim()
  );

  const handleApplyCoupon = () => {
    const check = validateCoupon(couponInput, subtotal);
    if (check.valid && check.coupon) {
      setAppliedCoupon(check.coupon.code);
      setCouponFeedback({
        ok: true,
        msg: `${check.coupon.code} applied (-${formatMoney(check.discountUsd, storeSettings)})`,
      });
    } else {
      setAppliedCoupon('');
      setCouponFeedback({ ok: false, msg: check.error || 'Invalid coupon code.' });
    }
  };

  const handleSubmitCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError('');
    if (!fullName.trim() || !email.trim() || !phone.trim() || !address.trim()) {
      setCheckoutError('Please complete all delivery contact and address fields.');
      return;
    }

    if (paymentMethod === 'chapa') {
      setChapaModalOpen(true);
      return;
    }

    const res = await placeOrder({
      customerName: fullName,
      customerEmail: email,
      customerPhone: phone,
      shippingAddress: address,
      city,
      deliveryZoneId: zoneId,
      paymentMethod,
      couponCode: appliedCoupon || undefined,
    });

    if (!res.ok || !res.order) {
      setCheckoutError(res.error || 'Unable to place order.');
      return;
    }
    setCompletedOrder(res.order);
  };

  const handleCompleteChapaVerification = () => {
    setVerifyingChapa(true);
    setTimeout(async () => {
      const txRef = `CHAPA-NH-${Math.floor(100000 + Math.random() * 899999)}`;
      const res = await placeOrder({
        customerName: fullName,
        customerEmail: email,
        customerPhone: phone,
        shippingAddress: address,
        city,
        deliveryZoneId: zoneId,
        paymentMethod: 'chapa',
        couponCode: appliedCoupon || undefined,
        chapaTxRef: txRef,
      });
      setVerifyingChapa(false);
      setChapaModalOpen(false);
      if (res.ok && res.order) {
        setCompletedOrder(res.order);
      } else {
        setCheckoutError(res.error || 'Payment verification failed.');
      }
    }, 850);
  };

  if (completedOrder) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
        <div className="bg-[#FFFFFF] border border-[#E3D9CA] rounded-2xl p-6 sm:p-10 space-y-6 text-center shadow-sm">
          <div className="w-14 h-14 rounded-full bg-[#731014]/10 text-[#731014] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-7 h-7" />
          </div>

          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F5EFE6] text-[11px] uppercase tracking-[0.14em] text-[#731014] font-semibold">
              <Sparkles className="w-3 h-3" />
              Order Confirmed
            </span>
            <h1 className="font-editorial text-2xl sm:text-4xl font-semibold text-[#181412]">
              Thank You, {completedOrder.customerName}
            </h1>
            <p className="text-sm text-[#6F655E]">
              Order Number:{' '}
              <strong className="font-mono text-[#181412]">{completedOrder.orderNumber}</strong>
              {completedOrder.chapaTxRef && (
                <>
                  {' '}
                  · Chapa Ref:{' '}
                  <strong className="font-mono text-[#731014]">{completedOrder.chapaTxRef}</strong>
                </>
              )}
            </p>
          </div>

          <div className="bg-[#FAF7F2] border border-[#E3D9CA] rounded-xl p-5 text-left space-y-2.5 text-sm">
            <div className="flex justify-between">
              <span className="text-[#6F655E]">Courier Route</span>
              <span className="font-medium text-[#181412]">{completedOrder.deliveryZoneName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6F655E]">Delivery Address</span>
              <span className="font-medium text-[#181412] text-right">
                {completedOrder.shippingAddress}, {completedOrder.city}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6F655E]">Payment Status</span>
              <span className="uppercase text-xs font-semibold text-[#731014]">
                {completedOrder.paymentStatus} ({completedOrder.paymentMethod})
              </span>
            </div>
            <div className="flex justify-between items-baseline border-t border-[#E3D9CA] pt-3">
              <span className="font-semibold text-[#181412]">Total Paid / Due</span>
              <div className="text-right font-mono tabular-nums">
                <div className="text-base font-bold text-[#181412]">
                  {formatPrimaryPrice(completedOrder.totalAmount, storeSettings)}
                </div>
                <div className="text-xs text-[#6F655E]">
                  {formatSecondaryPrice(completedOrder.totalAmount, storeSettings)}
                </div>
              </div>
            </div>
          </div>

          {/* Instant Buyer Star Rating for Purchased Items */}
          <div className="bg-[#FAF7F2] border border-[#E3D9CA] rounded-xl p-5 text-left space-y-3">
            <div className="text-xs uppercase tracking-[0.12em] font-semibold text-[#731014]">
              Rate Your Purchased Items (Verified Buyer)
            </div>
            {completedOrder.items.map((item) => {
              const savedRating = ratedItems[item.productId];
              return (
                <div
                  key={`${item.productId}-${item.variationId}`}
                  className="flex flex-wrap items-center justify-between gap-2 text-xs border-t border-[#EFE7DC] pt-2.5 first:border-t-0 first:pt-0"
                >
                  <span className="font-medium text-[#181412] truncate flex-1">
                    {item.productName}
                  </span>
                  {savedRating ? (
                    <span className="font-mono font-semibold text-[#731014]">
                      Rated {savedRating}/5 ★
                    </span>
                  ) : (
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => {
                            submitReview({
                              productId: item.productId,
                              customerName: completedOrder.customerName,
                              rating: val,
                              title: `${val}-Star Verified Buyer Rating`,
                              comment: `Verified checkout rating for ${item.productName}.`,
                              verifiedPurchase: true,
                              orderNumber: completedOrder.orderNumber,
                            });
                            setRatedItems((prev) => ({ ...prev, [item.productId]: val }));
                          }}
                          aria-label={`Rate ${item.productName} ${val} stars`}
                          className="p-0.5 text-[#731014] hover:scale-110 transition-transform cursor-pointer"
                        >
                          <Star className="w-4 h-4" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={() => onOrderConfirmed(completedOrder.orderNumber)}
              className="flex-1 py-3.5 rounded-full bg-[#181412] hover:bg-[#731014] text-[#FAF7F2] text-xs uppercase tracking-[0.12em] font-semibold transition-colors cursor-pointer"
            >
              Track Order Live
            </button>
            <button
              type="button"
              onClick={onContinueShopping}
              className="flex-1 py-3.5 rounded-full border border-[#DED3C4] hover:border-[#181412] text-[#181412] text-xs uppercase tracking-[0.12em] font-semibold transition-colors cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (resolvedItems.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-5 py-20 text-center space-y-4">
        <div className="bg-[#FFFFFF] border border-[#E3D9CA] rounded-2xl p-10 space-y-4">
          <PackageCheck className="w-10 h-10 text-[#C9BEB0] mx-auto" />
          <h2 className="font-editorial text-3xl text-[#181412]">Your Bag is Empty</h2>
          <p className="text-sm text-[#6F655E]">
            Add pieces from Cosmetics, Human Hair, Fashion, or Perfume before checking out.
          </p>
          <button
            type="button"
            onClick={onContinueShopping}
            className="px-7 py-3 rounded-full bg-[#181412] hover:bg-[#731014] text-[#FAF7F2] text-xs uppercase tracking-[0.12em] font-semibold transition-colors cursor-pointer"
          >
            Browse Collection
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1320px] mx-auto px-3 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-24 md:pb-16 space-y-7">
      {/* Attractive Checkout Top Header & 3-Step Visual Progress */}
      <div className="bg-[#FFFFFF] border border-[#E3D9CA] rounded-2xl p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5 shadow-xs">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F5EFE6] text-[11px] uppercase tracking-[0.14em] text-[#731014] font-semibold">
            <Lock className="w-3 h-3" />
            <span>Encrypted NUHA STORE Checkout</span>
          </div>
          <h1 className="font-editorial text-2xl sm:text-4xl font-semibold text-[#181412]">
            Dispatch &amp; Secure Payment
          </h1>
          <p className="text-xs sm:text-sm text-[#6F655E]">
            Dual Ethiopian Birr (ETB) &amp; US Dollar ($) protection · Instant stock reservation on confirmation.
          </p>
        </div>

        {/* Visual 3-Step Flow */}
        <div className="flex items-center gap-2 sm:gap-3 text-xs overflow-x-auto no-scrollbar py-1">
          {[
            { num: '1', label: 'Delivery', done: addressCompleted },
            { num: '2', label: 'Courier', done: Boolean(zoneId) },
            { num: '3', label: 'Payment', done: Boolean(paymentMethod) },
          ].map((st, idx) => (
            <React.Fragment key={st.num}>
              <div className="flex items-center gap-2 shrink-0 bg-[#FAF7F2] border border-[#E3D9CA] rounded-full px-3 py-1.5">
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-mono font-bold ${
                    st.done
                      ? 'bg-[#731014] text-[#FAF7F2]'
                      : 'bg-[#E3D9CA] text-[#463F3A]'
                  }`}
                >
                  {st.done ? <Check className="w-3 h-3" /> : st.num}
                </span>
                <span className="font-semibold text-[#181412]">{st.label}</span>
              </div>
              {idx < 2 && <div className="w-4 h-px bg-[#DED3C4] shrink-0 hidden sm:block" />}
            </React.Fragment>
          ))}
        </div>
      </div>

      <form
        onSubmit={handleSubmitCheckout}
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start"
      >
        {/* Left: Client, Courier, Payment Sections */}
        <div className="lg:col-span-7 space-y-6">
          {checkoutError && (
            <div className="p-4 rounded-xl bg-[#731014]/10 border border-[#731014]/40 text-sm text-[#731014] font-medium">
              {checkoutError}
            </div>
          )}

          {/* 01. Shipping Information */}
          <div className="bg-[#FFFFFF] border border-[#E3D9CA] rounded-2xl p-5 sm:p-7 space-y-5 shadow-xs">
            <div className="flex items-center gap-3 border-b border-[#EFE7DC] pb-4">
              <span className="w-8 h-8 rounded-full bg-[#F5EFE6] text-[#731014] flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4" />
              </span>
              <div>
                <span className="text-[10px] uppercase tracking-[0.14em] text-[#731014] font-semibold block">
                  Step 01
                </span>
                <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-[#181412]">
                  Client &amp; Delivery Address
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#463F3A] mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Selamawit Bekele"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2]/60 border border-[#DED3C4] text-sm text-[#181412] focus:bg-[#FFFFFF] focus:border-[#731014] focus:outline-hidden"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#463F3A] mb-1.5">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2]/60 border border-[#DED3C4] text-sm text-[#181412] focus:bg-[#FFFFFF] focus:border-[#731014] focus:outline-hidden"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#463F3A] mb-1.5">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+251 9X XXX XXXX"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2]/60 border border-[#DED3C4] text-sm text-[#181412] focus:bg-[#FFFFFF] focus:border-[#731014] focus:outline-hidden"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#463F3A] mb-1.5">
                  City *
                </label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Addis Ababa"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2]/60 border border-[#DED3C4] text-sm text-[#181412] focus:bg-[#FFFFFF] focus:border-[#731014] focus:outline-hidden"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#463F3A] mb-1.5">
                Street &amp; Residence Details *
              </label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Bole Atlas / Street / House or Apartment"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2]/60 border border-[#DED3C4] text-sm text-[#181412] focus:bg-[#FFFFFF] focus:border-[#731014] focus:outline-hidden"
              />
            </div>
          </div>

          {/* 02. Delivery Zone Selection */}
          <div className="bg-[#FFFFFF] border border-[#E3D9CA] rounded-2xl p-5 sm:p-7 space-y-4 shadow-xs">
            <div className="flex items-center gap-3 border-b border-[#EFE7DC] pb-4">
              <span className="w-8 h-8 rounded-full bg-[#F5EFE6] text-[#731014] flex items-center justify-center shrink-0">
                <Truck className="w-4 h-4" />
              </span>
              <div>
                <span className="text-[10px] uppercase tracking-[0.14em] text-[#731014] font-semibold block">
                  Step 02
                </span>
                <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-[#181412]">
                  Courier &amp; Dispatch Speed
                </h2>
              </div>
            </div>

            <div className="space-y-3">
              {deliverySettings.zones
                .filter((z) => z.active)
                .map((zone) => {
                  const isSelected = zoneId === zone.id;
                  const isFree = afterDiscount >= deliverySettings.freeShippingThreshold;
                  return (
                    <label
                      key={zone.id}
                      className={`p-4 rounded-xl border flex items-center justify-between gap-3 transition-all cursor-pointer ${
                        isSelected
                          ? 'border-[#731014] bg-[#FAF7F2] ring-1 ring-[#731014]/20'
                          : 'border-[#DED3C4] bg-[#FFFFFF] hover:border-[#181412]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <input
                          type="radio"
                          name="deliveryZone"
                          checked={isSelected}
                          onChange={() => setZoneId(zone.id)}
                          className="accent-[#731014] w-4 h-4 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#181412] truncate">
                            {zone.name}
                          </div>
                          <div className="text-xs text-[#6F655E]">
                            {zone.region} · <span className="text-[#731014] font-medium">{zone.estimatedDays}</span>
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0 font-mono tabular-nums">
                        {isFree ? (
                          <span className="px-2.5 py-1 rounded-full bg-[#731014]/10 text-[#731014] text-xs font-semibold">
                            Free
                          </span>
                        ) : (
                          <div>
                            <div className="text-xs sm:text-sm font-bold text-[#181412]">
                              {formatPrimaryPrice(zone.fee, storeSettings)}
                            </div>
                            <div className="text-[11px] text-[#6F655E]">
                              {formatSecondaryPrice(zone.fee, storeSettings)}
                            </div>
                          </div>
                        )}
                      </div>
                    </label>
                  );
                })}
            </div>
          </div>

          {/* 03. Payment Method Selection */}
          <div className="bg-[#FFFFFF] border border-[#E3D9CA] rounded-2xl p-5 sm:p-7 space-y-4 shadow-xs">
            <div className="flex items-center gap-3 border-b border-[#EFE7DC] pb-4">
              <span className="w-8 h-8 rounded-full bg-[#F5EFE6] text-[#731014] flex items-center justify-center shrink-0">
                <CreditCard className="w-4 h-4" />
              </span>
              <div>
                <span className="text-[10px] uppercase tracking-[0.14em] text-[#731014] font-semibold block">
                  Step 03
                </span>
                <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-[#181412]">
                  Payment Method
                </h2>
              </div>
            </div>

            <div className="space-y-3">
              {paymentSettings.chapaEnabled && (
                <label
                  className={`p-4 rounded-xl border flex items-start gap-3 transition-all cursor-pointer ${
                    paymentMethod === 'chapa'
                      ? 'border-[#731014] bg-[#FAF7F2] ring-1 ring-[#731014]/20'
                      : 'border-[#DED3C4] bg-[#FFFFFF] hover:border-[#181412]'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'chapa'}
                    onChange={() => setPaymentMethod('chapa')}
                    className="mt-1 accent-[#731014] w-4 h-4 shrink-0"
                  />
                  <div className="flex-1 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#181412] flex items-center gap-1.5">
                        <Smartphone className="w-4 h-4 text-[#731014]" />
                        Chapa Secure Checkout
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#181412] text-[#FAF7F2] text-[10px] uppercase tracking-wider font-mono">
                        {paymentSettings.chapaMode}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {['Telebirr', 'CBE Birr', 'Visa / Mastercard'].map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 rounded-md bg-[#FFFFFF] border border-[#E3D9CA] text-[11px] font-medium text-[#463F3A]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                    <p className="text-xs text-[#6F655E]">
                      Instant interactive verification — generates your live order &amp; Chapa reference immediately.
                    </p>
                  </div>
                </label>
              )}

              {paymentSettings.codEnabled && (
                <label
                  className={`p-4 rounded-xl border flex items-start gap-3 transition-all cursor-pointer ${
                    paymentMethod === 'cod'
                      ? 'border-[#731014] bg-[#FAF7F2] ring-1 ring-[#731014]/20'
                      : 'border-[#DED3C4] bg-[#FFFFFF] hover:border-[#181412]'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'cod'}
                    onChange={() => setPaymentMethod('cod')}
                    className="mt-1 accent-[#731014] w-4 h-4 shrink-0"
                  />
                  <div>
                    <span className="text-sm font-semibold text-[#181412] flex items-center gap-1.5">
                      <Banknote className="w-4 h-4 text-[#731014]" />
                      Cash on Delivery (Addis Ababa Courier)
                    </span>
                    <span className="text-xs text-[#6F655E] block mt-0.5">
                      Inspect sealed packaging and pay upon courier handoff.
                    </span>
                  </div>
                </label>
              )}

              {paymentSettings.bankTransferEnabled && (
                <label
                  className={`p-4 rounded-xl border flex items-start gap-3 transition-all cursor-pointer ${
                    paymentMethod === 'bank_transfer'
                      ? 'border-[#731014] bg-[#FAF7F2] ring-1 ring-[#731014]/20'
                      : 'border-[#DED3C4] bg-[#FFFFFF] hover:border-[#181412]'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'bank_transfer'}
                    onChange={() => setPaymentMethod('bank_transfer')}
                    className="mt-1 accent-[#731014] w-4 h-4 shrink-0"
                  />
                  <div>
                    <span className="text-sm font-semibold text-[#181412] flex items-center gap-1.5">
                      <Building2 className="w-4 h-4 text-[#731014]" />
                      Direct CBE Bank Transfer
                    </span>
                    <span className="text-xs text-[#6F655E] block mt-0.5">
                      {paymentSettings.bankAccountInfo}
                    </span>
                  </div>
                </label>
              )}
            </div>
          </div>
        </div>

        {/* Right: Elevated Order Summary Sidebar */}
        <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#E3D9CA] rounded-2xl p-5 sm:p-7 space-y-5 lg:sticky lg:top-24 shadow-xs">
          <div className="flex items-center justify-between border-b border-[#EFE7DC] pb-4">
            <h3 className="font-editorial text-2xl font-semibold text-[#181412]">
              Order Summary
            </h3>
            <span className="px-2.5 py-1 rounded-full bg-[#F5EFE6] text-xs font-mono font-semibold text-[#181412]">
              {totalUnits} {totalUnits === 1 ? 'item' : 'items'}
            </span>
          </div>

          {/* Free Courier Progress Bar */}
          <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E3D9CA] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#181412]">
                {remainingForFree === 0
                  ? 'Complimentary courier unlocked'
                  : `Add ${formatMoney(remainingForFree, storeSettings)} for free delivery`}
              </span>
              <span className="font-mono text-[#731014] font-semibold">{freeProgressPct}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-[#E3D9CA] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#731014] transition-all duration-300"
                style={{ width: `${freeProgressPct}%` }}
              />
            </div>
          </div>

          {/* Items List with Uncropped Thumbnails */}
          <div className="space-y-3.5 max-h-72 overflow-y-auto pr-1">
            {resolvedItems.map(({ ci, product, variant, unitPrice }) => (
              <div
                key={`${ci.productId}-${ci.variationId}`}
                className="flex items-center gap-3 pb-3 border-b border-[#EFE7DC] last:border-b-0 last:pb-0"
              >
                <div className="relative w-14 h-14 rounded-xl bg-[#FFFFFF] border border-[#E3D9CA] p-1 shrink-0">
                  <img
                    src={product.images[0]}
                    alt={product.name}
                    className="w-full h-full object-contain"
                  />
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#181412] text-[#FAF7F2] text-[10px] font-mono font-semibold flex items-center justify-center">
                    {ci.quantity}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-[#181412] truncate">{product.name}</div>
                  <div className="text-xs text-[#6F655E]">
                    {variant?.color} · {variant?.size}
                  </div>
                </div>
                <div className="text-right font-mono tabular-nums shrink-0">
                  <div className="text-xs sm:text-sm font-bold text-[#181412]">
                    {formatPrimaryPrice(unitPrice * ci.quantity, storeSettings)}
                  </div>
                  <div className="text-[11px] text-[#6F655E]">
                    {formatSecondaryPrice(unitPrice * ci.quantity, storeSettings)}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Coupon Input */}
          <div className="pt-4 border-t border-[#EFE7DC] space-y-2">
            <label className="text-[11px] uppercase tracking-wider font-semibold text-[#463F3A] flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-[#731014]" />
              <span>Promo / Privilege Code</span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="Try NUHA15"
                className="flex-1 px-3.5 py-2 rounded-xl border border-[#DED3C4] bg-[#FAF7F2]/60 text-sm uppercase font-mono focus:bg-[#FFFFFF] focus:border-[#731014] focus:outline-hidden"
              />
              <button
                type="button"
                onClick={handleApplyCoupon}
                className="px-4 py-2 rounded-xl border border-[#181412] text-xs uppercase tracking-wider font-semibold text-[#181412] hover:bg-[#181412] hover:text-[#FAF7F2] transition-colors cursor-pointer"
              >
                Apply
              </button>
            </div>
            {couponFeedback && (
              <p
                className={`text-xs ${
                  couponFeedback.ok ? 'text-emerald-700 font-medium' : 'text-[#731014]'
                }`}
              >
                {couponFeedback.msg}
              </p>
            )}
          </div>

          {/* Dual-Currency Totals Breakdown */}
          <div className="pt-4 border-t border-[#EFE7DC] space-y-2.5 text-sm">
            <div className="flex justify-between text-[#6F655E]">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums text-[#181412]">
                {formatMoney(subtotal, storeSettings)}
              </span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-[#731014] font-medium">
                <span>Discount ({appliedCoupon})</span>
                <span className="font-mono tabular-nums">
                  -{formatMoney(discountAmount, storeSettings)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-[#6F655E]">
              <span>Courier</span>
              <span className="font-mono tabular-nums text-[#181412]">
                {deliveryFee === 0 ? 'Complimentary' : formatMoney(deliveryFee, storeSettings)}
              </span>
            </div>
            {taxAmount > 0 && (
              <div className="flex justify-between text-[#6F655E]">
                <span>Tax ({storeSettings.taxPercent}%)</span>
                <span className="font-mono tabular-nums text-[#181412]">
                  {formatMoney(taxAmount, storeSettings)}
                </span>
              </div>
            )}
            <div className="flex justify-between items-baseline pt-3.5 border-t border-[#E3D9CA]">
              <span className="text-base font-semibold text-[#181412]">Grand Total</span>
              <div className="text-right font-mono tabular-nums">
                <div className="text-xl font-bold text-[#731014]">
                  {formatPrimaryPrice(grandTotal, storeSettings)}
                </div>
                <div className="text-xs text-[#6F655E]">
                  {formatSecondaryPrice(grandTotal, storeSettings)}
                </div>
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-4 rounded-full bg-[#731014] hover:bg-[#181412] text-[#FAF7F2] text-xs uppercase tracking-[0.14em] font-semibold flex items-center justify-center gap-2 transition-colors shadow-sm cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>
              {paymentMethod === 'chapa'
                ? 'Continue to Chapa Checkout'
                : 'Complete Secure Order'}
            </span>
          </button>

          {/* Compact Trust Strip */}
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#EFE7DC] text-center text-[11px] text-[#6F655E]">
            <div className="p-2 rounded-lg bg-[#FAF7F2] space-y-1">
              <ShieldCheck className="w-4 h-4 text-[#731014] mx-auto" />
              <span className="block font-medium text-[#181412]">Verified</span>
            </div>
            <div className="p-2 rounded-lg bg-[#FAF7F2] space-y-1">
              <Truck className="w-4 h-4 text-[#731014] mx-auto" />
              <span className="block font-medium text-[#181412]">24h Addis</span>
            </div>
            <div className="p-2 rounded-lg bg-[#FAF7F2] space-y-1">
              <Lock className="w-4 h-4 text-[#731014] mx-auto" />
              <span className="block font-medium text-[#181412]">Encrypted</span>
            </div>
          </div>
        </div>
      </form>

      {/* Interactive Chapa Checkout Modal */}
      {chapaModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#181412]/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] border border-[#DED3C4] rounded-2xl max-w-md w-full p-6 sm:p-7 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EFE7DC] pb-4">
              <div>
                <span className="text-[11px] uppercase tracking-[0.14em] text-[#731014] font-semibold block">
                  Chapa Payment Gateway ({paymentSettings.chapaMode})
                </span>
                <h3 className="font-editorial text-2xl font-semibold text-[#181412]">
                  {paymentSettings.chapaMerchantName}
                </h3>
              </div>
              <ShieldCheck className="w-6 h-6 text-[#731014]" />
            </div>

            <div className="p-4 rounded-xl bg-[#F5EFE6] flex items-center justify-between">
              <span className="text-xs uppercase tracking-wider font-semibold text-[#463F3A]">
                Amount Due
              </span>
              <div className="text-right font-mono tabular-nums">
                <div className="text-lg font-bold text-[#181412]">
                  {formatPrimaryPrice(grandTotal, storeSettings)}
                </div>
                <div className="text-xs text-[#6F655E]">
                  {formatSecondaryPrice(grandTotal, storeSettings)}
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <label className="block text-xs uppercase tracking-wider font-semibold text-[#463F3A]">
                Select Payment Channel
              </label>
              <div className="grid grid-cols-3 gap-2 text-xs">
                {[
                  { id: 'telebirr', label: 'Telebirr' },
                  { id: 'cbe', label: 'CBE Birr' },
                  { id: 'card', label: 'Visa / MC' },
                ].map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setChapaChannel(ch.id as 'telebirr' | 'cbe' | 'card')}
                    className={`py-2.5 rounded-xl border font-semibold transition-colors cursor-pointer ${
                      chapaChannel === ch.id
                        ? 'bg-[#181412] text-[#FAF7F2] border-[#181412]'
                        : 'bg-[#FFFFFF] text-[#463F3A] border-[#DED3C4] hover:border-[#181412]'
                    }`}
                  >
                    {ch.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider font-semibold text-[#463F3A] mb-1.5">
                {chapaChannel === 'card' ? 'Card Last 4 / Reference' : 'Wallet Phone Number'}
              </label>
              <input
                type="text"
                value={chapaAccountInput}
                onChange={(e) => setChapaAccountInput(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DED3C4] font-mono text-sm focus:border-[#731014] focus:outline-hidden"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                disabled={verifyingChapa}
                onClick={() => setChapaModalOpen(false)}
                className="px-5 py-3 rounded-full border border-[#DED3C4] text-xs uppercase tracking-wider font-semibold text-[#463F3A] hover:border-[#181412] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={verifyingChapa}
                onClick={handleCompleteChapaVerification}
                className="flex-1 py-3 rounded-full bg-[#731014] hover:bg-[#181412] text-[#FAF7F2] text-xs uppercase tracking-[0.12em] font-semibold transition-colors cursor-pointer"
              >
                {verifyingChapa ? 'Verifying Transaction...' : 'Authorize & Verify'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
