import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useNuhaStore } from '../../../shared/store';
import { uploadProductImage } from '../../../shared/api';
import { formatMoney } from '../../../shared/crypto';
import { Category, Product, ProductVariation } from '../../../shared/types';

export const AdminAnalyticsView: React.FC<{ onGoToSection: (tab: string) => void }> = ({
  onGoToSection,
}) => {
  const { state } = useNuhaStore();
  const paidOrders = state.orders.filter((o) => o.paymentStatus === 'paid');
  const totalRevenue = paidOrders.reduce((sum, o) => sum + o.totalAmount, 0);
  const avgOrder = paidOrders.length > 0 ? totalRevenue / paidOrders.length : 0;
  const publishedProducts = state.products.filter((p) => p.published).length;
  const lowStockCount = state.products
    .flatMap((p) => p.variations)
    .filter((v) => v.stock <= 4).length;

  const statusCounts = useMemo(() => {
    const map: Record<string, number> = {
      pending: 0,
      confirmed: 0,
      preparing: 0,
      shipped: 0,
      delivered: 0,
    };
    state.orders.forEach((o) => {
      if (map[o.status] !== undefined) map[o.status] += 1;
    });
    return map;
  }, [state.orders]);

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="bg-white border border-slate-200 p-6 space-y-1.5">
          <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Verified Revenue
          </span>
          <div className="text-2xl font-mono font-bold tabular-nums text-slate-900">
            {formatMoney(totalRevenue, state.storeSettings)}
          </div>
          <span className="text-xs text-slate-500 block">
            Across {paidOrders.length} paid orders
          </span>
        </div>

        <div className="bg-white border border-slate-200 p-6 space-y-1.5">
          <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Average Order Value
          </span>
          <div className="text-2xl font-mono font-bold tabular-nums text-slate-900">
            {formatMoney(avgOrder, state.storeSettings)}
          </div>
          <span className="text-xs text-slate-500 block">
            {state.customers.length} registered clients
          </span>
        </div>

        <div className="bg-white border border-slate-200 p-6 space-y-1.5">
          <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Active Catalogue
          </span>
          <div className="text-2xl font-mono font-bold tabular-nums text-slate-900">
            {publishedProducts} / {state.products.length}
          </div>
          <span className="text-xs text-slate-500 block">
            {state.categories.filter((c) => c.published).length} visible categories
          </span>
        </div>

        <div className="bg-white border border-slate-200 p-6 space-y-1.5">
          <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Low Stock Variants
          </span>
          <div className="text-2xl font-mono font-bold tabular-nums text-[#731014]">
            {lowStockCount}
          </div>
          <button
            type="button"
            onClick={() => onGoToSection('inventory')}
            className="text-xs font-semibold text-[#731014] hover:underline cursor-pointer"
          >
            Review stock levels
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">Order Fulfillment Pipeline</h3>
            <button
              type="button"
              onClick={() => onGoToSection('orders')}
              className="text-xs font-semibold text-[#731014] hover:underline cursor-pointer"
            >
              Manage Orders
            </button>
          </div>
          <div className="space-y-3.5">
            {Object.entries(statusCounts).map(([status, count]) => {
              const pct =
                state.orders.length > 0 ? Math.round((count / state.orders.length) * 100) : 0;
              return (
                <div key={status} className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="uppercase tracking-wider font-medium text-slate-700">
                      {status}
                    </span>
                    <span className="font-mono tabular-nums text-slate-600">{count}</span>
                  </div>
                  <div className="h-2 bg-slate-100 overflow-hidden">
                    <div className="h-full bg-[#731014]" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">Recent Store Activity</h3>
            <button
              type="button"
              onClick={() => onGoToSection('logs')}
              className="text-xs font-semibold text-[#731014] hover:underline cursor-pointer"
            >
              Full Audit Log
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {state.activityLogs.slice(0, 5).map((log) => (
              <div key={log.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                <div>
                  <span className="font-semibold text-slate-900">{log.action}</span>
                  <span className="text-slate-500"> · {log.entityLabel}</span>
                  <div className="text-slate-400 mt-0.5">{log.actorName}</div>
                </div>
                <span className="font-mono text-slate-500 shrink-0">
                  {new Date(log.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const AdminProductsView: React.FC = () => {
  const {
    state,
    upsertProduct,
    deleteProduct,
    toggleProductPublished,
    updateProductVariationStock,
  } = useNuhaStore();
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Product | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const handleProductImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editing) return;
    setUploadError('');
    setUploadingImage(true);
    try {
      const asset = await uploadProductImage(file, 'product');
      setEditing((prev) =>
        prev
          ? {
              ...prev,
              images: [asset.url, ...prev.images.slice(1).filter((u) => u && u !== asset.url)],
            }
          : prev
      );
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to upload image.');
    } finally {
      setUploadingImage(false);
    }
  };

  const filtered = state.products.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${p.name} ${p.collection} ${p.material}`.toLowerCase().includes(q);
  });

  const openNewProduct = () => {
    setEditing({
      id: `prod-${Date.now()}`,
      name: '',
      slug: '',
      categoryId: state.categories[0]?.id || '',
      collection: 'FW26 Runway',
      material: 'Wool',
      description: '',
      craftsmanshipNotes: 'Crafted in the NUHA Atelier.',
      price: 950,
      images: [state.mediaLibrary[1]?.url || state.mediaLibrary[0]?.url || ''],
      variations: [
        {
          id: `var-${Date.now()}`,
          color: 'Obsidian Black',
          colorHex: '#181412',
          size: 'M',
          sku: `NH-${Date.now().toString().slice(-4)}`,
          priceDelta: 0,
          stock: 10,
        },
      ],
      published: true,
      featured: true,
      order: state.products.length + 1,
      createdAt: new Date().toISOString(),
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.name.trim()) return;
    const slug =
      editing.slug.trim() ||
      editing.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
    upsertProduct({ ...editing, slug });
    setEditing(null);
  };

  const addVariationRow = () => {
    if (!editing) return;
    const nextVar: ProductVariation = {
      id: `var-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      color: 'Warm Ivory',
      colorHex: '#F5EFE6',
      size: 'L',
      sku: `NH-${Math.floor(1000 + Math.random() * 8999)}`,
      priceDelta: 0,
      stock: 5,
    };
    setEditing({ ...editing, variations: [...editing.variations, nextVar] });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products, collections..."
            className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 text-sm focus:border-[#731014] focus:outline-hidden"
          />
        </div>

        <button
          type="button"
          onClick={openNewProduct}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#731014] hover:bg-[#5B0B0E] text-white text-xs uppercase tracking-wider font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Product</span>
        </button>
      </div>

      <div className="bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
              <th className="py-3.5 px-5">Garment</th>
              <th className="py-3.5 px-4">Category</th>
              <th className="py-3.5 px-4">Price</th>
              <th className="py-3.5 px-4">Total Stock</th>
              <th className="py-3.5 px-4">Visibility</th>
              <th className="py-3.5 px-5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {filtered.map((prod) => {
              const cat = state.categories.find((c) => c.id === prod.categoryId)?.name || '—';
              const totalStock = prod.variations.reduce((s, v) => s + v.stock, 0);
              return (
                <tr key={prod.id} className="hover:bg-slate-50/60">
                  <td className="py-3.5 px-5">
                    <div className="flex items-center gap-3">
                      <img
                        src={prod.images[0]}
                        alt={prod.name}
                        className="w-11 h-11 object-cover border border-slate-200 bg-slate-50 shrink-0"
                      />
                      <div>
                        <div className="font-semibold text-slate-900">{prod.name}</div>
                        <div className="text-xs text-slate-500">
                          {prod.collection} · {prod.variations.length} variants
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-slate-600">{cat}</td>
                  <td className="py-3.5 px-4 font-mono tabular-nums font-semibold text-slate-900">
                    {formatMoney(prod.price, state.storeSettings)}
                  </td>
                  <td className="py-3.5 px-4 font-mono tabular-nums text-slate-700">
                    <div className="flex items-center gap-2">
                      <span
                        className={
                          totalStock === 0
                            ? 'px-2 py-0.5 bg-rose-50 text-rose-700 border border-rose-200 font-semibold text-xs'
                            : 'font-semibold text-slate-800'
                        }
                      >
                        {totalStock === 0 ? '0 (Sold Out)' : totalStock}
                      </span>
                      {prod.variations[0] && (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              updateProductVariationStock(
                                prod.id,
                                prod.variations[0].id,
                                prod.variations[0].stock + 1
                              )
                            }
                            className="px-1.5 py-0.5 text-[10px] font-semibold border border-slate-200 hover:border-[#731014] hover:text-[#731014] bg-white cursor-pointer"
                            title="Add 1 unit to primary variant"
                          >
                            +1
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateProductVariationStock(
                                prod.id,
                                prod.variations[0].id,
                                prod.variations[0].stock + 5
                              )
                            }
                            className="px-1.5 py-0.5 text-[10px] font-semibold border border-slate-200 hover:border-[#731014] hover:text-[#731014] bg-white cursor-pointer"
                            title="Add 5 units to primary variant"
                          >
                            +5
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <button
                      type="button"
                      onClick={() => toggleProductPublished(prod.id)}
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${
                        prod.published && totalStock > 0
                          ? 'text-emerald-700'
                          : prod.published
                          ? 'text-amber-700'
                          : 'text-slate-400'
                      }`}
                    >
                      {prod.published ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      <span>
                        {!prod.published
                          ? 'Hidden'
                          : totalStock === 0
                          ? 'Auto-Hidden (0 Stock)'
                          : 'Visible on Store'}
                      </span>
                    </button>
                  </td>
                  <td className="py-3.5 px-5 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setEditing(prod)}
                      className="p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
                      aria-label="Edit product"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteProduct(prod.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-700 cursor-pointer"
                      aria-label="Delete product"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Product Editor & Variations Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSave}
            className="bg-white border border-slate-200 max-w-3xl w-full p-7 space-y-5 max-h-[90vh] overflow-y-auto shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <h3 className="text-lg font-bold text-slate-900">
                {editing.name ? `Edit: ${editing.name}` : 'Create New Product'}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="text-xs uppercase tracking-wider text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Product Name *
                </label>
                <input
                  type="text"
                  required
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 text-sm"
                />
                {editing.name.trim() &&
                  !state.products.some((p) => p.id === editing.id) &&
                  state.products.some(
                    (p) =>
                      p.name.trim().toLowerCase() === editing.name.trim().toLowerCase() &&
                      p.categoryId === editing.categoryId
                  ) && (
                    <p className="mt-1 text-[11px] font-medium text-[#731014]">
                      Matches an existing item in this category — saving adds quantity to that single listing without duplicating it.
                    </p>
                  )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Category *
                </label>
                <select
                  value={editing.categoryId}
                  onChange={(e) => setEditing({ ...editing, categoryId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 text-sm bg-white"
                >
                  {state.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Price (USD) *
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={editing.price}
                  onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-200 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Compare-At (USD)
                </label>
                <input
                  type="number"
                  min={0}
                  value={editing.compareAtPrice || ''}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      compareAtPrice: e.target.value ? Number(e.target.value) : undefined,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-200 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Collection
                </label>
                <input
                  type="text"
                  value={editing.collection}
                  onChange={(e) => setEditing({ ...editing, collection: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Material
                </label>
                <input
                  type="text"
                  value={editing.material}
                  onChange={(e) => setEditing({ ...editing, material: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Description
              </label>
              <textarea
                rows={2}
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 text-sm"
              />
            </div>

            {/* Image Upload & Selector from Media Library */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Primary Product Image (Upload file, pick from Media Library, or paste URL)
              </label>
              <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                <label className="inline-flex items-center justify-center gap-2 px-3.5 py-2 bg-[#731014] hover:bg-[#5B0B0E] text-white text-xs font-semibold cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingImage ? 'Uploading...' : 'Upload Image'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingImage}
                    onChange={handleProductImageUpload}
                    className="hidden"
                  />
                </label>
                <input
                  type="text"
                  value={editing.images[0] || ''}
                  placeholder="/media/products/... or https://..."
                  onChange={(e) =>
                    setEditing({ ...editing, images: [e.target.value, ...editing.images.slice(1)] })
                  }
                  className="flex-1 px-3 py-2 border border-slate-200 font-mono text-xs"
                />
                {editing.images[0] && (
                  <img
                    src={editing.images[0]}
                    alt="Product preview"
                    className="w-10 h-10 object-cover border border-slate-200 shrink-0 bg-slate-50"
                  />
                )}
              </div>
              {uploadError && <p className="text-xs text-[#731014]">{uploadError}</p>}
              <div className="flex gap-2 overflow-x-auto pb-1">
                {state.mediaLibrary.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setEditing({ ...editing, images: [m.url] })}
                    className={`w-14 h-14 border shrink-0 overflow-hidden cursor-pointer ${
                      editing.images[0] === m.url ? 'border-[#731014] ring-1 ring-[#731014]' : 'border-slate-200'
                    }`}
                    title={m.name}
                  >
                    <img src={m.url} alt={m.name} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>

            {/* Variations Builder */}
            <div className="space-y-2.5 border-t border-slate-200 pt-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                  Variations & Per-Variant Stock
                </span>
                <button
                  type="button"
                  onClick={addVariationRow}
                  className="text-xs font-semibold text-[#731014] hover:underline cursor-pointer"
                >
                  + Add Variation
                </button>
              </div>
              <div className="space-y-2">
                {editing.variations.map((v, idx) => (
                  <div key={v.id} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={v.color}
                      placeholder="Color"
                      onChange={(e) => {
                        const next = [...editing.variations];
                        next[idx] = { ...v, color: e.target.value };
                        setEditing({ ...editing, variations: next });
                      }}
                      className="col-span-3 px-2.5 py-1.5 border border-slate-200 text-xs"
                    />
                    <input
                      type="text"
                      value={v.colorHex}
                      placeholder="#181412"
                      onChange={(e) => {
                        const next = [...editing.variations];
                        next[idx] = { ...v, colorHex: e.target.value };
                        setEditing({ ...editing, variations: next });
                      }}
                      className="col-span-2 px-2.5 py-1.5 border border-slate-200 font-mono text-xs"
                    />
                    <input
                      type="text"
                      value={v.size}
                      placeholder="Size"
                      onChange={(e) => {
                        const next = [...editing.variations];
                        next[idx] = { ...v, size: e.target.value };
                        setEditing({ ...editing, variations: next });
                      }}
                      className="col-span-2 px-2.5 py-1.5 border border-slate-200 text-xs"
                    />
                    <input
                      type="text"
                      value={v.sku}
                      placeholder="SKU"
                      onChange={(e) => {
                        const next = [...editing.variations];
                        next[idx] = { ...v, sku: e.target.value };
                        setEditing({ ...editing, variations: next });
                      }}
                      className="col-span-2 px-2.5 py-1.5 border border-slate-200 font-mono text-xs"
                    />
                    <input
                      type="number"
                      min={0}
                      value={v.stock}
                      onChange={(e) => {
                        const next = [...editing.variations];
                        next[idx] = { ...v, stock: Number(e.target.value) };
                        setEditing({ ...editing, variations: next });
                      }}
                      className="col-span-2 px-2.5 py-1.5 border border-slate-200 font-mono text-xs"
                    />
                    <button
                      type="button"
                      disabled={editing.variations.length <= 1}
                      onClick={() =>
                        setEditing({
                          ...editing,
                          variations: editing.variations.filter((x) => x.id !== v.id),
                        })
                      }
                      className="col-span-1 text-slate-400 hover:text-rose-700 disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 pt-4">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing.published}
                  onChange={(e) => setEditing({ ...editing, published: e.target.checked })}
                  className="accent-[#731014]"
                />
                <span>Published on Customer Storefront</span>
              </label>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-4 py-2 border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#731014] hover:bg-[#5B0B0E] text-white text-xs uppercase tracking-wider font-semibold cursor-pointer"
                >
                  Save & Sync
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export const AdminPricingInventoryView: React.FC = () => {
  const { state, bulkAdjustProductPrice, updateProductVariationStock } = useNuhaStore();

  return (
    <div className="space-y-8">
      <div className="bg-white border border-slate-200 overflow-x-auto">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900">
            Live Pricing & Per-Variation Inventory Control
          </h3>
          <span className="text-xs text-slate-500">
            Updates appear immediately on the customer storefront
          </span>
        </div>
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
              <th className="py-3 px-5">Product / Variant</th>
              <th className="py-3 px-4">SKU</th>
              <th className="py-3 px-4">Base Price (USD)</th>
              <th className="py-3 px-4">Compare-At</th>
              <th className="py-3 px-5 text-right">Stock Units</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {state.products.map((prod) =>
              prod.variations.map((v, idx) => (
                <tr key={v.id} className="hover:bg-slate-50/50">
                  <td className="py-3 px-5">
                    <div className="font-medium text-slate-900">
                      {prod.name}{' '}
                      <span className="text-xs text-slate-500 font-normal">
                        ({v.color} / {v.size})
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-600">{v.sku}</td>
                  <td className="py-3 px-4">
                    {idx === 0 ? (
                      <input
                        type="number"
                        min={1}
                        value={prod.price}
                        onChange={(e) =>
                          bulkAdjustProductPrice(
                            prod.id,
                            Number(e.target.value),
                            prod.compareAtPrice
                          )
                        }
                        className="w-24 px-2.5 py-1 border border-slate-200 font-mono text-xs"
                      />
                    ) : (
                      <span className="text-xs font-mono text-slate-400">Base synced</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    {idx === 0 ? (
                      <input
                        type="number"
                        min={0}
                        placeholder="—"
                        value={prod.compareAtPrice || ''}
                        onChange={(e) =>
                          bulkAdjustProductPrice(
                            prod.id,
                            prod.price,
                            e.target.value ? Number(e.target.value) : undefined
                          )
                        }
                        className="w-24 px-2.5 py-1 border border-slate-200 font-mono text-xs"
                      />
                    ) : (
                      <span className="text-xs text-slate-300">—</span>
                    )}
                  </td>
                  <td className="py-3 px-5 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateProductVariationStock(prod.id, v.id, v.stock - 1)}
                        className="px-2 py-0.5 border border-slate-200 text-xs hover:bg-slate-100 cursor-pointer"
                      >
                        -
                      </button>
                      <span
                        className={`font-mono w-8 text-center text-xs font-semibold tabular-nums ${
                          v.stock <= 3 ? 'text-[#731014]' : 'text-slate-900'
                        }`}
                      >
                        {v.stock}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateProductVariationStock(prod.id, v.id, v.stock + 1)}
                        className="px-2 py-0.5 border border-slate-200 text-xs hover:bg-slate-100 cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminCategoriesView: React.FC = () => {
  const { state, upsertCategory, deleteCategory, reorderCategory } = useNuhaStore();
  const [name, setName] = useState('');
  const [collectionTag, setCollectionTag] = useState('Seasonal');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState(state.mediaLibrary[0]?.url || '');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const cat: Category = {
      id: `cat-${Date.now()}`,
      name: name.trim(),
      slug,
      description: description.trim() || 'Curated NUHA silhouette collection.',
      collectionTag: collectionTag.trim() || 'House Line',
      image: image || state.mediaLibrary[0]?.url || '',
      published: true,
      order: state.categories.length + 1,
    };
    upsertCategory(cat);
    setName('');
    setDescription('');
  };

  const sorted = [...state.categories].sort((a, b) => a.order - b.order);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleCreate}
        className="lg:col-span-4 bg-white border border-slate-200 p-6 space-y-4"
      >
        <h3 className="text-base font-semibold text-slate-900">Create New Category</h3>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Category Name *
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Evening Tailoring"
            className="w-full px-3 py-2 border border-slate-200 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Collection Label
          </label>
          <input
            type="text"
            value={collectionTag}
            onChange={(e) => setCollectionTag(e.target.value)}
            className="w-full px-3 py-2 border border-slate-200 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-2 border border-slate-200 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Image URL</label>
          <select
            value={image}
            onChange={(e) => setImage(e.target.value)}
            className="w-full px-3 py-2 border border-slate-200 text-sm bg-white"
          >
            {state.mediaLibrary.map((m) => (
              <option key={m.id} value={m.url}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          className="w-full py-2.5 bg-[#731014] hover:bg-[#5B0B0E] text-white text-xs uppercase tracking-wider font-semibold cursor-pointer"
        >
          Add Category
        </button>
      </form>

      <div className="lg:col-span-8 bg-white border border-slate-200 divide-y divide-slate-100">
        {sorted.map((cat, idx) => (
          <div key={cat.id} className="p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <img
                src={cat.image}
                alt={cat.name}
                className="w-12 h-12 object-cover border border-slate-200 shrink-0"
              />
              <div>
                <div className="font-semibold text-sm text-slate-900">{cat.name}</div>
                <div className="text-xs text-slate-500">
                  {cat.collectionTag} · {cat.description}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => reorderCategory(cat.id, 'up')}
                className="p-1.5 border border-slate-200 text-slate-600 disabled:opacity-30 cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={idx === sorted.length - 1}
                onClick={() => reorderCategory(cat.id, 'down')}
                className="p-1.5 border border-slate-200 text-slate-600 disabled:opacity-30 cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => upsertCategory({ ...cat, published: !cat.published })}
                className={`px-2.5 py-1 border text-xs font-semibold cursor-pointer ${
                  cat.published
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-slate-200 bg-slate-50 text-slate-500'
                }`}
              >
                {cat.published ? 'Visible' : 'Hidden'}
              </button>
              <button
                type="button"
                onClick={() => deleteCategory(cat.id)}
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

export const AdminMediaView: React.FC = () => {
  const { state, addMediaAsset, deleteMediaAsset } = useNuhaStore();
  const [name, setName] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [category, setCategory] = useState<'product' | 'banner' | 'editorial'>('product');

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        addMediaAsset({
          name: name.trim() || file.name.replace(/\.[^.]+$/, ''),
          url: reader.result,
          category,
          source: 'upload',
        });
        setName('');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUrlAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    addMediaAsset({
      name: name.trim() || 'Cloudinary Media Asset',
      url: urlInput.trim(),
      category,
      source: 'cloudinary',
    });
    setName('');
    setUrlInput('');
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 p-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Upload className="w-4 h-4 text-[#731014]" />
            <span>Upload Local Image File</span>
          </h3>
          <p className="text-xs text-slate-500">
            Cloudinary Preset: <span className="font-mono">{state.storeSettings.cloudinaryCloudName}</span> /{' '}
            <span className="font-mono">{state.storeSettings.cloudinaryUploadPreset}</span>
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Asset label"
              className="px-3 py-2 border border-slate-200 text-sm flex-1"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as 'product' | 'banner' | 'editorial')}
              className="px-3 py-2 border border-slate-200 text-sm bg-white"
            >
              <option value="product">Product</option>
              <option value="banner">Banner</option>
              <option value="editorial">Editorial</option>
            </select>
            <label className="px-4 py-2 bg-[#731014] hover:bg-[#5B0B0E] text-white text-xs uppercase tracking-wider font-semibold cursor-pointer inline-flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Choose File</span>
              <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
            </label>
          </div>
        </div>

        <form onSubmit={handleUrlAdd} className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Register Cloudinary / CDN URL</h3>
          <div className="flex gap-2">
            <input
              type="url"
              required
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://res.cloudinary.com/..."
              className="flex-1 px-3 py-2 border border-slate-200 font-mono text-xs"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-slate-900 text-white text-xs uppercase tracking-wider font-semibold cursor-pointer"
            >
              Add URL
            </button>
          </div>
        </form>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
        {state.mediaLibrary.map((asset) => (
          <div key={asset.id} className="bg-white border border-slate-200 overflow-hidden">
            <div className="aspect-square bg-slate-100 overflow-hidden">
              <img src={asset.url} alt={asset.name} className="w-full h-full object-cover" />
            </div>
            <div className="p-3 space-y-1.5">
              <div className="text-xs font-semibold text-slate-900 truncate">{asset.name}</div>
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span className="uppercase">{asset.source}</span>
                <button
                  type="button"
                  onClick={() => deleteMediaAsset(asset.id)}
                  className="text-slate-400 hover:text-rose-700 cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
