import React, { useState } from 'react';
import {
  BarChart3,
  ExternalLink,
  FolderTree,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Package,
  Settings,
  ShoppingCart,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { useNuhaStore } from '../../shared/store';
import { PermissionKey } from '../../shared/types';
import {
  AdminAnalyticsView,
  AdminCategoriesView,
  AdminMediaView,
  AdminPricingInventoryView,
  AdminProductsView,
} from './components/AdminCatalogModules';
import {
  AdminCouponsView,
  AdminCustomersReviewsView,
  AdminOrdersView,
} from './components/AdminCommerceModules';
import {
  AdminContentNavView,
  AdminHomepageBannersView,
  AdminSettingsAndSecurityView,
} from './components/AdminExperienceAndSystemModules';

type AdminTab =
  | 'analytics'
  | 'products'
  | 'categories'
  | 'inventory'
  | 'media'
  | 'orders'
  | 'coupons'
  | 'customers'
  | 'homepage'
  | 'content'
  | 'settings';

interface AdminAppProps {
  onSwitchToStorefront: () => void;
}

export const AdminApp: React.FC<AdminAppProps> = ({ onSwitchToStorefront }) => {
  const { state, adminSession, loginAdmin, switchDemoAdminRole, logoutAdmin, hasPermission } =
    useNuhaStore();

  const [activeTab, setActiveTab] = useState<AdminTab>('analytics');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Admin Login Form
  const [email, setEmail] = useState('admin@nuhastore.com');
  const [password, setPassword] = useState('NuhaAdmin2026!');
  const [authError, setAuthError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const res = await loginAdmin(email, password);
    if (!res.ok) {
      setAuthError(res.error || 'Authentication failed.');
    }
  };

  if (!adminSession) {
    return (
      <div className="min-h-screen bg-[#141210] text-[#FAF7F2] flex items-center justify-center p-5">
        <div className="bg-[#FAF7F2] text-[#181412] max-w-md w-full p-8 sm:p-10 border border-[#DED3C4] space-y-6">
          <div className="space-y-2 text-center">
            <img
              src="/nuha-logo.jpg"
              alt="NUHA STORE Logo"
              className="w-14 h-14 rounded-xl object-cover mx-auto border border-[#DED3C4] shadow-xs"
            />
            <span className="text-[11px] uppercase tracking-[0.2em] text-[#731014] font-semibold block pt-1">
              NUHA STORE · OPERATIONS CONSOLE
            </span>
            <h1 className="font-editorial text-3xl font-semibold text-[#181412]">
              Admin Sign In
            </h1>
            <p className="text-xs text-[#6F655E]">
              Protected merchandising, order fulfillment, and storefront CMS workspace.
            </p>
          </div>

          {authError && (
            <div className="p-3 bg-[#731014]/10 border border-[#731014]/30 text-xs text-[#731014]">
              {authError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs uppercase tracking-wider text-[#463F3A] mb-1">
                Admin Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-[#DED3C4] text-sm focus:border-[#731014] focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[#463F3A] mb-1">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-[#DED3C4] text-sm focus:border-[#731014] focus:outline-hidden"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3.5 bg-[#731014] hover:bg-[#5B0B0E] text-white text-xs uppercase tracking-[0.14em] font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Enter Admin Console</span>
            </button>
          </form>

          <div className="pt-4 border-t border-[#E3D9CA] space-y-2 text-xs text-[#6F655E]">
            <p className="font-mono">
              Admin: admin@nuhastore.com / NuhaAdmin2026!
            </p>
            <button
              type="button"
              onClick={onSwitchToStorefront}
              className="text-xs font-semibold text-[#731014] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Return to Customer Storefront</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navItems: {
    id: AdminTab;
    label: string;
    perm: PermissionKey;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'analytics', label: 'Analytics Overview', perm: 'view_analytics', icon: BarChart3 },
    { id: 'products', label: 'Products & Variations', perm: 'manage_catalog', icon: Package },
    { id: 'categories', label: 'Categories', perm: 'manage_catalog', icon: FolderTree },
    {
      id: 'inventory',
      label: 'Pricing & Inventory',
      perm: 'manage_pricing_inventory',
      icon: Layers,
    },
    { id: 'media', label: 'Media Library', perm: 'manage_catalog', icon: ImageIcon },
    { id: 'orders', label: 'Orders & Fulfillment', perm: 'manage_orders', icon: ShoppingCart },
    { id: 'coupons', label: 'Promotions & Coupons', perm: 'manage_pricing_inventory', icon: Tag },
    {
      id: 'customers',
      label: 'Clients & Reviews',
      perm: 'manage_customers_reviews',
      icon: Users,
    },
    {
      id: 'homepage',
      label: 'Homepage & Banners',
      perm: 'manage_content_layout',
      icon: LayoutDashboard,
    },
    {
      id: 'content',
      label: 'Pages, Nav & Footer',
      perm: 'manage_content_layout',
      icon: Layers,
    },
    {
      id: 'settings',
      label: 'Settings, RBAC & Logs',
      perm: 'manage_settings',
      icon: Settings,
    },
  ];

  const activeItem = navItems.find((n) => n.id === activeTab) || navItems[0];
  const allowedToViewActive = hasPermission(activeItem.perm);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#141210] text-slate-200 flex flex-col justify-between transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="h-16 px-6 flex items-center justify-between border-b border-white/10">
            <div className="inline-flex items-center gap-2.5">
              <img
                src="/nuha-logo.jpg"
                alt="NUHA STORE Logo"
                className="w-8 h-8 rounded-lg object-cover border border-white/15 shrink-0"
              />
              <span className="font-editorial text-lg tracking-[0.18em] font-semibold text-white">
                NUHA ADMIN
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="p-3 space-y-1 overflow-y-auto max-h-[calc(100vh-140px)]">
            {navItems.map((item) => {
              const Icon = item.icon;
              const allowed = hasPermission(item.perm);
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!allowed}
                  onClick={() => {
                    setActiveTab(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`w-full px-3.5 py-2.5 text-left text-xs font-medium flex items-center gap-3 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                    isActive
                      ? 'bg-[#731014] text-white'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-white/10 space-y-3">
          <div className="text-xs">
            <div className="font-semibold text-white truncate">{adminSession.name}</div>
            <div className="text-[11px] font-mono text-slate-400 uppercase">
              {adminSession.role.replace('_', ' ')}
            </div>
          </div>

          <button
            type="button"
            onClick={logoutAdmin}
            className="w-full py-2 px-3 bg-white/10 hover:bg-white/15 text-xs font-semibold text-white flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-5 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 text-slate-700 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-xs text-slate-500 flex items-center gap-2 truncate">
              <span>NUHA Console</span>
              <span>/</span>
              <span className="font-semibold text-slate-900 truncate">{activeItem.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <select
              aria-label="Test RBAC Role"
              value={adminSession.adminId}
              onChange={(e) => switchDemoAdminRole(e.target.value)}
              className="hidden sm:block px-2.5 py-1.5 border border-slate-200 text-xs font-medium bg-white cursor-pointer"
            >
              {state.adminUsers
                .filter((a) => a.active)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.role})
                  </option>
                ))}
            </select>

            <button
              type="button"
              onClick={onSwitchToStorefront}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#181412] hover:bg-[#731014] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>View Live Storefront</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-[1360px] w-full mx-auto">
          {!allowedToViewActive ? (
            <div className="bg-white border border-slate-200 p-10 text-center space-y-2">
              <Lock className="w-8 h-8 text-[#731014] mx-auto" />
              <h3 className="text-base font-semibold text-slate-900">
                Restricted by Role Permissions
              </h3>
              <p className="text-sm text-slate-500">
                Your active role ({adminSession.role}) does not include permission for{' '}
                {activeItem.label}.
              </p>
            </div>
          ) : (
            <>
              {activeTab === 'analytics' && (
                <AdminAnalyticsView onGoToSection={(t) => setActiveTab(t as AdminTab)} />
              )}
              {activeTab === 'products' && <AdminProductsView />}
              {activeTab === 'categories' && <AdminCategoriesView />}
              {activeTab === 'inventory' && <AdminPricingInventoryView />}
              {activeTab === 'media' && <AdminMediaView />}
              {activeTab === 'orders' && <AdminOrdersView />}
              {activeTab === 'coupons' && <AdminCouponsView />}
              {activeTab === 'customers' && <AdminCustomersReviewsView />}
              {activeTab === 'homepage' && <AdminHomepageBannersView />}
              {activeTab === 'content' && <AdminContentNavView />}
              {activeTab === 'settings' && <AdminSettingsAndSecurityView />}
            </>
          )}
        </main>
      </div>
    </div>
  );
};
