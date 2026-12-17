import type { Metadata, Viewport } from "next";
import { Onest } from "next/font/google";
import "./globals.css";

// Onest поддерживает кириллицу, включая казахские буквы (cyrillic-ext).
const onest = Onest({ variable: "--font-onest", subsets: ["latin", "cyrillic", "cyrillic-ext"] });

export const metadata: Metadata = {
  title: "Дневник здоровья ребёнка",
  description: "Температура, сон, еда и лекарства ребёнка в одном месте",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f6f5f2",
};

// До отрисовки: язык из cookie и тема (ночью с 21 до 7 — тёмная, если не выбрана вручную).
const boot = `try{var d=document.documentElement,m=document.cookie.match(/(?:^|; )lang=(kk|ru)/);d.lang=m?m[1]:"ru";var t=localStorage.getItem("theme"),h=new Date().getHours();d.dataset.theme=t||(h>=21||h<7?"night":"day")}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className={`${onest.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: boot }} />
      </head>
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}
