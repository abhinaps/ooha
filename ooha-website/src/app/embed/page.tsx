import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import Game from "@/components/Game";
import styles from "../../styles/EmbedPage.module.scss";

// Closest Google font to the store theme's typeface.
const storeFont = Outfit({
  variable: "--font-store",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "WANDER by OOHA",
  robots: { index: false },
};

// Only the game, no header, signup or footer. Loaded by shopify/wander-game.liquid.
export default function EmbedPage() {
  return (
    <main className={`${styles.page} ${storeFont.variable}`}>
      <Game variant="embed" />
    </main>
  );
}
