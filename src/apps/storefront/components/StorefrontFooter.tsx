import React from 'react';
import { MessageCircle, ShieldCheck } from 'lucide-react';
import { useNuhaStore } from '../../../shared/store';
import { StorefrontRoute } from './StorefrontHeader';

interface StorefrontFooterProps {
  onNavigate: (route: StorefrontRoute) => void;
  onSwitchToAdmin: () => void;
}

export const StorefrontFooter: React.FC<StorefrontFooterProps> = ({
  onNavigate,
  onSwitchToAdmin,
}) => {
  const { state } = useNuhaStore();
  const { footerConfig, storeSettings, pageContent } = state;

  const whatsappUrl = `https://wa.me/${storeSettings.whatsappNumber.replace(/\D/g, '')}?text=${encodeURIComponent(
    `Hello ${storeSettings.storeName} Atelier, I would like styling and order assistance.`
  )}`;

  return (
    <footer className="bg-[#181412] text-[#EFE7DC] border-t border-[#2E2723] mt-20">
      <div className="max-w-[1360px] mx-auto px-6 sm:px-8 py-16 grid grid-cols-1 md:grid-cols-12 gap-10">
        {/* Brand Column */}
        <div className="md:col-span-5 space-y-4">
          <div className="font-editorial text-2xl font-semibold tracking-[0.22em] text-[#FAF7F2]">
            {storeSettings.storeName}
          </div>
          <p className="text-sm text-[#BDB3A8] leading-relaxed max-w-md">
            {footerConfig.brandStatement}
          </p>
          <p className="text-xs text-[#8E837A]">
            {pageContent.contactAddress} · {pageContent.contactHours}
          </p>
          <div className="text-xs text-[#CFC6BB] space-y-1 font-mono">
            <div>Addis Ababa: {pageContent.contactPhone}</div>
            {pageContent.dubaiPhone && <div>Dubai: {pageContent.dubaiPhone}</div>}
            {pageContent.telegramHandle && <div>Telegram: {pageContent.telegramHandle}</div>}
          </div>
        </div>

        {/* Shop Column */}
        <div className="md:col-span-2 space-y-3">
          <h4 className="text-xs uppercase tracking-[0.12em] font-semibold text-[#FAF7F2]">
            Collection
          </h4>
          <ul className="space-y-2.5 text-sm text-[#BDB3A8]">
            {footerConfig.shopLinks
              .filter((l) => l.visible)
              .map((link) => (
                <li key={link.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate(link.target as StorefrontRoute)}
                    className="hover:text-[#FAF7F2] transition-colors cursor-pointer"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
          </ul>
        </div>

        {/* Client Care Column */}
        <div className="md:col-span-2 space-y-3">
          <h4 className="text-xs uppercase tracking-[0.12em] font-semibold text-[#FAF7F2]">
            Client Care
          </h4>
          <ul className="space-y-2.5 text-sm text-[#BDB3A8]">
            {footerConfig.clientCareLinks
              .filter((l) => l.visible)
              .map((link) => (
                <li key={link.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate(link.target as StorefrontRoute)}
                    className="hover:text-[#FAF7F2] transition-colors cursor-pointer"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
          </ul>
        </div>

        {/* Concierge & Admin Access */}
        <div className="md:col-span-3 space-y-4">
          <h4 className="text-xs uppercase tracking-[0.12em] font-semibold text-[#FAF7F2]">
            {footerConfig.newsletterHeadline}
          </h4>
          {footerConfig.showWhatsAppButton && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#731014] hover:bg-[#8C151A] text-[#FAF7F2] text-xs uppercase tracking-[0.08em] font-medium transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp Order Desk</span>
            </a>
          )}
          <div className="pt-2">
            <button
              type="button"
              onClick={onSwitchToAdmin}
              className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.08em] text-[#BDB3A8] hover:text-[#FAF7F2] underline underline-offset-4 transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admin Management Console</span>
            </button>
          </div>
        </div>
      </div>

      <div className="border-t border-[#2E2723] px-6 sm:px-8 pt-5 pb-20 md:pb-5">
        <div className="max-w-[1360px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#8E837A]">
          <span>{footerConfig.copyrightText}</span>
          <span>
            Currency: {storeSettings.currencyCode} · Chapa Verified Storefront
          </span>
        </div>
      </div>
    </footer>
  );
};
