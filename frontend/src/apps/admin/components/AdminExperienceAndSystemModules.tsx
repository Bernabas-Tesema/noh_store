import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import { useNuhaStore } from '../../../shared/store';
import { hashPassword } from '../../../shared/crypto';
import { AdminRoleId, Banner, PermissionKey } from '../../../shared/types';

export const AdminHomepageBannersView: React.FC = () => {
  const { state, updateHomepageSection, reorderHomepageSection, upsertBanner, deleteBanner } =
    useNuhaStore();
  const [newBannerTitle, setNewBannerTitle] = useState('');
  const [newBannerSub, setNewBannerSub] = useState('');
  const [newBannerPos, setNewBannerPos] = useState<'hero' | 'editorial' | 'promo'>('hero');
  const [newBannerImg, setNewBannerImg] = useState(state.mediaLibrary[0]?.url || '');

  const sortedSections = [...state.homepageSections].sort((a, b) => a.order - b.order);

  const handleAddBanner = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBannerTitle.trim()) return;
    const banner: Banner = {
      id: `ban-${Date.now()}`,
      title: newBannerTitle.trim(),
      subtitle: newBannerSub.trim() || 'Seasonal NUHA House collection.',
      eyebrow: 'NUHA CAMPAIGN',
      ctaLabel: 'Explore Collection',
      ctaTarget: 'catalog',
      image: newBannerImg || state.mediaLibrary[0]?.url || '',
      position: newBannerPos,
      active: true,
      order: state.banners.length + 1,
    };
    upsertBanner(banner);
    setNewBannerTitle('');
    setNewBannerSub('');
  };

  return (
    <div className="space-y-8">
      {/* Homepage Section Visibility & Order */}
      <div className="bg-white border border-slate-200">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Homepage Sections (Visibility & Order)
            </h3>
            <p className="text-xs text-slate-500">
              Hide or reorder any section below — the live Customer Homepage updates immediately.
            </p>
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {sortedSections.map((sec, idx) => (
            <div key={sec.id} className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-slate-400">#{idx + 1}</span>
                  <span className="font-semibold text-sm text-slate-900">{sec.label}</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => reorderHomepageSection(sec.id, 'up')}
                    className="p-1.5 border border-slate-200 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === sortedSections.length - 1}
                    onClick={() => reorderHomepageSection(sec.id, 'down')}
                    className="p-1.5 border border-slate-200 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateHomepageSection({ ...sec, visible: !sec.visible })}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 border text-xs font-semibold cursor-pointer ${
                      sec.visible
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 bg-slate-100 text-slate-500'
                    }`}
                  >
                    {sec.visible ? (
                      <Eye className="w-3.5 h-3.5" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5" />
                    )}
                    <span>{sec.visible ? 'Visible' : 'Hidden'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={sec.title}
                  onChange={(e) => updateHomepageSection({ ...sec, title: e.target.value })}
                  className="px-3 py-1.5 border border-slate-200 text-xs font-medium"
                  placeholder="Section heading"
                />
                <input
                  type="text"
                  value={sec.subtitle}
                  onChange={(e) => updateHomepageSection({ ...sec, subtitle: e.target.value })}
                  className="px-3 py-1.5 border border-slate-200 text-xs text-slate-600"
                  placeholder="Section subtitle"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Banners Manager */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleAddBanner}
          className="lg:col-span-4 bg-white border border-slate-200 p-6 space-y-4"
        >
          <h3 className="text-base font-semibold text-slate-900">Create Banner</h3>
          <input
            type="text"
            required
            value={newBannerTitle}
            onChange={(e) => setNewBannerTitle(e.target.value)}
            placeholder="Banner Headline *"
            className="w-full px-3 py-2 border border-slate-200 text-sm"
          />
          <input
            type="text"
            value={newBannerSub}
            onChange={(e) => setNewBannerSub(e.target.value)}
            placeholder="Subtitle copy"
            className="w-full px-3 py-2 border border-slate-200 text-sm"
          />
          <select
            value={newBannerPos}
            onChange={(e) => setNewBannerPos(e.target.value as 'hero' | 'editorial' | 'promo')}
            className="w-full px-3 py-2 border border-slate-200 text-sm bg-white"
          >
            <option value="hero">Hero Position</option>
            <option value="editorial">Editorial Story Position</option>
            <option value="promo">Promo Strip Position</option>
          </select>
          <select
            value={newBannerImg}
            onChange={(e) => setNewBannerImg(e.target.value)}
            className="w-full px-3 py-2 border border-slate-200 text-sm bg-white"
          >
            {state.mediaLibrary.map((m) => (
              <option key={m.id} value={m.url}>
                {m.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="w-full py-2.5 bg-[#731014] hover:bg-[#5B0B0E] text-white text-xs uppercase tracking-wider font-semibold cursor-pointer"
          >
            Save Banner
          </button>
        </form>

        <div className="lg:col-span-8 bg-white border border-slate-200 divide-y divide-slate-100">
          {state.banners.map((ban) => (
            <div key={ban.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4 flex-1">
                <img
                  src={ban.image}
                  alt={ban.title}
                  className="w-20 h-14 object-cover border border-slate-200 shrink-0"
                />
                <div className="space-y-1.5 flex-1">
                  <input
                    type="text"
                    value={ban.title}
                    onChange={(e) => upsertBanner({ ...ban, title: e.target.value })}
                    className="w-full px-2.5 py-1 border border-slate-200 text-sm font-semibold"
                  />
                  <div className="text-xs text-slate-500 uppercase tracking-wider">
                    Position: {ban.position} · CTA: {ban.ctaLabel}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => upsertBanner({ ...ban, active: !ban.active })}
                  className={`px-3 py-1 border text-xs font-semibold cursor-pointer ${
                    ban.active
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-slate-200 bg-slate-100 text-slate-500'
                  }`}
                >
                  {ban.active ? 'Active' : 'Inactive'}
                </button>
                <button
                  type="button"
                  onClick={() => deleteBanner(ban.id)}
                  className="p-1.5 text-slate-400 hover:text-rose-700 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const AdminContentNavView: React.FC = () => {
  const {
    state,
    updatePageContent,
    upsertFaq,
    deleteFaq,
    upsertNavLink,
    deleteNavLink,
    reorderNavLink,
    updateFooterConfig,
  } = useNuhaStore();

  const [newNavLabel, setNewNavLabel] = useState('');
  const [newNavTarget, setNewNavTarget] = useState('catalog');
  const [newFaqQ, setNewFaqQ] = useState('');
  const [newFaqA, setNewFaqA] = useState('');

  const sortedNav = [...state.navLinks].sort((a, b) => a.order - b.order);

  return (
    <div className="space-y-8">
      {/* Navigation & Footer Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-900">Header Navigation Links</h3>
          <div className="divide-y divide-slate-100">
            {sortedNav.map((link, idx) => (
              <div key={link.id} className="py-2.5 flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={link.label}
                  onChange={(e) => upsertNavLink({ ...link, label: e.target.value })}
                  className="px-2.5 py-1 border border-slate-200 text-xs font-medium w-36"
                />
                <span className="text-xs font-mono text-slate-400">/{link.target}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => reorderNavLink(link.id, 'up')}
                    className="p-1 border border-slate-200 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === sortedNav.length - 1}
                    onClick={() => reorderNavLink(link.id, 'down')}
                    className="p-1 border border-slate-200 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => upsertNavLink({ ...link, visible: !link.visible })}
                    className={`px-2 py-1 text-[11px] border font-semibold cursor-pointer ${
                      link.visible ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-400 border-slate-200'
                    }`}
                  >
                    {link.visible ? 'Shown' : 'Hidden'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteNavLink(link.id)}
                    className="p-1 text-slate-400 hover:text-rose-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex gap-2 pt-2">
            <input
              type="text"
              value={newNavLabel}
              onChange={(e) => setNewNavLabel(e.target.value)}
              placeholder="New Link Label"
              className="flex-1 px-3 py-1.5 border border-slate-200 text-xs"
            />
            <select
              value={newNavTarget}
              onChange={(e) => setNewNavTarget(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-200 text-xs bg-white"
            >
              <option value="catalog">Catalogue</option>
              <option value="about">About Us</option>
              <option value="contact">Contact</option>
              <option value="faq">FAQs</option>
              <option value="track">Track Order</option>
              <option value="wishlist">Wishlist</option>
            </select>
            <button
              type="button"
              onClick={() => {
                if (!newNavLabel.trim()) return;
                upsertNavLink({
                  id: `nav-${Date.now()}`,
                  label: newNavLabel.trim(),
                  target: newNavTarget,
                  visible: true,
                  order: sortedNav.length + 1,
                });
                setNewNavLabel('');
              }}
              className="px-3 py-1.5 bg-[#731014] text-white text-xs font-semibold cursor-pointer"
            >
              Add
            </button>
          </div>
        </div>

        {/* Footer Settings */}
        <div className="bg-white border border-slate-200 p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-900">Footer Configuration</h3>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Brand Statement
            </label>
            <textarea
              rows={2}
              value={state.footerConfig.brandStatement}
              onChange={(e) =>
                updateFooterConfig({ ...state.footerConfig, brandStatement: e.target.value })
              }
              className="w-full px-3 py-2 border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Copyright Text
            </label>
            <input
              type="text"
              value={state.footerConfig.copyrightText}
              onChange={(e) =>
                updateFooterConfig({ ...state.footerConfig, copyrightText: e.target.value })
              }
              className="w-full px-3 py-2 border border-slate-200 text-sm"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={state.footerConfig.showWhatsAppButton}
              onChange={(e) =>
                updateFooterConfig({
                  ...state.footerConfig,
                  showWhatsAppButton: e.target.checked,
                })
              }
              className="accent-[#731014]"
            />
            <span>Display WhatsApp Stylist Button in Footer</span>
          </label>
        </div>
      </div>

      {/* About & Contact CMS */}
      <div className="bg-white border border-slate-200 p-6 space-y-4">
        <h3 className="text-base font-semibold text-slate-900">About Us & Contact Page Content</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">About Headline</label>
            <input
              type="text"
              value={state.pageContent.aboutHeadline}
              onChange={(e) =>
                updatePageContent({ ...state.pageContent, aboutHeadline: e.target.value })
              }
              className="w-full px-3 py-2 border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Contact Address
            </label>
            <input
              type="text"
              value={state.pageContent.contactAddress}
              onChange={(e) =>
                updatePageContent({ ...state.pageContent, contactAddress: e.target.value })
              }
              className="w-full px-3 py-2 border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              About Story Body
            </label>
            <textarea
              rows={3}
              value={state.pageContent.aboutStoryBody}
              onChange={(e) =>
                updatePageContent({ ...state.pageContent, aboutStoryBody: e.target.value })
              }
              className="w-full px-3 py-2 border border-slate-200 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Ethiopia Phone / WhatsApp
              </label>
              <input
                type="text"
                value={state.pageContent.contactPhone}
                onChange={(e) =>
                  updatePageContent({ ...state.pageContent, contactPhone: e.target.value })
                }
                className="w-full px-3 py-2 border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Dubai Phone (UAE)
              </label>
              <input
                type="text"
                value={state.pageContent.dubaiPhone || ''}
                onChange={(e) =>
                  updatePageContent({ ...state.pageContent, dubaiPhone: e.target.value })
                }
                className="w-full px-3 py-2 border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Telegram Handle
              </label>
              <input
                type="text"
                value={state.pageContent.telegramHandle || ''}
                onChange={(e) =>
                  updatePageContent({ ...state.pageContent, telegramHandle: e.target.value })
                }
                className="w-full px-3 py-2 border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Contact Email
              </label>
              <input
                type="email"
                value={state.pageContent.contactEmail}
                onChange={(e) =>
                  updatePageContent({ ...state.pageContent, contactEmail: e.target.value })
                }
                className="w-full px-3 py-2 border border-slate-200 text-sm"
              />
            </div>
          </div>
        </div>
      </div>

      {/* FAQ Manager */}
      <div className="bg-white border border-slate-200 p-6 space-y-4">
        <h3 className="text-base font-semibold text-slate-900">FAQs Management</h3>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <input
            type="text"
            value={newFaqQ}
            onChange={(e) => setNewFaqQ(e.target.value)}
            placeholder="FAQ Question"
            className="md:col-span-5 px-3 py-2 border border-slate-200 text-sm"
          />
          <input
            type="text"
            value={newFaqA}
            onChange={(e) => setNewFaqA(e.target.value)}
            placeholder="FAQ Answer"
            className="md:col-span-5 px-3 py-2 border border-slate-200 text-sm"
          />
          <button
            type="button"
            onClick={() => {
              if (!newFaqQ.trim() || !newFaqA.trim()) return;
              upsertFaq({
                id: `faq-${Date.now()}`,
                question: newFaqQ.trim(),
                answer: newFaqA.trim(),
                category: 'Client Care',
                visible: true,
                order: state.faqs.length + 1,
              });
              setNewFaqQ('');
              setNewFaqA('');
            }}
            className="md:col-span-2 py-2 bg-[#731014] text-white text-xs uppercase font-semibold cursor-pointer"
          >
            Add FAQ
          </button>
        </div>

        <div className="divide-y divide-slate-100">
          {state.faqs.map((faq) => (
            <div key={faq.id} className="py-3 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-slate-900">{faq.question}</div>
                <div className="text-xs text-slate-500">{faq.answer}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => upsertFaq({ ...faq, visible: !faq.visible })}
                  className={`px-2.5 py-1 border text-xs font-semibold cursor-pointer ${
                    faq.visible ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-400 border-slate-200'
                  }`}
                >
                  {faq.visible ? 'Visible' : 'Hidden'}
                </button>
                <button
                  type="button"
                  onClick={() => deleteFaq(faq.id)}
                  className="p-1 text-slate-400 hover:text-rose-700 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const AdminSettingsAndSecurityView: React.FC = () => {
  const {
    state,
    updatePaymentSettings,
    updateDeliverySettings,
    updateStoreSettings,
    upsertAdminUser,
    toggleRolePermission,
    resetDemoStore,
  } = useNuhaStore();

  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<AdminRoleId>('store_manager');
  const [newAdminPass, setNewAdminPass] = useState('NuhaAdmin2026!');

  const allPerms: { key: PermissionKey; label: string }[] = [
    { key: 'view_analytics', label: 'Analytics' },
    { key: 'manage_catalog', label: 'Catalog/Media' },
    { key: 'manage_pricing_inventory', label: 'Pricing/Stock' },
    { key: 'manage_orders', label: 'Orders' },
    { key: 'manage_customers_reviews', label: 'Clients/Reviews' },
    { key: 'manage_content_layout', label: 'CMS/Banners' },
    { key: 'manage_settings', label: 'Store Settings' },
    { key: 'manage_admins_logs', label: 'Admins/Logs' },
  ];

  const roles: AdminRoleId[] = [
    'super_admin',
    'store_manager',
    'merchandiser',
    'order_ops',
    'content_editor',
  ];

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdminName.trim() || !newAdminEmail.trim()) return;
    const hash = await hashPassword(newAdminPass || 'NuhaAdmin2026!');
    upsertAdminUser({
      id: `adm-${Date.now()}`,
      name: newAdminName.trim(),
      email: newAdminEmail.trim().toLowerCase(),
      role: newAdminRole,
      passwordHash: hash,
      active: true,
      lastActiveAt: new Date().toISOString(),
    });
    setNewAdminName('');
    setNewAdminEmail('');
  };

  return (
    <div className="space-y-8">
      {/* Store, Payment (Chapa), & Delivery Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Store Settings */}
        <div className="bg-white border border-slate-200 p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-900">Store & Currency Settings</h3>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Store Name</label>
            <input
              type="text"
              value={state.storeSettings.storeName}
              onChange={(e) =>
                updateStoreSettings({ ...state.storeSettings, storeName: e.target.value })
              }
              className="w-full px-3 py-2 border border-slate-200 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Active Currency
              </label>
              <select
                value={state.storeSettings.currencyCode}
                onChange={(e) =>
                  updateStoreSettings({
                    ...state.storeSettings,
                    currencyCode: e.target.value as 'USD' | 'ETB',
                    currencySymbol: e.target.value === 'ETB' ? 'ETB' : '$',
                  })
                }
                className="w-full px-3 py-2 border border-slate-200 text-sm bg-white"
              >
                <option value="USD">USD ($)</option>
                <option value="ETB">ETB (Birr)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                USD → ETB Rate
              </label>
              <input
                type="number"
                value={state.storeSettings.exchangeRateEtb}
                onChange={(e) =>
                  updateStoreSettings({
                    ...state.storeSettings,
                    exchangeRateEtb: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 border border-slate-200 font-mono text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              WhatsApp Concierge Number
            </label>
            <input
              type="text"
              value={state.storeSettings.whatsappNumber}
              onChange={(e) =>
                updateStoreSettings({ ...state.storeSettings, whatsappNumber: e.target.value })
              }
              className="w-full px-3 py-2 border border-slate-200 font-mono text-sm"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={state.storeSettings.autoApproveReviews}
              onChange={(e) =>
                updateStoreSettings({
                  ...state.storeSettings,
                  autoApproveReviews: e.target.checked,
                })
              }
              className="accent-[#731014]"
            />
            <span>Auto-publish incoming customer reviews</span>
          </label>
        </div>

        {/* Chapa & Payment Settings */}
        <div className="bg-white border border-slate-200 p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-900">Chapa & Payment Settings</h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Chapa Mode</label>
              <select
                value={state.paymentSettings.chapaMode}
                onChange={(e) =>
                  updatePaymentSettings({
                    ...state.paymentSettings,
                    chapaMode: e.target.value as 'sandbox' | 'live',
                  })
                }
                className="w-full px-3 py-2 border border-slate-200 text-sm bg-white"
              >
                <option value="sandbox">Sandbox</option>
                <option value="live">Live Production</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Merchant Label
              </label>
              <input
                type="text"
                value={state.paymentSettings.chapaMerchantName}
                onChange={(e) =>
                  updatePaymentSettings({
                    ...state.paymentSettings,
                    chapaMerchantName: e.target.value,
                  })
                }
                className="w-full px-3 py-2 border border-slate-200 text-sm"
              />
            </div>
          </div>
          <div className="space-y-2 text-xs text-slate-700">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={state.paymentSettings.chapaEnabled}
                onChange={(e) =>
                  updatePaymentSettings({
                    ...state.paymentSettings,
                    chapaEnabled: e.target.checked,
                  })
                }
                className="accent-[#731014]"
              />
              <span>Enable Chapa Gateway</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={state.paymentSettings.codEnabled}
                onChange={(e) =>
                  updatePaymentSettings({
                    ...state.paymentSettings,
                    codEnabled: e.target.checked,
                  })
                }
                className="accent-[#731014]"
              />
              <span>Enable Cash on Delivery</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={state.paymentSettings.bankTransferEnabled}
                onChange={(e) =>
                  updatePaymentSettings({
                    ...state.paymentSettings,
                    bankTransferEnabled: e.target.checked,
                  })
                }
                className="accent-[#731014]"
              />
              <span>Enable Direct Bank Transfer</span>
            </label>
          </div>
        </div>

        {/* Delivery Settings */}
        <div className="bg-white border border-slate-200 p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-900">Delivery Zones & Fees</h3>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Free Shipping Threshold (USD)
            </label>
            <input
              type="number"
              value={state.deliverySettings.freeShippingThreshold}
              onChange={(e) =>
                updateDeliverySettings({
                  ...state.deliverySettings,
                  freeShippingThreshold: Number(e.target.value),
                })
              }
              className="w-full px-3 py-2 border border-slate-200 font-mono text-sm"
            />
          </div>
          <div className="space-y-2">
            {state.deliverySettings.zones.map((z, idx) => (
              <div key={z.id} className="flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-700 truncate flex-1">{z.name}</span>
                <input
                  type="number"
                  value={z.fee}
                  onChange={(e) => {
                    const nextZones = [...state.deliverySettings.zones];
                    nextZones[idx] = { ...z, fee: Number(e.target.value) };
                    updateDeliverySettings({ ...state.deliverySettings, zones: nextZones });
                  }}
                  className="w-16 px-2 py-1 border border-slate-200 font-mono"
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Admin Users & RBAC Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white border border-slate-200 p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-900">Admin Users</h3>
          <div className="divide-y divide-slate-100">
            {state.adminUsers.map((adm) => (
              <div key={adm.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-semibold text-slate-900">{adm.name}</div>
                  <div className="text-slate-500 font-mono">
                    {adm.email} · {adm.role}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => upsertAdminUser({ ...adm, active: !adm.active })}
                  className={`px-2.5 py-1 border font-semibold cursor-pointer ${
                    adm.active ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-400 border-slate-200'
                  }`}
                >
                  {adm.active ? 'Active' : 'Disabled'}
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddAdmin} className="space-y-2.5 pt-3 border-t border-slate-100">
            <span className="text-xs font-semibold text-slate-700 block">Add Admin Member</span>
            <input
              type="text"
              required
              value={newAdminName}
              onChange={(e) => setNewAdminName(e.target.value)}
              placeholder="Full Name"
              className="w-full px-3 py-1.5 border border-slate-200 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="email"
                required
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                placeholder="Email"
                className="px-3 py-1.5 border border-slate-200 text-xs"
              />
              <select
                value={newAdminRole}
                onChange={(e) => setNewAdminRole(e.target.value as AdminRoleId)}
                className="px-2 py-1.5 border border-slate-200 text-xs bg-white"
              >
                {roles.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="password"
              value={newAdminPass}
              onChange={(e) => setNewAdminPass(e.target.value)}
              placeholder="Initial Password"
              className="w-full px-3 py-1.5 border border-slate-200 text-xs"
            />
            <button
              type="submit"
              className="w-full py-2 bg-[#731014] text-white text-xs uppercase font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Admin User</span>
            </button>
          </form>
        </div>

        {/* Role Permissions Matrix */}
        <div className="lg:col-span-7 bg-white border border-slate-200 p-6 space-y-4 overflow-x-auto">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">
              Role-Based Permissions Matrix
            </h3>
            <button
              type="button"
              onClick={resetDemoStore}
              className="px-3 py-1.5 border border-slate-200 text-xs text-slate-600 hover:text-rose-700 cursor-pointer"
            >
              Reset Seed Data
            </button>
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase">
                <th className="py-2 pr-3">Permission</th>
                {roles.map((r) => (
                  <th key={r} className="py-2 px-2 text-center">
                    {r.replace('_', ' ')}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {allPerms.map((p) => (
                <tr key={p.key}>
                  <td className="py-2.5 pr-3 font-medium text-slate-800">{p.label}</td>
                  {roles.map((r) => {
                    const enabled = (state.rolePermissions[r] || []).includes(p.key);
                    return (
                      <td key={r} className="py-2.5 px-2 text-center">
                        <input
                          type="checkbox"
                          checked={enabled}
                          disabled={r === 'super_admin' && p.key === 'manage_admins_logs'}
                          onChange={() => toggleRolePermission(r, p.key)}
                          className="accent-[#731014] cursor-pointer"
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Activity Logs */}
      <div className="bg-white border border-slate-200 overflow-x-auto">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-base font-semibold text-slate-900">
            Security & Activity Audit Logs ({state.activityLogs.length})
          </h3>
        </div>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
              <th className="py-3 px-5">Timestamp</th>
              <th className="py-3 px-4">Actor</th>
              <th className="py-3 px-4">Role</th>
              <th className="py-3 px-4">Action</th>
              <th className="py-3 px-5">Target</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {state.activityLogs.slice(0, 25).map((log) => (
              <tr key={log.id}>
                <td className="py-2.5 px-5 font-mono text-slate-500">
                  {new Date(log.timestamp).toLocaleString()}
                </td>
                <td className="py-2.5 px-4 font-semibold text-slate-800">{log.actorName}</td>
                <td className="py-2.5 px-4 font-mono text-slate-500">{log.actorRole}</td>
                <td className="py-2.5 px-4 text-slate-800">{log.action}</td>
                <td className="py-2.5 px-5 text-slate-600">
                  {log.entityType}: {log.entityLabel}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
