import React, { useState } from 'react';
import { CheckCircle2, LogOut, Package, Search, Star, User } from 'lucide-react';
import { useNuhaStore } from '../../../shared/store';
import { formatMoney } from '../../../shared/crypto';
import { Order, OrderStatus } from '../../../shared/types';

interface AccountViewProps {
  onTrackOrder: (orderNumber: string) => void;
}

interface OrderItemsRatingListProps {
  order: Order;
}

const OrderItemsRatingList: React.FC<OrderItemsRatingListProps> = ({ order }) => {
  const { state, submitReview } = useNuhaStore();
  const [ratingTargetKey, setRatingTargetKey] = useState<string | null>(null);
  const [stars, setStars] = useState<number>(5);
  const [title, setTitle] = useState<string>('');
  const [comment, setComment] = useState<string>('');

  return (
    <div className="space-y-3">
      {order.items.map((item, idx) => {
        const itemKey = `${order.id}-${item.productId}-${idx}`;
        const existingRating = state.reviews.find(
          (r) =>
            r.productId === item.productId &&
            (r.orderNumber === order.orderNumber ||
              r.customerName.toLowerCase() === order.customerName.toLowerCase())
        );
        const isOpen = ratingTargetKey === itemKey;

        return (
          <div key={itemKey} className="space-y-2 border-b border-[#EFE7DC] last:border-b-0 pb-2.5 last:pb-0">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                {item.image && (
                  <img
                    src={item.image}
                    alt={item.productName}
                    className="w-10 h-10 object-contain bg-[#FFFFFF] border border-[#E3D9CA] shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <div className="text-[#181412] font-medium truncate">{item.productName}</div>
                  <div className="text-xs text-[#6F655E]">
                    {item.color}, {item.size} × {item.quantity}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className="font-mono tabular-nums text-[#181412] text-xs sm:text-sm">
                  {formatMoney(item.unitPrice * item.quantity, state.storeSettings)}
                </span>

                {existingRating ? (
                  <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-[#731014]">
                    <Star className="w-3.5 h-3.5 fill-current" />
                    <span>Rated {existingRating.rating}/5</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setRatingTargetKey(isOpen ? null : itemKey);
                      setStars(5);
                      setTitle('');
                      setComment('');
                    }}
                    className="px-3 py-1 rounded-full border border-[#181412] hover:bg-[#181412] hover:text-[#FAF7F2] text-[11px] font-semibold text-[#181412] transition-colors cursor-pointer"
                  >
                    {isOpen ? 'Cancel' : 'Rate Item'}
                  </button>
                )}
              </div>
            </div>

            {isOpen && !existingRating && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!comment.trim()) return;
                  submitReview({
                    productId: item.productId,
                    customerName: order.customerName,
                    rating: stars,
                    title: title.trim() || `${stars}-Star Verified Purchase`,
                    comment: comment.trim(),
                    verifiedPurchase: true,
                    orderNumber: order.orderNumber,
                  });
                  setRatingTargetKey(null);
                }}
                className="bg-[#FAF7F2] border border-[#DED3C4] rounded-xl p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#181412]">
                    Rate your purchased item
                  </span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setStars(val)}
                        aria-label={`Rate ${val} stars`}
                        className="p-0.5 text-[#731014] cursor-pointer"
                      >
                        <Star
                          className={`w-4 h-4 ${val <= stars ? 'fill-current' : 'text-[#C9BEB0]'}`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Headline (e.g. Great quality and fast delivery)"
                  className="w-full px-3 py-1.5 bg-[#FFFFFF] border border-[#DED3C4] text-xs focus:border-[#731014] focus:outline-hidden"
                />
                <textarea
                  rows={2}
                  required
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share how this item looks and performs..."
                  className="w-full px-3 py-1.5 bg-[#FFFFFF] border border-[#DED3C4] text-xs focus:border-[#731014] focus:outline-hidden"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-full bg-[#731014] hover:bg-[#5B0B0E] text-[#FAF7F2] text-xs font-semibold cursor-pointer"
                  >
                    Submit Verified Rating
                  </button>
                </div>
              </form>
            )}
          </div>
        );
      })}
    </div>
  );
};

