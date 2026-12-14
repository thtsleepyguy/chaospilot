import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'ChaosPilot — Autonomous Web QA & Chaos-Testing Swarm',
  description: 'Multi-agent autonomous QA swarm that scouts live web apps, injects chaos probes, triages root causes, and synthesizes Playwright regression tests.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="bg-[#070709] text-[#f2f0ec] antialiased selection:bg-[#e32222] selection:text-white">
        {children}
      </body>
    </html>
  );
}
