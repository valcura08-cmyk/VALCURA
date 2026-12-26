'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { X, Mail, User, Phone, ArrowRight, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export default function AuthModal() {
  const {
    isAuthModalOpen,
    closeAuthModal,
    authModalMode,
    loginWithEmail,
  } = useAuth();

  const [mode, setMode] = useState<'signin' | 'signup'>(authModalMode || 'signin');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (isAuthModalOpen) {
      setMode(authModalMode || 'signin');
      setErrorMsg('');
      setSuccessMsg('');
    }
  }, [isAuthModalOpen, authModalMode]);

  useEffect(() => {
    if (!isAuthModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAuthModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAuthModalOpen, closeAuthModal]);

  if (!isAuthModalOpen) return null;

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!email || !email.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    if (mode === 'signup' && !fullName.trim()) {
      setErrorMsg('Please enter your full name.');
      return;
    }

    setLoading(true);
    try {
      const cleanName = fullName.trim() || email.split('@')[0];
      await loginWithEmail(email, cleanName, phone, password, mode);
      setSuccessMsg(
        mode === 'signup' ? 'Welcome to VALCURA! Account created.' : 'Signed in successfully.'
      );
      setTimeout(() => {
        closeAuthModal();
      }, 600);
    } catch (err: any) {
      setErrorMsg(err.message || 'Authentication error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-md animate-fade-in overflow-y-auto"
      onClick={closeAuthModal}
    >
      <div
        className="relative w-full max-w-md bg-[#FAF7F2] border border-[#E8DFD3] p-5 sm:p-7 shadow-2xl rounded-2xl max-h-[92vh] overflow-y-auto my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={closeAuthModal}
          className="absolute top-3.5 right-3.5 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white border border-[#D5CDC2] text-[#110D09] hover:bg-[#110D09] hover:text-[#FAF7F2] flex items-center justify-center transition-all duration-200 shadow-sm z-30 cursor-pointer group"
          title="Close dialog"
          aria-label="Close login dialog"
        >
          <X className="w-5 h-5 stroke-[2] transition-transform group-hover:rotate-90 duration-300" />
        </button>

        {/* Feedback Messages */}
        {errorMsg && (
          <div className="mb-4 bg-red-50 border border-red-200 p-3 text-xs text-red-700 flex items-center space-x-2 rounded-md animate-fade-in">
            <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="mb-4 bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800 text-center font-medium rounded-md animate-fade-in">
            {successMsg}
          </div>
        )}

        <div className="animate-fade-in space-y-4">
          {/* Brand Header */}
          <div className="text-center space-y-1 mb-2">
            <div className="relative w-7 h-7 mx-auto opacity-90">
              <Image
                src="/brand/valcura-emblem-dark.png"
                alt="VALCURA Emblem"
                fill
                sizes="28px"
                className="object-contain"
              />
            </div>
            <span className="text-[9px] font-mono uppercase tracking-[0.25em] text-[#8C6D42] font-semibold block">
              VALCURA Client Portal
            </span>
            <h2 className="text-xl font-serif uppercase tracking-wide text-[#110D09]">
              {mode === 'signin' ? 'Sign In To Account' : 'Create Account'}
            </h2>
          </div>

          {/* Mode Switch Tabs */}
          <div className="flex border-b border-[#E8DFD3] mb-3">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setErrorMsg('');
              }}
              className={`flex-1 pb-2.5 text-xs font-serif font-bold uppercase tracking-[0.18em] transition-colors border-b-2 cursor-pointer ${
                mode === 'signin'
                  ? 'border-[#110D09] text-[#110D09]'
                  : 'border-transparent text-[#110D09]/40 hover:text-[#110D09]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setErrorMsg('');
              }}
              className={`flex-1 pb-2.5 text-xs font-serif font-bold uppercase tracking-[0.18em] transition-colors border-b-2 cursor-pointer ${
                mode === 'signup'
                  ? 'border-[#110D09] text-[#110D09]'
                  : 'border-transparent text-[#110D09]/40 hover:text-[#110D09]'
              }`}
            >
              Create Account
            </button>
          </div>

          {/* Standard Email Form */}
          <form onSubmit={handleEmailSubmit} className="space-y-3">
            {mode === 'signup' && (
              <div>
                <label className="block text-[10px] font-mono uppercase tracking-wider text-[#110D09]/75 mb-1">
                  Full Name *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    placeholder="Your full name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full bg-white border border-[#D5CDC2] px-3 py-2 text-xs text-[#110D09] placeholder:text-[#110D09]/30 focus:outline-none focus:border-[#110D09] rounded-sm"
                  />
                  <User className="w-3.5 h-3.5 text-[#8C6D42] absolute right-3 top-2.5" />
                </div>
              </div>
            )}

            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-[#110D09]/75 mb-1">
                {mode === 'signup'
                  ? 'Mobile Number (For Delivery Updates)'
                  : '10-Digit Mobile (If Verifying Existing Orders)'}
              </label>
              <div className="relative">
                <input
                  type="tel"
                  placeholder="9876543210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-white border border-[#D5CDC2] px-3 py-2 text-xs text-[#110D09] placeholder:text-[#110D09]/30 focus:outline-none focus:border-[#110D09] rounded-sm"
                />
                <Phone className="w-3.5 h-3.5 text-[#8C6D42] absolute right-3 top-2.5" />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-[#110D09]/75 mb-1">
                Email Address *
              </label>
              <div className="relative">
                <input
                  type="email"
                  required
                  placeholder="your.email@domain.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-white border border-[#D5CDC2] px-3 py-2 text-xs text-[#110D09] placeholder:text-[#110D09]/30 focus:outline-none focus:border-[#110D09] rounded-sm"
                />
                <Mail className="w-3.5 h-3.5 text-[#8C6D42] absolute right-3 top-2.5" />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[10px] font-mono uppercase tracking-wider text-[#110D09]/75">
                  Password *
                </label>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg('');
                      setSuccessMsg(
                        'To reset your password, contact concierge at valcura08@gmail.com with your registered email.'
                      );
                    }}
                    className="text-[10px] text-[#8C6D42] hover:underline cursor-pointer"
                  >
                    Forgot?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="Minimum 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-white border border-[#D5CDC2] px-3 py-2 text-xs text-[#110D09] placeholder:text-[#110D09]/30 focus:outline-none focus:border-[#110D09] rounded-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2 text-[#8C6D42] hover:text-[#110D09]"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs pt-0.5">
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-3.5 h-3.5 accent-[#110D09] rounded-none"
                />
                <span className="text-[11px] text-[#110D09]/70">Save session on this device</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full btn-luxury-primary py-2.5 text-xs font-serif font-bold uppercase tracking-[0.2em] flex items-center justify-center space-x-2 shadow-sm disabled:opacity-50 rounded-sm cursor-pointer"
            >
              <span>
                {loading
                  ? 'Authenticating...'
                  : mode === 'signin'
                  ? 'Sign In To Account'
                  : 'Create Account'}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>

        {/* Dismiss Link */}
        <div className="mt-4 pt-2 text-center border-t border-[#E8DFD3]/70">
          <button
            type="button"
            onClick={closeAuthModal}
            className="text-[10px] font-mono uppercase tracking-widest text-[#110D09]/50 hover:text-[#110D09] transition-colors underline cursor-pointer"
          >
            ✕ Dismiss & Continue Browsing
          </button>
        </div>
      </div>
    </div>
  );
}
