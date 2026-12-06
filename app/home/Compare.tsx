"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import styles from "./top.module.css";

// A before/after photo with a line you drag. On first show the line sweeps
// back and forth a few times so it reads as something to touch.
export function Compare({
  src,
  afterStyle,
  overlay,
  left,
  right,
  phase = 0,
}: {
  src: string;
  afterStyle?: CSSProperties;
  overlay?: ReactNode;
  left?: string;
  right?: string;
  phase?: number;
}) {
  const [x, setX] = useState(50);
  const timer = useRef<number | null>(null);
  useEffect(() => {
    let t = 0;
    timer.current = window.setInterval(() => {
      t += 1;
      setX(50 + 38 * Math.sin(t / 14 + phase));
      if (t > 88) {
        if (timer.current) window.clearInterval(timer.current);
        setX(50);
      }
    }, 30);
    return () => {
      if (timer.current) window.clearInterval(timer.current);
    };
  }, [phase]);
  const stop = () => {
    if (timer.current) window.clearInterval(timer.current);
  };
  return (
    <div className={styles.cmp} style={{ "--x": `${x}%` } as CSSProperties}>
      <div className={styles.after} style={{ backgroundImage: `url(${src})`, ...afterStyle }}>
        {overlay}
      </div>
      <div className={styles.before} style={{ backgroundImage: `url(${src})` }} />
      <i className={styles.line} />
      {left ? <span className={`${styles.tg} ${styles.tgL}`}>{left}</span> : null}
      {right ? <span className={`${styles.tg} ${styles.tgR}`}>{right}</span> : null}
      <input
        type="range"
        min={0}
        max={100}
        value={x}
        aria-label="元の写真と仕上がりを見比べる"
        onPointerDown={stop}
        onChange={(e) => {
          stop();
          setX(Number(e.target.value));
        }}
      />
    </div>
  );
}
