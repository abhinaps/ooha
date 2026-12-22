import Image from "next/image";
import type { ReactNode } from "react";
import EmailSubscribeForm from "@/components/EmailSubscribeForm";
import type { GameStatusOverlayProps } from "@/components/GameStatusOverlay";
import { FLOWER_QUOTA } from "@/game/constants";
import type { FlowerColor, FlowerTally } from "@/types/game";
import styles from "../styles/EmbedStatusOverlay.module.scss";

const BLOOMS: FlowerColor[] = ["blue", "pink", "gold"];

const gathered = (tally: FlowerTally, color: FlowerColor) =>
  Math.min(tally[color], FLOWER_QUOTA);

export default function EmbedStatusOverlay({
  status,
  onStart,
  onRestart,
  onResume,
  touchMode = false,
  tally = { blue: 0, pink: 0, gold: 0 },
}: GameStatusOverlayProps) {
  if (status === "idle") {
    return (
      <div className={`${styles.overlay} ${styles.start}`}>
        <div className={styles.startLayout}>
          <div className={styles.intro}>
            <h2 className={styles.wordmark}>WANDER</h2>
            <p className={styles.lead}>
              Run through The Meadow, gather the blooms, and leave the noise behind.
            </p>
          </div>
          <div className={styles.startActions}>
            <button type="button" onClick={onStart} className={styles.button}>
              Play
            </button>
            <Controls touchMode={touchMode} />
          </div>
          <div className={styles.rules}>
            <Rule
              icons={["ghost-angry", "ghost-cyclops"]}
              title="The ghosts are the noise."
              text="Jump the low ones, duck the high ones."
            />
            <Rule
              icons={["flower-blue", "flower-pink", "flower-gold"]}
              title="Gather three of each bloom."
              text="Blue, red, and white."
            />
            <Rule
              icons={["heart-full", "heart-full", "heart-full"]}
              title="You have three hearts."
              text="Each ghost takes one."
            />
            <p className={styles.goal}>Collect all nine blooms and you&apos;re through.</p>
          </div>
        </div>
      </div>
    );
  }

  if (status === "won") {
    return (
      <Card title="You made it through">
        <p className={styles.text}>
          You left the noise behind and wandered The Meadow. Leave your email and
          we&apos;ll send you a reward.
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
    const left = BLOOMS.reduce(
      (total, color) => total + FLOWER_QUOTA - gathered(tally, color),
      0,
    );

    return (
      <Card title="Paused" centered>
        <p className={styles.text}>
          {`The meadow will wait. ${left} more ${left === 1 ? "bloom" : "blooms"} and you're through.`}
        </p>
        <Controls touchMode={touchMode} />
        <div className={styles.cardActions}>
          <button type="button" onClick={onResume} className={styles.cardButton}>
            Resume
          </button>
          <button type="button" onClick={onRestart} className={styles.link}>
            Start over
          </button>
        </div>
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

// The store's content card, see-through so the meadow stays in view.
function Card({
  title,
  centered = false,
  children,
}: {
  title: string;
  centered?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`${styles.overlay} ${styles.cardStage} ${centered ? styles.centered : ""}`}>
      <div className={styles.card}>
        <h2 className={styles.cardTitle}>{title}</h2>
        {children}
      </div>
    </div>
  );
}

function Sprite({ name }: { name: string }) {
  return (
    <Image
      src={`/character/${name}.svg`}
      alt=""
      width={32}
      height={32}
      unoptimized
      className={styles.sprite}
    />
  );
}

function Rule({ icons, title, text }: { icons: string[]; title: string; text: string }) {
  return (
    <div className={styles.rule}>
      <div className={styles.ruleIcons}>
        {icons.map((name, index) => (
          <Sprite key={index} name={name} />
        ))}
      </div>
      <p>
        <strong>{title}</strong> {text}
      </p>
    </div>
  );
}

function Controls({ touchMode }: { touchMode: boolean }) {
  return (
    <p className={styles.controls}>
      {touchMode ? (
        <>Tap right to jump. Hold left to duck.</>
      ) : (
        <>
          <kbd>Space</kbd> or <kbd>↑</kbd> jump
          <kbd className={styles.nextControl}>↓</kbd> duck
        </>
      )}
    </p>
  );
}
