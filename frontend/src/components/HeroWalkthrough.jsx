import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Play } from 'lucide-react';
import bullLogo from '../images/transparent-logo.png';

const videoId = 'BfEcLruyksE';
let youtubeApi;

function loadYouTube() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!youtubeApi) {
    youtubeApi = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      window.onYouTubeIframeAPIReady = () => resolve(window.YT);
      script.onerror = () => {
        youtubeApi = undefined;
        script.remove();
        reject(new Error('YouTube player unavailable'));
      };
      document.head.appendChild(script);
    });
  }
  return youtubeApi;
}

export default function HeroWalkthrough() {
  const stage = useRef(null);
  const player = useRef(null);
  const visible = useRef(false);
  const resumeOnReturn = useRef(true);
  const playRequested = useRef(false);
  const [load, setLoad] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!('IntersectionObserver' in window)) return undefined;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const observer = new IntersectionObserver(([entry]) => {
      visible.current = entry.isIntersecting && entry.intersectionRatio >= .5;
      const controls = player.current;
      if (visible.current && !motion.matches) {
        setLoad(true);
        if (resumeOnReturn.current && controls?.isMuted()) controls.playVideo();
      } else if (controls) {
        resumeOnReturn.current = [1, 3].includes(controls.getPlayerState());
        controls.pauseVideo();
      }
    }, { threshold: .5 });
    observer.observe(stage.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!load) return undefined;
    const parent = stage.current;
    const target = document.createElement('div');
    parent.appendChild(target);
    let active = true;
    let instance;
    const timer = setTimeout(() => { if (active) setError(true); }, 12000);

    loadYouTube().then(api => {
      if (!active) return;
      instance = new api.Player(target, {
        host: 'https://www.youtube-nocookie.com',
        videoId,
        playerVars: { playsinline: 1, rel: 0, origin: window.location.origin },
        events: {
          onReady: ({ target: controls }) => {
            if (!active) return;
            clearTimeout(timer);
            setError(false);
            setReady(true);
            player.current = controls;
            controls.getIframe().title = 'OroGenie dashboard walkthrough';
            if (playRequested.current || (visible.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
              controls.mute();
              controls.playVideo();
            }
          },
          onError: () => { if (active) setError(true); },
        },
      });
    }).catch(() => {
      clearTimeout(timer);
      if (active) setError(true);
    });

    return () => {
      active = false;
      clearTimeout(timer);
      player.current = null;
      instance?.destroy();
      target.remove();
    };
  }, [load]);

  return (
    <section className="og-walkthrough" id="walkthrough" aria-labelledby="walkthrough-title">
      <div className="og-frame">
        <div className="og-walkthrough-heading">
          <h2 id="walkthrough-title">See OroGenie in action.</h2>
          <a className="og-text-link" href={`https://www.youtube.com/watch?v=${videoId}`}>
            Watch on YouTube <ArrowUpRight size={15} aria-hidden="true" />
          </a>
        </div>
        <div className="og-video" ref={stage}>
          {(!ready || error) && (
            <div className="og-video-poster">
              <img src={bullLogo} width="90" height="96" alt="" loading="lazy" />
              {error && <p role="status">The embedded walkthrough is unavailable.</p>}
              {load && !error && <p role="status">Loading the walkthrough…</p>}
              {!load && (
                <button className="og-button og-button--gold" onClick={() => { playRequested.current = true; setLoad(true); }}>
                  <Play size={16} aria-hidden="true" /> Play walkthrough
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
