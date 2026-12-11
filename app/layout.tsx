import type {Metadata} from 'next';
import './globals.css';
import Script from 'next/script';

export const metadata: Metadata = {
  title: 'Mapa do Degrade Sem Marca',
  applicationName: 'Mapa do Degrade Sem Marca',
  description: 'Guia visual para barbeiros entenderem pentes, alturas e transicoes no degrade.',
  icons: {
    icon: '/favicon.png',
    apple: '/favicon.png',
  },
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="pt-BR">
      <head>
        <link rel="preload" as="image" href="/image/hero/hero.webp" />
        <link rel="preload" as="image" href="/image/o-problema/problema.webp" />
        <link rel="preload" as="image" href="/image/popup-upgrade-mockup/plano-completo.webp" />

        <script src="https://mitrack.discloud.app/t.js" data-id="l-X00kYy_4iFzgBX" data-key="mtk_a8LBPrEsyfqqCuHc.czCZQ3KlfF_6dGPWl2dhlQ.C2gMsrdBxhA0Czj2ff4EASvP1IRxlGt4AoXcURqd2KdSK4UKZzpDRjDNnRMR_eUBLHFTHtnR9R_7AXuhJP4y-9INsZIRs2QdWWc" data-antiflicker="0" defer></script>

        <Script id="checkout-safety-net" strategy="beforeInteractive">
          {`
            (function () {
              document.addEventListener('click', function (event) {
                var el = event.target;
                while (el && el.tagName !== 'A') el = el.parentElement;
                if (!el) return;

                var href = el.getAttribute('href') || '';
                if (href.indexOf('pay.wiapy.com') === -1) return;

                var url = el.href;
                setTimeout(function () {
                  if (document.visibilityState === 'visible') {
                    window.location.href = url;
                  }
                }, 400);
              }, true);
            })();
          `}
        </Script>

      </head>
      <body suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
