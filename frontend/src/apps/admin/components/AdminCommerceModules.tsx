import React, { useState } from 'react';
import { Check, Plus, Star, Trash2 } from 'lucide-react';
import { useNuhaStore } from '../../../shared/store';
import { formatMoney } from '../../../shared/crypto';
import { Coupon, OrderStatus } from '../../../shared/types';

export const AdminOrdersView: React.FC = () => {
  const { state, updateOrderStatus, verifyOrderPayment } = useNuhaStore();
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [statusNotes, setStatusNotes] = useState<Record<string, string>>({});

  const visibleOrders = state.orders.filter(
    (o) => filterStatus === 'all' || o.status === filterStatus
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        {['all', 'pending', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled'].map(
          (st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilterStatus(st)}
              className={`px-3.5 py-1.5 text-xs uppercase tracking-wider font-semibold border cursor-pointer ${
                filterStatus === st
                  ? 'bg-[#731014] text-white border-[#731014]'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
              }`}
            >
              {st}
            </button>
          )
        )}
      </div>

      <div className="space-y-4">
        {visibleOrders.map((ord) => (
          <div key={ord.id} className="bg-white border border-slate-200 p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-base font-bold text-slate-900">
                    {ord.orderNumber}
                  </span>
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#731014]">
                    {ord.status}
                  </span>
                  <span className="text-xs font-mono text-slate-500">
                    · {ord.paymentMethod.toUpperCase()} ({ord.paymentStatus})
                  </span>
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {ord.customerName} · {ord.customerEmail} · {ord.shippingAddress}, {ord.city}
                </div>
              </div>

              <div className="text-left md:text-right">
                <div className="font-mono text-lg font-bold tabular-nums text-slate-900">
                  {formatMoney(ord.totalAmount, state.storeSettings)}
                </div>
                {ord.chapaTxRef && (
                  <div className="text-[11px] font-mono text-slate-500">{ord.chapaTxRef}</div>
                )}
              </div>
            </div>

            <div className="space-y-1.5 text-sm">
              {ord.items.map((item, idx) => (
                <div key={idx} className="flex justify-between text-slate-700">
                  <span>
                    {item.productName} ({item.color}, {item.size}) × {item.quantity}
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatMoney(item.unitPrice * item.quantity, state.storeSettings)}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 flex-1">
                <input
                  type="text"
                  value={statusNotes[ord.id] || ''}
                  onChange={(e) => setStatusNotes({ ...statusNotes, [ord.id]: e.target.value })}
                  placeholder="Optional tracking update note for customer..."
                  className="flex-1 min-w-[220px] px-3 py-1.5 border border-slate-200 text-xs"
                />
                <select
                  value={ord.status}
                  onChange={(e) =>
                    updateOrderStatus(
                      ord.id,
                      e.target.value as OrderStatus,
                      statusNotes[ord.id] || ''
                    )
                  }
                  className="px-3 py-1.5 border border-slate-200 text-xs font-semibold bg-white cursor-pointer"
                >
                  <option value="pending">Pending</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="preparing">Atelier Preparing</option>
                  <option value="shipped">Shipped</option>
                  <option value="delivered">Delivered</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>

              {ord.paymentStatus !== 'paid' && (
                <button
                  type="button"
                  onClick={() => verifyOrderPayment(ord.id)}
                  className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Mark Payment Verified</span>
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdminCouponsView: React.FC = () => {
  const { state, upsertCoupon, deleteCoupon } = useNuhaStore();
  const [code, setCode] = useState('');
  const [type, setType] = useState<'percent' | 'fixed'>('percent');
  const [value, setValue] = useState(15);
  const [minOrder, setMinOrder] = useState(300);
  const [description, setDescription] = useState('');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    const next: Coupon = {
      id: `coup-${Date.now()}`,
      code: code.trim().toUpperCase(),
      description: description.trim() || 'Seasonal Atelier Privilege',
      type,
      value,
      minOrderAmount: minOrder,
      active: true,
      usageCount: 0,
      maxUses: 250,
      expiresAt: '2027-12-31',
    };
    upsertCoupon(next);
    setCode('');
    setDescription('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleCreate}
        className="lg:col-span-4 bg-white border border-slate-200 p-6 space-y-4"
      >
        <h3 className="text-base font-semibold text-slate-900">Create Promotion Code</h3>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Code *</label>
          <input
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="e.g. WINTER20"
            className="w-full px-3 py-2 border border-slate-200 font-mono uppercase text-sm"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Type</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as 'percent' | 'fixed')}
              className="w-full px-3 py-2 border border-slate-200 text-sm bg-white"
            >
              <option value="percent">% Percentage</option>
              <option value="fixed">$ Fixed USD</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Value</label>
            <input
              type="number"
              min={1}
              value={value}
              onChange={(e) => setValue(Number(e.target.value))}
              className="w-full px-3 py-2 border border-slate-200 font-mono text-sm"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Min Spend (USD)
          </label>
          <input
            type="number"
            min={0}
            value={minOrder}
            onChange={(e) => setMinOrder(Number(e.target.value))}
            className="w-full px-3 py-2 border border-slate-200 font-mono text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-2 border border-slate-200 text-sm"
          />
        </div>
        <button
          type="submit"
          className="w-full py-2.5 bg-[#731014] hover:bg-[#5B0B0E] text-white text-xs uppercase tracking-wider font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Publish Coupon</span>
        </button>
      </form>

      <div className="lg:col-span-8 bg-white border border-slate-200 divide-y divide-slate-100">
        {state.coupons.map((c) => (
          <div key={c.id} className="p-5 flex items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-3">
                <span className="font-mono font-bold text-slate-900">{c.code}</span>
                <span className="text-xs font-mono text-[#731014] font-semibold">
                  {c.type === 'percent' ? `${c.value}% OFF` : `$${c.value} OFF`}
                </span>
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                {c.description} · Min ${c.minOrderAmount} · Used {c.usageCount}/{c.maxUses}
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => upsertCoupon({ ...c, active: !c.active })}
                className={`px-3 py-1 border text-xs font-semibold cursor-pointer ${
                  c.active
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-slate-200 bg-slate-50 text-slate-500'
                }`}
              >
                {c.active ? 'Active' : 'Paused'}
              </button>
              <button
                type="button"
                onClick={() => deleteCoupon(c.id)}
                className="p-1.5 text-slate-400 hover:text-rose-700 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdminCustomersReviewsView: React.FC = () => {
  const { state, toggleCustomerStatus, moderateReview, deleteReview, markContactReplied } =
    useNuhaStore();

  return (
    <div className="space-y-8">
      {/* Customers Table */}
      <div className="bg-white border border-slate-200 overflow-x-auto">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-base font-semibold text-slate-900">
            Registered Client Directory ({state.customers.length})
          </h3>
        </div>
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
              <th className="py-3 px-5">Client</th>
              <th className="py-3 px-4">Location</th>
              <th className="py-3 px-4">Orders</th>
              <th className="py-3 px-4">Total Spend</th>
              <th className="py-3 px-5 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {state.customers.map((c) => {
              const custOrders = state.orders.filter(
                (o) =>
                  o.customerId === c.id || o.customerEmail.toLowerCase() === c.email.toLowerCase()
              );
              const spent = custOrders.reduce((s, o) => s + o.totalAmount, 0);
              return (
                <tr key={c.id}>
                  <td className="py-3.5 px-5">
                    <div className="font-semibold text-slate-900">{c.fullName}</div>
                    <div className="text-xs text-slate-500">
                      {c.email} · {c.phone}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-slate-600">{c.city}</td>
                  <td className="py-3.5 px-4 font-mono tabular-nums">{custOrders.length}</td>
                  <td className="py-3.5 px-4 font-mono tabular-nums font-semibold">
                    {formatMoney(spent, state.storeSettings)}
                  </td>
                  <td className="py-3.5 px-5 text-right">
                    <button
                      type="button"
                      onClick={() => toggleCustomerStatus(c.id)}
                      className={`px-3 py-1 border text-xs font-semibold cursor-pointer ${
                        c.status === 'active'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-rose-200 bg-rose-50 text-rose-700'
                      }`}
                    >
                      {c.status}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Review Moderation */}
      <div className="bg-white border border-slate-200 divide-y divide-slate-100">
        <div className="px-6 py-4">
          <h3 className="text-base font-semibold text-slate-900">
            Customer Reviews Moderation ({state.reviews.length})
          </h3>
        </div>
        {state.reviews.map((rev) => (
          <div key={rev.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm text-slate-900">{rev.title}</span>
                <span className="inline-flex items-center gap-0.5 text-[#731014] text-xs font-mono">
                  <Star className="w-3 h-3 fill-current" />
                  {rev.rating}
                </span>
                <span className="text-xs text-slate-500">· {rev.productName}</span>
              </div>
              <p className="text-xs text-slate-600">{rev.comment}</p>
              <div className="text-[11px] text-slate-400">By {rev.customerName}</div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => moderateReview(rev.id, 'approved')}
                className={`px-3 py-1 text-xs border font-semibold cursor-pointer ${
                  rev.status === 'approved'
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Approve
              </button>
              <button
                type="button"
                onClick={() => moderateReview(rev.id, 'hidden')}
                className={`px-3 py-1 text-xs border font-semibold cursor-pointer ${
                  rev.status === 'hidden'
                    ? 'bg-slate-800 text-white border-slate-800'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Hide
              </button>
              <button
                type="button"
                onClick={() => deleteReview(rev.id)}
                className="p-1.5 text-slate-400 hover:text-rose-700 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Contact Messages */}
      <div className="bg-white border border-slate-200 divide-y divide-slate-100">
        <div className="px-6 py-4">
          <h3 className="text-base font-semibold text-slate-900">
            Client Concierge Inquiries ({state.contactMessages.length})
          </h3>
        </div>
        {state.contactMessages.map((msg) => (
          <div key={msg.id} className="p-5 flex items-center justify-between gap-4">
            <div>
              <div className="font-semibold text-sm text-slate-900">
                {msg.subject} — <span className="text-slate-600 font-normal">{msg.name}</span>
              </div>
              <p className="text-xs text-slate-600 mt-1">{msg.message}</p>
              <div className="text-[11px] font-mono text-slate-400 mt-1">{msg.email}</div>
            </div>
            <button
              type="button"
              onClick={() => markContactReplied(msg.id)}
              className={`px-3 py-1 text-xs border font-semibold shrink-0 cursor-pointer ${
                msg.status === 'replied'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-amber-200 bg-amber-50 text-amber-800'
              }`}
            >
              {msg.status === 'replied' ? 'Replied' : 'Mark Replied'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
