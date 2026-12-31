import type { Metadata, Viewport } from 'next';
import './globals.css';
import { CartProvider } from '@/context/CartContext';
import { AuthProvider } from '@/context/AuthContext';
import Navbar from '@/components/Navbar';
import NewYearPookieBand from '@/components/NewYearPookieBand';
import CartDrawer from '@/components/CartDrawer';
import AuthModal from '@/components/AuthModal';
import Footer from '@/components/Footer';

export const metadata: Metadata = {
  metadataBase: new URL('https://www.valcura.shop'),
  title: 'VALCURA | A Scent for Every Side of You',
  description:
    'VALCURA is a modern fragrance house built around individuality, moods and personal expression. Discover Cacaoaveil and our flagship fragrance, Cacao Citrine.',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    url: 'https://www.valcura.shop',
    siteName: 'VALCURA',
    title: 'VALCURA | A Scent for Every Side of You',
    description:
      'Modern Indian fragrance house crafting Eau de Parfum collections built around moods and personal expression.',
  },
  icons: {
    icon: '/brand/valcura-emblem-dark.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#FAF7F2',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="scroll-smooth overflow-x-hidden">
      <head>
        <link rel="dns-prefetch" href="https://fonts.googleapis.com" />
        <link rel="dns-prefetch" href="https://fonts.gstatic.com" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Antonio:wght@400;600;700&family=Caveat:wght@400;600;700&family=Cinzel:wght@400;500;600;700;800&family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;0,700;1,400;1,600&family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-white text-[#110D09] min-h-screen flex flex-col font-sans antialiased selection:bg-[#110D09] selection:text-[#FAF7F2] overflow-x-hidden w-full max-w-full">
        <AuthProvider>
          <CartProvider>
            <Navbar />
            <CartDrawer />
            <AuthModal />
            <main className="flex-1 pt-[54px] sm:pt-[66px] overflow-x-hidden w-full max-w-full">
              <NewYearPookieBand />
              {children}
            </main>
            <Footer />
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
