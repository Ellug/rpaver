import type { Metadata } from "next";
import "./globals.css";
import Navbar from "@/components/Navbar";
import { AuthProvider } from "@/contexts/AuthContext";
import { YearProvider } from "@/contexts/YearContext";

export const metadata: Metadata = {
  title: "RPAVER",
  description: "Welcom Spawner",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="antialiased">
        <AuthProvider>
          <YearProvider>
            <Navbar />
            <div className="mt-16">{children}</div>
          </YearProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
