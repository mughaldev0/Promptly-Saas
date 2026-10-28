import { useMemo, useState } from "react";

interface LetterRevealProps {
  text: string;
  play: boolean;
  delay?: number;
  stagger?: number;
  className?: string;
}

const MAX_TOTAL = 1100;

export function LetterReveal({ text, play, delay = 120, stagger, className }: LetterRevealProps) {
  const [done, setDone] = useState(false);
  const byWord = text.length > 320;
  const words = useMemo(() => text.split(" "), [text]);
  const units = byWord ? words.length : text.replace(/ /g, "").length;
  const step = Math.min(stagger ?? (byWord ? 28 : 14), MAX_TOTAL / Math.max(units, 1));

  if (!play) return <span className={className} aria-label={text} style={{ opacity: 0 }}>{text}</span>;

  let idx = 0;
  const total = units;
  const letterStyle = (i: number): React.CSSProperties => ({
    display: "inline-block",
    animation: "letter-blur-in 380ms cubic-bezier(0.23, 1, 0.32, 1) both",
    animationDelay: `${delay + i * step}ms`,
    willChange: done ? undefined : "opacity, filter, transform",
  });

  return (
    <span className={`letter-reveal ${className ?? ""}`} aria-label={text} role="text">
      <span className="letter-reveal-plain" aria-hidden="true">{text}</span>
      <span className="letter-reveal-anim">
        {words.map((word, w) => (
          <span key={w}>
            <span className="inline-block whitespace-nowrap" aria-hidden="true">
              {byWord ? (
                (() => {
                  const i = idx++;
                  return (
                    <span style={letterStyle(i)} onAnimationEnd={i === total - 1 ? () => setDone(true) : undefined}>
                      {word}
                    </span>
                  );
                })()
              ) : (
                Array.from(word).map((ch, c) => {
                  const i = idx++;
                  return (
                    <span key={c} style={letterStyle(i)} onAnimationEnd={i === total - 1 ? () => setDone(true) : undefined}>
                      {ch}
                    </span>
                  );
                })
              )}
            </span>
            {w < words.length - 1 ? " " : null}
          </span>
        ))}
      </span>
    </span>
  );
}
