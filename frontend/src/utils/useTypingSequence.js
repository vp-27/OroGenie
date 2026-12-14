import { useEffect, useState } from 'react';

const motionQuery = '(prefers-reduced-motion: reduce)';

export function typingFrames(text, pace, finalHold = pace) {
  return Array.from(text, (_, index) => ({
    text: text.slice(0, index + 1),
    hold: index === text.length - 1 ? finalHold : pace,
  }));
}

export function useTypingSequence(frames, finalText) {
  const [frame, setFrame] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia(motionQuery).matches);
  const finished = reducedMotion || frame >= frames.length;

  useEffect(() => {
    const preference = window.matchMedia(motionQuery);
    const update = () => setReducedMotion(preference.matches);
    update();
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (finished) return undefined;
    const timer = setTimeout(() => setFrame(frame + 1), frames[frame].hold);
    return () => clearTimeout(timer);
  }, [finished, frame, frames]);

  return { text: finished ? finalText : frames[frame].text, finished };
}
