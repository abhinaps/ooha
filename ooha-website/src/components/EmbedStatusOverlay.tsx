import Image from "next/image";
import type { ReactNode } from "react";
import EmailSubscribeForm from "@/components/EmailSubscribeForm";
import type { GameStatusOverlayProps } from "@/components/GameStatusOverlay";
import { FLOWER_QUOTA } from "@/game/constants";
import type { FlowerColor, FlowerTally } from "@/types/game";
import styles from "../styles/EmbedStatusOverlay.module.scss";

const MAX_LIVES = 3;

const BLOOMS: { color: FlowerColor; name: string }[] = [
  { color: "blue", name: "Blue" },
  { color: "pink", name: "Red" },
  { color: "gold", name: "White" },
];

const gathered = (tally: FlowerTally, color: FlowerColor) =>
  Math.min(tally[color], FLOWER_QUOTA);

export default function EmbedStatusOverlay({
  status,
  onStart,
  onRestart,
  onResume,
  touchMode = false,
  tally = { blue: 0, pink: 0, gold: 0 },
  lives = MAX_LIVES,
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
      <Card
        title="You made it through"
        aside={
          <>
            <div className={styles.bouquet} role="img" aria-label="All nine blooms gathered">
              {BLOOMS.flatMap(({ color }) =>
                Array.from({ length: FLOWER_QUOTA }, (_, index) => (
                  <Sprite key={`${color}${index}`} name={`flower-${color}`} />
                )),
              )}
            </div>
            <Hearts lives={lives} />
          </>
        }
      >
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
      (total, { color }) => total + FLOWER_QUOTA - gathered(tally, color),
      0,
    );

    return (
      <Card
        title="Paused"
        aside={
          <>
            <ul className={styles.progress}>
              {BLOOMS.map(({ color, name }) => (
                <li key={color}>
                  <Sprite name={`flower-${color}-progress${gathered(tally, color)}`} />
                  <span>{name}</span>
                  <span>
                    {gathered(tally, color)} of {FLOWER_QUOTA}
                  </span>
                </li>
              ))}
            </ul>
            <Hearts lives={lives} />
          </>
        }
      >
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
  aside,
  children,
}: {
  title: string;
  aside: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={`${styles.overlay} ${styles.cardStage}`}>
      <div className={styles.card}>
        <div className={styles.cardBody}>
          <h2 className={styles.cardTitle}>{title}</h2>
          {children}
        </div>
        <div className={styles.aside}>{aside}</div>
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

function Hearts({ lives }: { lives: number }) {
  return (
    <div
      className={styles.hearts}
      role="img"
      aria-label={`${lives} of ${MAX_LIVES} hearts left`}
    >
      {Array.from({ length: MAX_LIVES }, (_, index) => (
        <Sprite key={index} name={index < lives ? "heart-full" : "heart-empty"} />
      ))}
    </div>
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
