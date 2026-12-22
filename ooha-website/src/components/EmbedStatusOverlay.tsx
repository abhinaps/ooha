import Image from "next/image";
import type { ReactNode } from "react";
import EmailSubscribeForm from "@/components/EmailSubscribeForm";
import type { GameStatusOverlayProps } from "@/components/GameStatusOverlay";
import styles from "../styles/EmbedStatusOverlay.module.scss";

export default function EmbedStatusOverlay({
  status,
  onStart,
  onRestart,
  onResume,
  touchMode = false,
}: GameStatusOverlayProps) {
  if (status === "idle") {
    return (
      <div className={`${styles.overlay} ${styles.start}`}>
        <h2 className={styles.wordmark}>WANDER</h2>
        <p className={styles.lead}>
          Gather three of each bloom. Leave the noise behind.
        </p>
        <button type="button" onClick={onStart} className={styles.button}>
          Play
        </button>
        <p className={styles.controls}>
          {touchMode ? (
            <>Tap right to jump. Hold left to duck.</>
          ) : (
            <>
              <kbd>Space</kbd> jump <kbd>↓</kbd> duck
            </>
          )}
        </p>
      </div>
    );
  }

  if (status === "won") {
    return (
      <Card title="You made it through">
        <div className={styles.blooms} aria-hidden="true">
          {["blue", "pink", "gold"].flatMap((color) =>
            [1, 2, 3].map((n) => (
              <Image
                key={`${color}${n}`}
                src={`/character/flower-${color}.svg`}
                alt=""
                width={32}
                height={32}
                unoptimized
              />
            )),
          )}
        </div>
        <p className={styles.text}>
          All nine blooms, gathered. Leave your email and we&apos;ll send you a reward.
        </p>
        <div className={styles.form}>
          <EmailSubscribeForm
            buttonText="Claim"
            compact
            placeholder="Email address"
            source="game-win"
            tone="store"
          />
        </div>
        <button type="button" onClick={onRestart} className={styles.link}>
          Play again
        </button>
      </Card>
    );
  }

  if (status === "paused") {
    return (
      <Card title="Paused" belowHud>
        <p className={styles.text}>The meadow will wait.</p>
        <button type="button" onClick={onResume} className={styles.cardButton}>
          Resume
        </button>
      </Card>
    );
  }

  return (
    <Panel title="The noise caught up">
      <p className={styles.lead}>Take a breath and try again.</p>
      <button type="button" onClick={onRestart} className={styles.button}>
        Play again
      </button>
    </Panel>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className={`${styles.overlay} ${styles.veil}`}>
      <h2 className={styles.heading}>{title}</h2>
      {children}
    </div>
  );
}

// The store's content card: square, white fading into sky blue, left-aligned.
function Card({
  title,
  belowHud = false,
  children,
}: {
  title: string;
  belowHud?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`${styles.overlay} ${styles.cardStage} ${belowHud ? styles.belowHud : ""}`}>
      <div className={styles.card}>
        <h2 className={styles.cardTitle}>{title}</h2>
        {children}
      </div>
    </div>
  );
}
