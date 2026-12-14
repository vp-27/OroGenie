import React, { useMemo, useState } from 'react';
import { typingFrames, useTypingSequence } from '../utils/useTypingSequence';

export default function WorkspaceGreeting({ name = 'trader', prompt, pending = false }) {
  const [hour] = useState(() => new Date().getHours());
  const time = hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 17 ? 'afternoon' : 'evening';
  const greeting = `Good ${time}, ${name}.`;
  const finalText = prompt || greeting;
  const frames = useMemo(() => {
    if (pending) return [];
    if (!prompt) return typingFrames(greeting, 43);
    return [
      ...typingFrames(greeting, 43, 700),
      ...Array.from(greeting, (_, index) => ({
        text: greeting.slice(0, greeting.length - index - 1),
        hold: index === greeting.length - 1 ? 125 : 27,
      })),
      ...typingFrames(prompt, 38),
    ];
  }, [greeting, pending, prompt]);
  const { text, finished } = useTypingSequence(frames, finalText);
  const hasPeriod = text.endsWith('.');

  return (
    <div className="og-workspace-intro og-greeting og-typed-greeting" data-typing={!finished}>
      <h1>
        {!pending && <span className="og-sr-only">{finalText}</span>}
        <span aria-hidden="true">
          {!pending && (hasPeriod ? <>{text.slice(0, -1)}<span className="og-greeting-period">.</span></> : text)}
        </span>
      </h1>
    </div>
  );
}
