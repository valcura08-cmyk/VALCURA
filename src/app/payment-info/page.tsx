import React from 'react';
import Link from 'next/link';
import { ShieldCheck, Lock, Smartphone, CreditCard, Building2, Wallet } from 'lucide-react';

export const metadata = {
  title: 'Payment Information | VALCURA',
  description:
    'VALCURA payments are powered by Razorpay with 256-bit SSL encryption and PCI-DSS Level 1 security.',
};

export default function PaymentInfoPage() {
  return (
    <div className="bg-[#FAF7F2] text-[#110D09] min-h-screen pb-24">
      {/* Header Banner */}
      <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 bg-[#F4ECE1] border-b border-[#E8DFD3] text-center">
        <div className="max-w-2xl mx-auto space-y-3">
          <span className="text-[11px] tracking-luxury uppercase text-[#8C6D42] font-mono font-bold block">
            Powered by Razorpay
          </span>
          <h1 className="text-3xl sm:text-5xl font-serif font-bold tracking-wide uppercase text-[#110D09]">
            Payment Information
          </h1>
          <p className="text-xs sm:text-sm text-[#554D45] font-light">
            Bank-grade payment security across UPI, Cards, NetBanking, and Wallets
          </p>
        </div>
      </section>

      {/* Main Content Card */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-12">
        <div className="bg-white border border-[#E8DFD3] rounded-2xl p-7 sm:p-10 space-y-8 text-xs text-[#554D45] leading-relaxed font-light shadow-sm">
          <div className="space-y-3">
            <h2 className="text-base font-serif font-bold uppercase tracking-wide text-[#8C6D42]">
              Supported Payment Methods (via Razorpay)
            </h2>
            <p>
              VALCURA checkout is powered exclusively by <strong>Razorpay</strong>, supporting all major Indian payment instruments in one seamless window:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 font-mono text-[11px] text-[#110D09]">
              <div className="p-3 bg-[#FAF8F5] border border-[#E8DFD3] rounded-xl flex items-center gap-2.5">
                <Smartphone className="w-4 h-4 text-[#8C6D42] shrink-0" />
                <span>UPI &amp; QR (GPay, PhonePe, Paytm, BHIM)</span>
              </div>
              <div className="p-3 bg-[#FAF8F5] border border-[#E8DFD3] rounded-xl flex items-center gap-2.5">
                <CreditCard className="w-4 h-4 text-[#8C6D42] shrink-0" />
                <span>Cards (Visa, Mastercard, RuPay, Amex)</span>
              </div>
              <div className="p-3 bg-[#FAF8F5] border border-[#E8DFD3] rounded-xl flex items-center gap-2.5">
                <Building2 className="w-4 h-4 text-[#8C6D42] shrink-0" />
                <span>NetBanking (50+ Indian Banks)</span>
              </div>
              <div className="p-3 bg-[#FAF8F5] border border-[#E8DFD3] rounded-xl flex items-center gap-2.5">
                <Wallet className="w-4 h-4 text-[#8C6D42] shrink-0" />
                <span>Wallets, Pay Later &amp; EMI</span>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-base font-serif font-bold uppercase tracking-wide text-[#8C6D42]">
              Pricing &amp; Order Protection
            </h2>
            <div className="p-4 bg-[#FAF8F5] border border-[#E8DFD3] rounded-xl space-y-1.5 font-mono text-[11px] text-[#110D09]">
              <p className="text-[#8C6D42] font-bold">Standard Retail MRP: ₹599 / 50 ML bottle</p>
              <p>• Launch / Pre-Order Privilege Rate: ₹399 / bottle (Save ₹200)</p>
              <p>• Complimentary insured Pan-India courier shipping</p>
              <p>• Free cancellation within 24 hours via concierge with 100% refund</p>
              <p>• 100% replacement or refund for transit damage reported within 24 hours</p>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-base font-serif font-bold uppercase tracking-wide text-[#8C6D42]">
              Cryptographic Security &amp; PCI-DSS Compliance
            </h2>
            <div className="flex items-start gap-3 p-4 bg-emerald-50/60 border border-emerald-200 rounded-xl text-emerald-950">
              <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-medium">
                  Every payment is protected by 256-bit TLS encryption, PCI-DSS Level 1 Razorpay infrastructure, and server-side HMAC-SHA256 signature verification.
                </p>
                <p className="text-[11px] text-emerald-800">
                  VALCURA servers never store or touch your card numbers, CVV, or UPI PINs.
                </p>
              </div>
            </div>
          </div>

          <div className="pt-2 flex justify-center">
            <Link href="/checkout" className="btn-luxury-primary text-xs flex items-center gap-2">
              <Lock className="w-3.5 h-3.5" />
              <span>Proceed to Secure Checkout</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
