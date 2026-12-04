import type { Metadata } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { getContent, LOGO_URL, siteUrl } from "@/lib/site";

const font = Be_Vietnam_Pro({ variable: "--font-be-vietnam", subsets: ["latin", "vietnamese"], weight: ["400", "500", "600", "700"] });

export async function generateMetadata(): Promise<Metadata> {
  const c = await getContent();
  const description = c.hero_subtitle || `${c.school_name} · ${c.address}`;
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: c.school_name, template: `%s · ${c.school_name}` },
    description,
    icons: { icon: LOGO_URL },
    openGraph: { siteName: c.school_name, locale: "vi_VN", type: "website", images: c.hero_image ? [c.hero_image] : [LOGO_URL] },
  };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const c = await getContent();
  return (
    <html lang="vi">
      <body className={`${font.variable} flex min-h-screen flex-col font-sans antialiased`}>
        <Header c={c} />
        <main className="flex-1">{children}</main>
        <Footer c={c} />
      </body>
    </html>
  );
}
