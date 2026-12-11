import React from 'react';

export default function PrivacyPolicyPage() {
  return (
    <div className="bg-white text-[#110D09] min-h-screen pb-24">
      {/* Header Banner */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-[#FAF8F5] border-b border-[#E8E2D8] text-center">
        <div className="max-w-2xl mx-auto space-y-4">
          <span className="text-xs tracking-luxury uppercase text-[#8C6D3F] font-mono">
            Privacy &amp; Trust
          </span>
          <h1 className="text-3xl sm:text-5xl font-serif tracking-wide uppercase text-[#110D09]">
            Privacy Policy
          </h1>
          <p className="text-xs sm:text-sm text-[#554D45] font-light">
            Last Updated: December 2026 • House of VALCURA (Jaipur, Rajasthan, India)
          </p>
        </div>
      </section>

      {/* Main Content Card */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-16">
        <div className="bg-white border border-[#E8E2D8] p-8 sm:p-12 space-y-8 text-xs text-[#554D45] leading-relaxed font-light shadow-sm">
          <div className="space-y-3">
            <h2 className="text-base font-serif uppercase tracking-wide text-[#8C6D3F]">
              1. Information We Collect
            </h2>
            <p>
              When you place an order on VALCURA (valcura.shop), we collect your full name, email
              address, Indian +91 contact telephone number, and postal delivery address (including PIN
              code, city, and state) solely to process your order, provide courier tracking updates,
              and deliver your fragrance securely.
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="text-base font-serif uppercase tracking-wide text-[#8C6D3F]">
              2. Payment Security &amp; Razorpay PCI-DSS Protection
            </h2>
            <p>
              All online payments are processed strictly through{' '}
              <strong className="text-[#110D09] font-medium">Razorpay</strong> (PCI-DSS Level 1
              certified gateway) over 256-bit TLS encryption. VALCURA servers never collect, view, or
              store your credit/debit card numbers, CVV, banking credentials, or UPI PINs.
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="text-base font-serif uppercase tracking-wide text-[#8C6D3F]">
              3. Fragrance Finder Privacy
            </h2>
            <p>
              Selections made in our interactive Fragrance Finder quiz (occasions, moods, notes,
              scent direction) are processed securely to generate your personal fragrance match and
              are never sold or shared for advertising profiling.
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="text-base font-serif uppercase tracking-wide text-[#8C6D3F]">
              4. Data Retention, Third Parties &amp; Contact
            </h2>
            <p>
              We do not sell, rent, or trade your personal information to third-party advertisers.
              Shipping contact details are shared strictly with authorized Indian courier partners
              to execute physical delivery. For privacy or data deletion requests, contact us at{' '}
              <a
                href="mailto:valcura08@gmail.com"
                className="text-[#110D09] font-medium underline hover:text-[#8C6D3F]"
              >
                valcura08@gmail.com
              </a>
              .
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
