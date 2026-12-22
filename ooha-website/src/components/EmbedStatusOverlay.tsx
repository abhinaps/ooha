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
      <Panel title="You made it through">
        <p className={styles.lead}>
          All nine blooms, gathered. Leave your email and we&apos;ll send you a reward.
        </p>
        <div className={styles.form}>
          <EmailSubscribeForm
            buttonText="Claim"
            compact
            placeholder="you@example.com"
            source="game-win"
          />
        </div>
        <button type="button" onClick={onRestart} className={styles.link}>
          Play again
        </button>
      </Panel>
    );
  }

  if (status === "paused") {
    return (
      <Panel title="Paused">
        <p className={styles.lead}>The meadow will wait.</p>
        <button type="button" onClick={onResume} className={styles.button}>
          Resume
        </button>
      </Panel>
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
