import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'FanaPOS Web Service & AI Assistant | UCP 2 PWS',
  description:
    'Web Dashboard FanaPOS, Next.js Proxy Gateway (JWT & Rate Limiting), dan Chatbot AI OpenRouter.ai terintegrasi dengan FanaPOS REST API.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#f4f8fb] font-sans text-slate-800">{children}</body>
    </html>
  );
}
