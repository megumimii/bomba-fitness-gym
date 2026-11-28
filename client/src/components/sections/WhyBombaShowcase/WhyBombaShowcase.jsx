import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { buildWhyBombaScenes } from './buildWhyBombaScenes.js';
import './why-bomba-showcase.css';

gsap.registerPlugin(ScrollTrigger);

const SCENES = [
  {
    num: '01',
    tag: 'HEAVY IRON FLOOR',
    title: 'Serious Iron & Maintained Racks',
    body: 'Competition racks, plate-loaded presses, full dumbbell runs, and daily inspected cables built for real progression.'
  },
  {
    num: '02',
    tag: 'DISCIPLINED CAMARADERIE',
    title: 'Zero-Ego Local Floor Culture',
    body: 'A disciplined training room in Turo, Bocaue where first-time lifters and seasoned athletes train side by side.'
  },
  {
    num: '03',
    tag: 'REAL-TIME FLOOR STATUS',
    title: 'Live Floor Transparency',
    body: 'Check current gym occupancy and live equipment availability online before you ever pack your gym bag.'
  },
  {
    num: '04',
    tag: 'NO PREDATORY CONTRACTS',
    title: 'Straightforward ₱80 Day Pass',
    body: 'No hidden contracts, no predatory auto-billing. Walk in, scan at the desk, put the work in.'
  }
];

