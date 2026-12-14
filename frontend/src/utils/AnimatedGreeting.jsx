import React from 'react';
import bullLogo from '../images/logo.jpeg';
import { typingFrames, useTypingSequence } from './useTypingSequence';

const greeting = 'Let your origin story start with';
const origin = 'origin';
const originStart = greeting.indexOf(origin);
const originEnd = originStart + origin.length;
const morph = ['orogin', 'Orogin', 'OroGin', 'OroGen', 'OroGeni', 'OroGenie'];
const sparks = [
  [5, .52, 220, 5], [31, .63, 170, 8], [58, .48, 290, 4], [82, .65, 195, 6],
  [111, .57, 315, 5], [138, .62, 165, 8], [163, .49, 240, 4], [188, .58, 170, 7],
  [216, .65, 235, 6], [242, .54, 310, 4], [268, .62, 185, 7], [292, .53, 275, 5],
  [318, .56, 210, 8], [344, .62, 305, 5],
];
const frames = [
  ...typingFrames(greeting, 50, 430),
  ...Array.from({ length: greeting.length - originEnd }, (_, index) => ({
    text: greeting.slice(0, greeting.length - index - 1),
    hold: 50,
  })),
  ...Array.from({ length: originStart }, (_, index) => ({
    text: greeting.slice(index + 1, originEnd),
    hold: index === originStart - 1 ? 270 : 50,
  })),
  ...morph.map((text, index) => ({ text, hold: index === morph.length - 1 ? 190 : 150 })),
];
export default function AnimatedGreeting({ children }) {
  const { text, finished } = useTypingSequence(frames, 'OroGenie');

  return (
    <div className="og-hero-intro" data-revealed={finished}>
      <div className="og-hero-emblem" aria-hidden="true">
        <div className="og-hero-orb-stage">
          <div className="og-hero-orb">
            <img src={bullLogo} alt="" width="1536" height="1536" fetchPriority="high" />
          </div>
          {finished && (
            <div className="og-hero-magic">
              {sparks.map(([angle, reach, delay, size]) => (
                <span className="og-hero-spark" key={angle}
                  style={{ '--spark-angle': `${angle}deg`, '--spark-reach': reach, '--spark-delay': `${delay}ms`, '--spark-size': `${size}px` }} />
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="og-hero-copy">
        <h1 id="hero-title" aria-label={`${greeting} OroGenie`}>
          <span aria-hidden="true">{text}</span>
        </h1>
        {children}
      </div>
    </div>
  );
}
