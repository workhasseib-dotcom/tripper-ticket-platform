import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Travel OS — Staff console',
  robots: { index: false, follow: false },
};

// Locale and direction (ar → rtl) come from the session in P1 (packages/i18n); English LTR until then.
export default function RootLayout({ children }: { readonly children: ReactNode }) {
  return (
    <html lang="en" dir="ltr">
      <body>{children}</body>
    </html>
  );
}