export function WhyBombaShowcase({ currentOccupancy = 0 }) {
  const trackRef = useRef(null);
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const copyRefs = useRef([]);
  const progressRailRef = useRef(null);
  const counterRef = useRef(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMq = () => setReducedMotion(mq.matches);
    syncMq();
    mq.addEventListener('change', syncMq);
    return () => mq.removeEventListener('change', syncMq);
  }, []);

  useEffect(() => {
    if (reducedMotion) return undefined;

    const track = trackRef.current;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!track || !stage || !canvas) return undefined;

    let threeController;
    try {
      threeController = buildWhyBombaScenes(canvas);
    } catch {
      // Graceful fallback if WebGL is unavailable in the browser/device
      setReducedMotion(true);
      return undefined;
    }

    const { rigState, resize, renderFrame, setLoopActive, dispose } = threeController;

    const handleResize = () => {
      const rect = stage.getBoundingClientRect();
      resize(rect.width, rect.height);
      renderFrame();
    };
    handleResize();

    // Pause WebGL render loop whenever #why-bomba is scrolled out of view
    const observer = new IntersectionObserver(
      ([entry]) => setLoopActive(entry.isIntersecting),
      { rootMargin: '200px 0px' }
    );
    observer.observe(track);

    const copyEls = copyRefs.current;
    gsap.set(copyEls, { autoAlpha: 0, y: 26 });

    // Master scrubbed timeline across the 4 sequential scenes (total duration = 4.0)
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: track,
        start: 'top 38%',
        end: 'bottom bottom',
        scrub: 0.65,
        onUpdate: (self) => {
          const p = self.progress;
          if (progressRailRef.current) {
            progressRailRef.current.style.transform = `scaleX(${p.toFixed(4)})`;
          }
          const idx = p < 0.25 ? 1 : p < 0.5 ? 2 : p < 0.75 ? 3 : 4;
          rigState.activeScene = idx;
          if (counterRef.current) {
            counterRef.current.textContent = `0${idx} / 0${SCENES.length}`;
          }
        }
      }
    });

    // --- SCENE 01 (0.00 -> 1.00): Barbell drops, crashes with smoke, text appears, then exits ---
    tl.fromTo(
      rigState,
      { s1BarY: 5.4, s1Smoke: 0, s1Alpha: 1 },
      { s1BarY: -1.55, duration: 0.24, ease: 'power3.in' },
      0
    )
      .to(rigState, { s1Smoke: 1, duration: 0.56, ease: 'power2.out' }, 0.23)
      .to(copyEls[0], { autoAlpha: 1, y: 0, duration: 0.16, ease: 'power2.out' }, 0.26)
      .to(copyEls[0], { autoAlpha: 0, y: -22, duration: 0.16, ease: 'power2.in' }, 0.8)
      .to(rigState, { s1BarY: -4.9, s1Alpha: 0, duration: 0.2, ease: 'power2.in' }, 0.8);

    // --- SCENE 02 (1.00 -> 2.00): Giant 45LB plate rolls left-to-right leaving smoke trail ---
    tl.fromTo(
      rigState,
      { s2RollX: -8.0, s2SmokeAlpha: 1 },
      { s2RollX: -0.55, duration: 0.3, ease: 'power2.out' },
      1.0
    )
      .to(copyEls[1], { autoAlpha: 1, y: 0, duration: 0.18, ease: 'power2.out' }, 1.2)
      .to(rigState, { s2RollX: 0.65, duration: 0.44, ease: 'none' }, 1.3)
      .to(copyEls[1], { autoAlpha: 0, y: -22, duration: 0.18, ease: 'power2.in' }, 1.74)
      .to(rigState, { s2RollX: 8.2, duration: 0.26, ease: 'power2.in' }, 1.74)
      .to(rigState, { s2SmokeAlpha: 0, duration: 0.16, ease: 'power1.in' }, 1.84);

    // --- SCENE 03 (2.00 -> 3.00): 3D gym floor unfolds & laser scans racks, then collapses ---
    tl.fromTo(
      rigState,
      { s3Unfold: 0, s3Scan: 0 },
      { s3Unfold: 1, duration: 0.24, ease: 'power2.out' },
      2.0
    )
      .to(rigState, { s3Scan: 1, duration: 0.52, ease: 'power1.inOut' }, 2.18)
      .to(copyEls[2], { autoAlpha: 1, y: 0, duration: 0.18, ease: 'power2.out' }, 2.2)
      .to(copyEls[2], { autoAlpha: 0, y: -22, duration: 0.16, ease: 'power2.in' }, 2.78)
      .to(rigState, { s3Unfold: 0, duration: 0.2, ease: 'power2.in' }, 2.8);

    // --- SCENE 04 (3.00 -> 4.00): ₱80 3D Iron Pass rises + QR scan sweep, holds cleanly ---
    tl.fromTo(
      rigState,
      { s4Rise: 0, s4Scan: 0 },
      { s4Rise: 1, duration: 0.26, ease: 'power2.out' },
      3.0
    )
      .to(copyEls[3], { autoAlpha: 1, y: 0, duration: 0.18, ease: 'power2.out' }, 3.2)
      .to(rigState, { s4Scan: 1, duration: 0.52, ease: 'power1.inOut' }, 3.24)
      .to({}, { duration: 0.24 }, 3.76);

    window.addEventListener('resize', handleResize, { passive: true });

    return () => {
      window.removeEventListener('resize', handleResize);
      observer.disconnect();
      if (tl.scrollTrigger) tl.scrollTrigger.kill();
      tl.kill();
      dispose();
    };
  }, [reducedMotion]);

  if (reducedMotion) {
    return (
      <section id="why-bomba" className="why-showcase-static" aria-labelledby="why-bomba-heading">
        <div className="full-wrap">
          <div className="why-showcase-header">
            <h2 id="why-bomba-heading" className="landing-heading">
              Why Train At Bomba Fitness
            </h2>
          </div>
          <div className="why-static-grid">
            {SCENES.map((s) => (
              <article key={s.num} className="why-static-card">
                <div className="why-scene-num">{s.num}</div>
                <h3 className="item-heading">{s.title}</h3>
                <p className="item-copy">{s.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      id="why-bomba"
      ref={trackRef}
      className="why-showcase-track"
      aria-labelledby="why-bomba-heading"
    >
      <div ref={stageRef} className="why-showcase-stage">
        <canvas ref={canvasRef} className="why-showcase-canvas" aria-hidden="true" />
        <div className="why-showcase-vignette" aria-hidden="true" />

        <div className="full-wrap why-showcase-ui">
          <header className="why-showcase-header">
            <h2 id="why-bomba-heading" className="landing-heading">
              Why Train At Bomba Fitness
            </h2>
            <div className="why-showcase-meta">
              <span className="meta-line-muted why-showcase-hint">SCROLL TO EXPERIENCE</span>
              <span ref={counterRef} className="why-showcase-counter" aria-live="polite">
                01 / 04
              </span>
            </div>
            <div ref={progressRailRef} className="why-showcase-rail" aria-hidden="true" />
          </header>

          <div className="why-showcase-copy-stage">
            {SCENES.map((s, idx) => (
              <article
                key={s.num}
                ref={(el) => {
                  copyRefs.current[idx] = el;
                }}
                className="why-scene-copy"
              >
                <div className="why-scene-head-row">
                  <span className="why-scene-num">{s.num}</span>
                  <div className="why-scene-tag-group">
                    <span className="meta-line-gold">
                      {idx === 2
                        ? `${s.tag} · ${currentOccupancy} ${currentOccupancy === 1 ? 'MEMBER' : 'MEMBERS'} TRAINING NOW`
                        : s.tag}
                    </span>
                    <span className="why-scene-rule" aria-hidden="true" />
                  </div>
                </div>
                <h3 className="why-scene-title">{s.title}</h3>
                <p className="why-scene-body">{s.body}</p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
