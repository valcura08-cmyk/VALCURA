'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

export default function CheckoutSuccessRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/checkout');
  }, [router]);

  return (
    <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center p-4">
      <div className="text-center space-y-3">
        <Loader2 className="w-7 h-7 animate-spin text-[#8C6D42] mx-auto" />
        <p className="text-xs font-mono text-[#554D45] uppercase tracking-wider">
          Redirecting to secure Razorpay checkout...
        </p>
      </div>
    </div>
  );
}
