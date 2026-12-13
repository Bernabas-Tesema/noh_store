import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Mail, MapPin, MessageCircle, Phone, Send } from 'lucide-react';
import { useNuhaStore } from '../../../shared/store';

export const AboutView: React.FC = () => {
  const { state } = useNuhaStore();
  const { pageContent, banners, categories, products, storeSettings } = state;
  const editorialImg =
    banners.find((b) => b.position === 'editorial')?.image ||
    '/src/assets/images/nuha_about_founder_portrait_clean.jpg';

  const showcaseCategories = categories
    .filter((c) => c.published)
    .sort((a, b) => a.order - b.order)
    .slice(0, 6);

  return (
    <div className="max-w-[1320px] mx-auto px-3 sm:px-6 lg:px-8 py-8 sm:py-14 space-y-10 sm:space-y-14">
      {/* Editorial Story Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center bg-[#FFFFFF] border border-[#E3D9CA] rounded-2xl overflow-hidden">
        <div className="lg:col-span-5 h-[260px] sm:h-[320px] lg:h-[360px] bg-[#FAF7F2] flex items-center justify-center overflow-hidden">
          <img
            src={editorialImg}
            alt={pageContent.aboutHeadline}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-[center_22%]"
          />
        </div>
        <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center space-y-4">
          <span className="text-xs uppercase tracking-[0.18em] text-[#731014] font-semibold">
            {pageContent.aboutEyebrow || 'ABOUT NUHA STORE'}
          </span>
          <h1 className="font-editorial text-2xl sm:text-4xl font-semibold text-[#181412] leading-tight">
            {pageContent.aboutHeadline}
          </h1>
          <p className="text-sm sm:text-base text-[#463F3A] leading-relaxed">{pageContent.aboutIntro}</p>
          <p className="text-sm text-[#6F655E] leading-relaxed">{pageContent.aboutStoryBody}</p>
          <div className="pt-2 flex flex-wrap gap-3 text-xs text-[#6F655E]">
            <span className="px-3 py-1 rounded-full bg-[#FAF7F2] border border-[#E3D9CA]">
              Direct Imports from China &amp; Dubai
            </span>
            <span className="px-3 py-1 rounded-full bg-[#FAF7F2] border border-[#E3D9CA]">
              100% Authentic Products
            </span>
            <span className="px-3 py-1 rounded-full bg-[#FAF7F2] border border-[#E3D9CA]">
              Addis Ababa &amp; Nationwide Delivery
            </span>
          </div>
        </div>
      </div>

      {/* Store Highlights Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {pageContent.aboutPillars.map((pillar) => (
          <div
            key={pillar.id}
            className="bg-[#FFFFFF] border border-[#E3D9CA] rounded-2xl p-6 space-y-2"
          >
            <h3 className="font-editorial text-xl font-semibold text-[#181412]">
              {pillar.title}
            </h3>
            <p className="text-sm text-[#6F655E] leading-relaxed">{pillar.detail}</p>
          </div>
        ))}
      </div>

      {/* Signature Category Visual Cards */}
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <span className="text-xs uppercase tracking-[0.16em] text-[#731014] font-semibold block">
              Curated Categories
            </span>
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#181412]">
              What We Bring From China &amp; Dubai
            </h2>
          </div>
          <span className="text-xs font-mono text-[#6F655E]">
            Priced in {storeSettings.currencyCode} &amp; USD ($)
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          {showcaseCategories.map((cat) => {
            const count = products.filter((p) => p.published && p.categoryId === cat.id).length;
            return (
              <div
                key={cat.id}
                className="bg-[#FFFFFF] border border-[#E3D9CA] rounded-xl overflow-hidden flex flex-col"
              >
                <div className="aspect-square bg-[#FFFFFF] border-b border-[#EFE7DC] p-3">
                  <img
                    src={cat.image}
                    alt={cat.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="p-3.5 space-y-1 flex-1 flex flex-col justify-between">
                  <div className="text-xs font-semibold text-[#181412]">{cat.name}</div>
                  <div className="text-[11px] text-[#6F655E] line-clamp-2">{cat.collectionTag}</div>
                  <div className="text-[10px] font-mono text-[#731014] font-semibold pt-1">
                    {count} curated items
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Direct Branches & Channels Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
        <div className="bg-[#FFFFFF] border border-[#E3D9CA] rounded-2xl p-6 space-y-2">
          <div className="text-xs uppercase tracking-[0.12em] font-semibold text-[#731014]">
            Addis Ababa Desk
          </div>
          <div className="font-editorial text-2xl font-semibold text-[#181412]">
            {pageContent.contactPhone}
          </div>
          <p className="text-xs text-[#6F655E]">
            WhatsApp &amp; direct calls · {pageContent.contactHours}
          </p>
        </div>

        <div className="bg-[#FFFFFF] border border-[#E3D9CA] rounded-2xl p-6 space-y-2">
          <div className="text-xs uppercase tracking-[0.12em] font-semibold text-[#731014]">
            Dubai Sourcing Office
          </div>
          <div className="font-editorial text-2xl font-semibold text-[#181412]">
            {pageContent.dubaiPhone || '+971 55 630 1753'}
          </div>
          <p className="text-xs text-[#6F655E]">
            Authentic UAE perfumes, cosmetics &amp; fashion sourcing
          </p>
        </div>

        <div className="bg-[#181412] text-[#FAF7F2] rounded-2xl p-6 space-y-2">
          <div className="text-xs uppercase tracking-[0.12em] font-semibold text-[#E6D5C3]">
            Telegram Channel
          </div>
          <div className="font-editorial text-2xl font-semibold">
            {pageContent.telegramHandle || 'chuye@121'}
          </div>
          <p className="text-xs text-[#BDB3A8]">
            Shop Smart, Live Better — direct drops &amp; client support
          </p>
        </div>
      </div>
    </div>
  );
};

export const ContactView: React.FC = () => {
  const { state, submitContactMessage } = useNuhaStore();
  const { pageContent, storeSettings } = state;

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const whatsappUrl = `https://wa.me/${storeSettings.whatsappNumber.replace(
    /\D/g,
    ''
  )}?text=${encodeURIComponent(`Hello ${storeSettings.storeName} Client Concierge.`)}`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    submitContactMessage({ name, email, subject, message });
    setName('');
    setEmail('');
    setSubject('');
    setMessage('');
    setSent(true);
    setTimeout(() => setSent(false), 6000);
  };

  return (
    <div className="max-w-[1260px] mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-12">
      <div className="max-w-2xl space-y-2">
        <span className="text-xs uppercase tracking-[0.16em] text-[#731014] font-semibold block">
          Concierge & Direct Ordering
        </span>
        <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#181412]">
          {pageContent.contactHeadline}
        </h1>
        <p className="text-sm sm:text-base text-[#6F655E]">{pageContent.contactSubtitle}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#E3D9CA] p-7 sm:p-8 space-y-6">
          <div className="flex items-start gap-3.5">
            <MapPin className="w-4 h-4 text-[#731014] mt-1 shrink-0" />
            <div>
              <div className="text-xs uppercase tracking-wider text-[#786D65]">Address & Hours</div>
              <div className="text-sm font-medium text-[#181412] mt-1">
                {pageContent.contactAddress}
              </div>
              <div className="text-xs text-[#6F655E] mt-1">{pageContent.contactHours}</div>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <Phone className="w-4 h-4 text-[#731014] mt-1 shrink-0" />
            <div className="space-y-1">
              <div className="text-xs uppercase tracking-wider text-[#786D65]">
                Telephone (Ethiopia & Dubai)
              </div>
              <a
                href={`tel:${pageContent.contactPhone}`}
                className="text-sm font-mono font-medium text-[#181412] hover:text-[#731014] block"
              >
                ET: {pageContent.contactPhone}
              </a>
              {pageContent.dubaiPhone && (
                <a
                  href={`tel:${pageContent.dubaiPhone}`}
                  className="text-sm font-mono font-medium text-[#181412] hover:text-[#731014] block"
                >
                  UAE: {pageContent.dubaiPhone}
                </a>
              )}
              {pageContent.telegramHandle && (
                <div className="text-xs font-mono text-[#731014] pt-1">
                  Telegram: {pageContent.telegramHandle}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <Mail className="w-4 h-4 text-[#731014] mt-1 shrink-0" />
            <div>
              <div className="text-xs uppercase tracking-wider text-[#786D65]">Direct Email</div>
              <a
                href={`mailto:${pageContent.contactEmail}`}
                className="text-sm font-mono font-medium text-[#181412] hover:text-[#731014] block mt-1"
              >
                {pageContent.contactEmail}
              </a>
            </div>
          </div>

          <div className="pt-4 border-t border-[#EFE7DC]">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="w-full py-3 bg-[#731014] hover:bg-[#5B0B0E] text-[#FAF7F2] text-xs uppercase tracking-[0.12em] font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Chat on WhatsApp ({pageContent.contactPhone})</span>
            </a>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-[#FFFFFF] border border-[#E3D9CA] p-7 sm:p-9 space-y-5"
        >
          <h2 className="font-editorial text-2xl font-semibold text-[#181412]">
            Send an Inquiry
          </h2>

          {sent && (
            <div className="p-4 bg-[#F5EFE6] border border-[#731014]/30 text-sm text-[#731014]">
              Your inquiry has been received by our atelier team.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs uppercase tracking-wider text-[#463F3A] mb-1">
                Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-[#DED3C4] text-sm focus:border-[#731014] focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-[#463F3A] mb-1">
                Email *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-[#DED3C4] text-sm focus:border-[#731014] focus:outline-hidden"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider text-[#463F3A] mb-1">
              Subject
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Sizing guidance, private fitting, order assistance"
              className="w-full px-3.5 py-2.5 border border-[#DED3C4] text-sm focus:border-[#731014] focus:outline-hidden"
            />
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider text-[#463F3A] mb-1">
              Message *
            </label>
            <textarea
              rows={4}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-[#DED3C4] text-sm focus:border-[#731014] focus:outline-hidden"
            />
          </div>

          <button
            type="submit"
            className="px-7 py-3.5 bg-[#181412] hover:bg-[#731014] text-[#FAF7F2] text-xs uppercase tracking-[0.12em] font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Submit Inquiry</span>
          </button>
        </form>
      </div>
    </div>
  );
};

export const FaqView: React.FC = () => {
  const { state } = useNuhaStore();
  const [openId, setOpenId] = useState<string | null>(state.faqs[0]?.id || null);

  const visibleFaqs = [...state.faqs]
    .filter((f) => f.visible)
    .sort((a, b) => a.order - b.order);

  return (
    <div className="max-w-3xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-10">
      <div className="text-center space-y-2">
        <span className="text-xs uppercase tracking-[0.16em] text-[#731014] font-semibold block">
          Client Care
        </span>
        <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#181412]">
          Frequently Asked Questions
        </h1>
      </div>

      <div className="space-y-3">
        {visibleFaqs.map((faq) => {
          const isOpen = openId === faq.id;
          return (
            <div key={faq.id} className="bg-[#FFFFFF] border border-[#E3D9CA]">
              <button
                type="button"
                onClick={() => setOpenId(isOpen ? null : faq.id)}
                className="w-full px-6 py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
              >
                <div>
                  <span className="text-[11px] uppercase tracking-[0.12em] text-[#731014] font-semibold block mb-1">
                    {faq.category}
                  </span>
                  <span className="font-medium text-base text-[#181412]">{faq.question}</span>
                </div>
                {isOpen ? (
                  <ChevronUp className="w-4 h-4 text-[#6F655E] shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#6F655E] shrink-0" />
                )}
              </button>
              {isOpen && (
                <div className="px-6 pb-6 pt-1 text-sm text-[#463F3A] leading-relaxed border-t border-[#EFE7DC]">
                  {faq.answer}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