export const AccountView: React.FC<AccountViewProps> = ({ onTrackOrder }) => {
  const {
    state,
    currentCustomer,
    registerCustomer,
    loginCustomer,
    logoutCustomer,
    updateCustomerProfile,
  } = useNuhaStore();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('selamawit@example.com');
  const [password, setPassword] = useState('NuhaClient2026!');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Addis Ababa');
  const [error, setError] = useState('');

  const [profileSaved, setProfileSaved] = useState(false);
  const [editName, setEditName] = useState(currentCustomer?.fullName || '');
  const [editPhone, setEditPhone] = useState(currentCustomer?.phone || '');
  const [editAddress, setEditAddress] = useState(currentCustomer?.defaultAddress || '');
  const [editCity, setEditCity] = useState(currentCustomer?.city || '');

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (mode === 'login') {
      const res = await loginCustomer(email, password);
      if (!res.ok) setError(res.error || 'Sign in failed.');
    } else {
      const res = await registerCustomer({
        fullName,
        email,
        phone,
        password,
        defaultAddress: address,
        city,
      });
      if (!res.ok) setError(res.error || 'Registration failed.');
    }
  };

  if (!currentCustomer) {
    return (
      <div className="max-w-lg mx-auto px-4 py-12">
        <div className="bg-[#FFFFFF] border border-[#E3D9CA] rounded-2xl p-7 sm:p-10 space-y-6">
          <div className="space-y-1 text-center">
            <span className="text-xs uppercase tracking-[0.16em] text-[#731014] font-semibold block">
              Client Portal
            </span>
            <h1 className="font-editorial text-3xl font-semibold text-[#181412]">
              {mode === 'login' ? 'Sign In to NUHA' : 'Create Client Account'}
            </h1>
          </div>

          <div className="grid grid-cols-2 border border-[#DED3C4] rounded-full overflow-hidden">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`py-2.5 text-xs uppercase tracking-wider font-semibold cursor-pointer ${
                mode === 'login' ? 'bg-[#181412] text-[#FAF7F2]' : 'text-[#463F3A]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`py-2.5 text-xs uppercase tracking-wider font-semibold cursor-pointer ${
                mode === 'register' ? 'bg-[#181412] text-[#FAF7F2]' : 'text-[#463F3A]'
              }`}
            >
              Register
            </button>
          </div>

          {error && (
            <div className="p-3 bg-[#731014]/10 border border-[#731014]/30 text-xs text-[#731014]">
              {error}
            </div>
          )}

          <form onSubmit={handleAuth} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#463F3A] mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-[#DED3C4] text-sm focus:border-[#731014] focus:outline-hidden"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs uppercase tracking-wider text-[#463F3A] mb-1">
                      Phone *
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-[#DED3C4] text-sm focus:border-[#731014] focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-wider text-[#463F3A] mb-1">
                      City
                    </label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-[#DED3C4] text-sm focus:border-[#731014] focus:outline-hidden"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#463F3A] mb-1">
                    Default Delivery Address *
                  </label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-[#DED3C4] text-sm focus:border-[#731014] focus:outline-hidden"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs uppercase tracking-wider text-[#463F3A] mb-1">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-[#DED3C4] text-sm focus:border-[#731014] focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[#463F3A] mb-1">
                Password *
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-[#DED3C4] text-sm focus:border-[#731014] focus:outline-hidden"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3.5 rounded-full bg-[#181412] hover:bg-[#731014] text-[#FAF7F2] text-xs uppercase tracking-[0.14em] font-semibold transition-colors cursor-pointer"
            >
              {mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>

            {mode === 'login' && (
              <p className="text-xs text-[#6F655E] text-center">
                Sample Client: <span className="font-mono">selamawit@example.com</span> /{' '}
                <span className="font-mono">NuhaClient2026!</span>
              </p>
            )}
          </form>
        </div>
      </div>
    );
  }

  const myOrders = state.orders.filter(
    (o) =>
      o.customerId === currentCustomer.id ||
      o.customerEmail.toLowerCase() === currentCustomer.email.toLowerCase()
  );

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateCustomerProfile({
      fullName: editName || currentCustomer.fullName,
      phone: editPhone || currentCustomer.phone,
      defaultAddress: editAddress || currentCustomer.defaultAddress,
      city: editCity || currentCustomer.city,
    });
    setProfileSaved(true);
    setTimeout(() => setProfileSaved(false), 3000);
  };

  return (
    <div className="max-w-[1260px] mx-auto px-4 sm:px-8 py-10 space-y-10">
      <div className="border-b border-[#DED3C4] pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs uppercase tracking-[0.16em] text-[#731014] font-semibold block">
            Client Profile &amp; Purchases
          </span>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#181412] mt-1">
            Welcome, {currentCustomer.fullName}
          </h1>
        </div>
        <button
          type="button"
          onClick={logoutCustomer}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#DED3C4] text-xs uppercase tracking-wider font-medium text-[#463F3A] hover:text-[#731014] cursor-pointer self-start"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Profile Form */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-5 bg-[#FFFFFF] border border-[#E3D9CA] rounded-2xl p-6 sm:p-7 space-y-4"
        >
          <div className="flex items-center gap-2 border-b border-[#EFE7DC] pb-3">
            <User className="w-4 h-4 text-[#731014]" />
            <h2 className="font-editorial text-xl font-semibold text-[#181412]">Account Details</h2>
          </div>

          {profileSaved && (
            <div className="p-3 bg-[#F5EFE6] text-xs text-[#731014] font-medium">
              Profile details updated.
            </div>
          )}

          <div>
            <label className="block text-xs uppercase tracking-wider text-[#463F3A] mb-1">
              Full Name
            </label>
            <input
              type="text"
              defaultValue={currentCustomer.fullName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full px-3.5 py-2 border border-[#DED3C4] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs uppercase tracking-wider text-[#463F3A] mb-1">
              Phone
            </label>
            <input
              type="tel"
              defaultValue={currentCustomer.phone}
              onChange={(e) => setEditPhone(e.target.value)}
              className="w-full px-3.5 py-2 border border-[#DED3C4] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs uppercase tracking-wider text-[#463F3A] mb-1">
              Delivery Address
            </label>
            <input
              type="text"
              defaultValue={currentCustomer.defaultAddress}
              onChange={(e) => setEditAddress(e.target.value)}
              className="w-full px-3.5 py-2 border border-[#DED3C4] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs uppercase tracking-wider text-[#463F3A] mb-1">
              City
            </label>
            <input
              type="text"
              defaultValue={currentCustomer.city}
              onChange={(e) => setEditCity(e.target.value)}
              className="w-full px-3.5 py-2 border border-[#DED3C4] text-sm"
            />
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-full bg-[#181412] hover:bg-[#731014] text-[#FAF7F2] text-xs uppercase tracking-[0.12em] font-semibold cursor-pointer"
          >
            Save Profile
          </button>
        </form>

        {/* Order History with Buyer Item Rating */}
        <div className="lg:col-span-7 space-y-5">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-[#731014]" />
            <h2 className="font-editorial text-2xl font-semibold text-[#181412]">
              Order History &amp; Item Ratings ({myOrders.length})
            </h2>
          </div>

          {myOrders.length === 0 ? (
            <div className="bg-[#FFFFFF] border border-[#E3D9CA] rounded-2xl p-10 text-center text-sm text-[#6F655E]">
              You have not placed any orders yet.
            </div>
          ) : (
            <div className="space-y-4">
              {myOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="bg-[#FFFFFF] border border-[#E3D9CA] rounded-2xl p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE7DC] pb-3">
                    <div>
                      <span className="font-mono font-semibold text-sm text-[#181412]">
                        {ord.orderNumber}
                      </span>
                      <span className="text-xs text-[#786D65] ml-3">
                        {new Date(ord.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs uppercase tracking-wider font-semibold text-[#731014]">
                        {ord.status}
                      </span>
                      <button
                        type="button"
                        onClick={() => onTrackOrder(ord.orderNumber)}
                        className="text-xs uppercase tracking-wider underline font-semibold text-[#181412] hover:text-[#731014] cursor-pointer"
                      >
                        Track
                      </button>
                    </div>
                  </div>

                  <OrderItemsRatingList order={ord} />

                  <div className="pt-2 border-t border-[#EFE7DC] flex items-center justify-between text-sm font-semibold">
                    <span>Total ({ord.paymentMethod.toUpperCase()})</span>
                    <span className="font-mono tabular-nums text-[#181412]">
                      {formatMoney(ord.totalAmount, state.storeSettings)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface OrderTrackingViewProps {
  initialOrderNumber?: string;
}

const ORDER_STEPS: { status: OrderStatus; label: string }[] = [
  { status: 'pending', label: 'Order Placed' },
  { status: 'confirmed', label: 'Confirmed' },
  { status: 'preparing', label: 'Atelier Prep' },
  { status: 'shipped', label: 'In Transit' },
  { status: 'delivered', label: 'Delivered' },
];

export const OrderTrackingView: React.FC<OrderTrackingViewProps> = ({ initialOrderNumber }) => {
  const { state } = useNuhaStore();
  const [lookupInput, setLookupInput] = useState(
    initialOrderNumber || state.orders[0]?.orderNumber || 'NUHA-1042'
  );

  const matchedOrder = state.orders.find(
    (o) => o.orderNumber.toLowerCase() === lookupInput.trim().toLowerCase()
  );

  const currentStepIdx = matchedOrder
    ? ORDER_STEPS.findIndex((s) => s.status === matchedOrder.status)
    : -1;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 py-10 space-y-8">
      <div className="text-center space-y-2">
        <span className="text-xs uppercase tracking-[0.16em] text-[#731014] font-semibold block">
          Live Order Dispatch
        </span>
        <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#181412]">
          Track Your Order &amp; Rate Items
        </h1>
        <p className="text-sm text-[#6F655E]">
          Enter your order reference (e.g. <span className="font-mono">NUHA-1042</span>) to follow fulfillment updates or rate your purchased items.
        </p>
      </div>

      <div className="max-w-md mx-auto flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#6F655E] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={lookupInput}
            onChange={(e) => setLookupInput(e.target.value)}
            placeholder="NUHA-1042"
            className="w-full pl-10 pr-4 py-2.5 bg-[#FFFFFF] border border-[#DED3C4] rounded-full font-mono text-sm uppercase focus:border-[#731014] focus:outline-hidden"
          />
        </div>
      </div>

      {!matchedOrder ? (
        <div className="bg-[#FFFFFF] border border-[#E3D9CA] rounded-2xl p-10 text-center text-sm text-[#6F655E]">
          No order found matching <span className="font-mono font-semibold">{lookupInput}</span>.
        </div>
      ) : (
        <div className="bg-[#FFFFFF] border border-[#E3D9CA] rounded-2xl p-6 sm:p-10 space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EFE7DC] pb-5">
            <div>
              <span className="text-xs uppercase tracking-wider text-[#786D65] block">
                Order Reference
              </span>
              <h2 className="font-mono text-2xl font-bold text-[#181412]">
                {matchedOrder.orderNumber}
              </h2>
            </div>
            <div className="text-right">
              <span className="text-xs uppercase tracking-wider text-[#786D65] block">
                Current Stage
              </span>
              <span className="text-sm uppercase tracking-wider font-semibold text-[#731014]">
                {matchedOrder.status}
              </span>
            </div>
          </div>

          {matchedOrder.status !== 'cancelled' ? (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {ORDER_STEPS.map((step, idx) => {
                const done = idx <= currentStepIdx;
                return (
                  <div
                    key={step.status}
                    className={`p-3.5 border rounded-xl text-center space-y-1.5 ${
                      done
                        ? 'border-[#731014] bg-[#F5EFE6] text-[#181412]'
                        : 'border-[#E3D9CA] bg-white text-[#9B8E80]'
                    }`}
                  >
                    <CheckCircle2
                      className={`w-4 h-4 mx-auto ${done ? 'text-[#731014]' : 'text-[#DED3C4]'}`}
                    />
                    <div className="text-[11px] uppercase tracking-wider font-semibold">
                      {step.label}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-4 bg-[#731014]/10 border border-[#731014]/30 text-sm text-[#731014]">
              This order was cancelled. Contact concierge for assistance.
            </div>
          )}

          {/* Purchased Items with Direct Buyer Rating */}
          <div className="space-y-3 border-t border-[#EFE7DC] pt-5">
            <h3 className="text-xs uppercase tracking-[0.14em] font-semibold text-[#463F3A]">
              Purchased Items — Rate Your Equipment &amp; Products
            </h3>
            <OrderItemsRatingList order={matchedOrder} />
          </div>

          {/* Event Log */}
          <div className="space-y-4 border-t border-[#EFE7DC] pt-5">
            <h3 className="text-xs uppercase tracking-[0.14em] font-semibold text-[#463F3A]">
              Fulfillment Timeline
            </h3>
            <div className="space-y-3">
              {[...matchedOrder.timeline].reverse().map((ev, idx) => (
                <div
                  key={idx}
                  className="p-4 bg-[#FAF7F2] border border-[#E3D9CA] rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-sm font-semibold text-[#181412]">{ev.label}</div>
                    <div className="text-xs text-[#6F655E] mt-0.5">{ev.note}</div>
                  </div>
                  <span className="text-xs font-mono text-[#786D65] shrink-0">
                    {new Date(ev.timestamp).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
