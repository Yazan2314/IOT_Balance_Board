import { FakeTag } from "@/components/shared/fake-tag";
import { OneClick } from "@/components/shared/one-click";
import "./globals.css";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}<FakeTag /><OneClick /></body>
    </html>
  );
}
