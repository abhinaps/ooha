import type { Metadata } from "next";
import Game from "@/components/Game";
import styles from "../../styles/EmbedPage.module.scss";

export const metadata: Metadata = {
  title: "WANDER by OOHA",
  robots: { index: false },
};

// Only the game, no header, signup or footer. Loaded by shopify/wander-game.liquid.
export default function EmbedPage() {
  return (
    <main className={styles.page}>
      <Game variant="embed" />
    </main>
  );
}
