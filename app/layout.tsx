import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/archivo/wdth.css";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/fraunces";
import "./globals.css";
import Shell from "../components/Shell";

export const metadata: Metadata = { title: "The 2027 Life RPG", description: "A 66-day arc for your rituals, goals and calendar." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

/* Sets the saved theme before the first paint so the page does not flash. */
const themeScript = `try{var t=localStorage.getItem("life-rpg-2027:theme");if(t)document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
