import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PlaceOn | Campus Placement Monitor",
  description:
    "PlaceOn — Centralized campus placement monitor for IcfaiTech (IU Jaipur) students and placement coordinators.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{if(localStorage.getItem('placeon-theme')==='dark'){document.documentElement.classList.add('dark');}}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-screen bg-[#fdfeff] text-[#18162b] antialiased">
        {children}
      </body>
    </html>
  );
}
