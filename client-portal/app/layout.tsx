import type { Metadata } from "next";
import "./style.css";

export const metadata: Metadata = { title: "Drafts to approve", robots: { index: false } };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
