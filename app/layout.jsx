import "./globals.css";

// A request-specific CSP nonce requires server rendering for each page view.
export const dynamic = "force-dynamic";

export const metadata = {
  metadataBase: new URL("https://www.projectinfiinityx.com"),
  title: "Project Infinity X | Roblox Script Hub for 25 Games",
  description:
    "Project Infinity X is a Roblox script hub with 25 supported games and one key. Choose Month, 3 Months, or Lifetime access.",
  applicationName: "Project Infinity X",
  alternates: {
    canonical: "/",
  },
  // Open Graph / Social Media Meta Tags
  openGraph: {
    title: "Project Infinity X | Roblox Script Hub for 25 Games",
    description:
      "A Roblox script hub with 25 supported games and one key. Choose Month, 3 Months, or Lifetime access.",
    url: "https://www.projectinfiinityx.com/",
    siteName: "Project Infinity X",
    images: [
      {
        url: "/image/social-preview.png",
        width: 1200,
        height: 630,
        alt: "Project Infinity X Roblox script hub — 25 supported games",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  // Twitter Card
  twitter: {
    card: "summary_large_image",
    title: "Project Infinity X | Roblox Script Hub for 25 Games",
    description:
      "A Roblox script hub with 25 supported games and one key. Choose Month, 3 Months, or Lifetime access.",
    images: ["/image/social-preview.png"],
  },
  // Additional meta tags
  icons: {
    icon: "/image/logo-x-white-square.png",
    shortcut: "/image/logo-x-white-square.png",
    apple: "/image/logo-x-white-square.png",
  },
  // Other optional tags
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
    },
  },
};

export default function RootLayout({ children }) {
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": "https://www.projectinfiinityx.com/#organization",
        name: "Project Infinity X",
        url: "https://www.projectinfiinityx.com/",
        logo: {
          "@type": "ImageObject",
          url: "https://www.projectinfiinityx.com/image/logo-x-white-square.png",
          width: 96,
          height: 96,
        },
      },
      {
        "@type": "WebSite",
        "@id": "https://www.projectinfiinityx.com/#website",
        name: "Project Infinity X",
        url: "https://www.projectinfiinityx.com/",
        publisher: { "@id": "https://www.projectinfiinityx.com/#organization" },
        inLanguage: "en",
      },
    ],
  };

  return (
    <html lang="en">
      <head>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="true" />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Inter:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
