'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { Order } from '@/lib/db';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  avatar?: string;
  provider: 'email';
  phone?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  memberSince: string;
}

interface AuthContextType {
  user: UserProfile | null;
  orders: Order[];
  isLoadingOrders: boolean;
  isAuthModalOpen: boolean;
  authModalMode: 'signin' | 'signup';
  openAuthModal: (mode?: 'signin' | 'signup') => void;
  closeAuthModal: () => void;
  loginWithEmail: (
    email: string,
    fullName: string,
    phone?: string,
    password?: string,
    mode?: 'signin' | 'signup'
  ) => Promise<UserProfile>;
  logout: () => void;
  updateProfile: (updatedData: Partial<UserProfile>) => Promise<void>;
  refreshOrders: () => Promise<void>;
  saveOrderToAccount: (order: Order) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const STORAGE_KEY = 'valcura_user_auth_session';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState<boolean>(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [authModalMode, setAuthModalMode] = useState<'signin' | 'signup'>('signin');

  const fetchOrdersForEmail = async (email: string) => {
    setIsLoadingOrders(true);
    try {
      const res = await fetch(`/api/orders/user?email=${encodeURIComponent(email)}`);
      let serverOrders: Order[] = [];
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.orders)) {
          serverOrders = data.orders;
        }
      }

      let localOrders: Order[] = [];
      try {
        const localKey = `valcura_orders_${email.toLowerCase().trim()}`;
        const localSaved = localStorage.getItem(localKey);
        if (localSaved) {
          localOrders = JSON.parse(localSaved);
        }
      } catch {
        // ignore storage errors
      }

      const orderMap = new Map<string, Order>();
      [...localOrders, ...serverOrders].forEach((ord) => {
        if (ord && ord.id) {
          orderMap.set(ord.id, ord);
        }
      });

      const merged = Array.from(orderMap.values());
      merged.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setOrders(merged);
    } catch (err) {
      console.error('Failed to fetch user orders', err);
    } finally {
      setIsLoadingOrders(false);
    }
  };

  // Restore local session immediately for instant UI, then verify server cookie without blocking initial paint
  useEffect(() => {
    let active = true;
    let hasCachedUser = false;

    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.email) {
          hasCachedUser = true;
          setUser({ ...parsed, provider: 'email' });
          fetchOrdersForEmail(parsed.email);
        }
      }
    } catch {
      // ignore storage errors
    }

    const initAuth = async () => {
      try {
        const res = await fetch('/api/auth', { method: 'GET' });
        if (res.ok) {
          const data = await res.json();
          if (active && data.authenticated && data.user?.email) {
            const serverProfile: UserProfile = {
              ...data.user,
              provider: 'email',
            };
            setUser(serverProfile);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(serverProfile));
            fetchOrdersForEmail(serverProfile.email);
            return;
          }
        }
        if (active && res.status === 401) {
          localStorage.removeItem(STORAGE_KEY);
          setUser(null);
          return;
        }
      } catch {
        // Offline / network error already fell back cleanly to cached state
      }
    };

    const delayMs = hasCachedUser ? 0 : 120;
    const timer = setTimeout(() => {
      if (active) void initAuth();
    }, delayMs);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);

  const saveSession = (profile: UserProfile) => {
    setUser(profile);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch (e) {
      console.error('Failed to save auth session', e);
    }
    fetchOrdersForEmail(profile.email);
  };

  const loginWithEmail = async (
    email: string,
    fullName: string,
    phone?: string,
    password?: string,
    mode: 'signin' | 'signup' = 'signin'
  ): Promise<UserProfile> => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = fullName.trim() || cleanEmail.split('@')[0];

    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode,
        email: cleanEmail,
        fullName: cleanName,
        phone: phone || '',
        password: password || '',
        provider: 'email',
      }),
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Authentication failed.');
    }

    const profile: UserProfile = {
      id: data.user?.id || `usr_em_${Date.now()}`,
      email: cleanEmail,
      fullName: data.user?.fullName || cleanName,
      provider: 'email',
      phone: data.user?.phone || phone || '',
      address: data.user?.address || '',
      city: data.user?.city || '',
      state: data.user?.state || '',
      pincode: data.user?.pincode || '',
      memberSince: data.user?.memberSince || 'December 2026',
    };

    saveSession(profile);
    setIsAuthModalOpen(false);
    return profile;
  };

  const logout = () => {
    setUser(null);
    setOrders([]);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      console.error('Failed to clear auth session', e);
    }
    fetch('/api/auth', { method: 'DELETE' }).catch(() => {});
  };

  const updateProfile = async (updatedData: Partial<UserProfile>) => {
    if (!user) return;
    const updated = { ...user, ...updatedData };
    setUser(updated);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {
      console.error('Failed to update auth session', e);
    }
    try {
      await fetch('/api/auth', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: updated.fullName,
          phone: updated.phone,
          address: updated.address,
          city: updated.city,
          state: updated.state,
          pincode: updated.pincode,
        }),
      });
    } catch (e) {
      console.error('Failed to sync profile to server', e);
    }
  };

  const refreshOrders = async () => {
    if (user?.email) {
      await fetchOrdersForEmail(user.email);
    }
  };

  const saveOrderToAccount = (newOrder: Order) => {
    setOrders((prev) => {
      const updated = [newOrder, ...prev.filter((o) => o.id !== newOrder.id)];
      if (user?.email) {
        try {
          const localKey = `valcura_orders_${user.email.toLowerCase().trim()}`;
          localStorage.setItem(localKey, JSON.stringify(updated));
        } catch (e) {
          console.error('Failed to save order locally', e);
        }
      }
      return updated;
    });
  };

  const openAuthModal = (mode: 'signin' | 'signup' = 'signin') => {
    setAuthModalMode(mode);
    setIsAuthModalOpen(true);
  };

  const closeAuthModal = () => {
    setIsAuthModalOpen(false);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        orders,
        isLoadingOrders,
        isAuthModalOpen,
        authModalMode,
        openAuthModal,
        closeAuthModal,
        loginWithEmail,
        logout,
        updateProfile,
        refreshOrders,
        saveOrderToAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
