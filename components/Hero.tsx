'use client';

import { motion, animate, useTransform, useMotionValue, useSpring } from 'framer-motion';
import { useRef, useEffect, useLayoutEffect, useState } from 'react';
import { FaGithub, FaLinkedin, FaEnvelope } from 'react-icons/fa';
import { useHeroNameRect } from './HeroNameContext';
import { useTheatre } from './TheatreContext';

const SCROLL_THRESHOLD = 1500; // virtual scroll needed to complete the reveal

// useLayoutEffect warns during SSR; this falls back to useEffect there and
// only matters client-side anyway, since it's purely for pre-paint measurement.
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

// Letter component to avoid hooks inside loops
function GlowLetter({ letter, index, totalLetters, progress }: any) {
  const letterProgress = index / totalLetters;
  const opacity = useTransform(
    progress,
    [letterProgress - 0.1, letterProgress, letterProgress + 0.1],
    [0, 1, 0]
  );

  return (
    <motion.span
      style={{
        display: 'inline-block',
        color: useTransform(opacity, (val) => {
          const v = val as number;
          return v > 0.5 ? '#00ff41' : '#ffffff';
        }),
        textShadow: useTransform(opacity, (val) => {
          const v = val as number;
          return `0 0 ${v * 40}px rgba(0, 255, 65, ${v * 0.8}), 0 0 ${v * 20}px rgba(0, 255, 65, ${v * 0.6})`;
        }),
      }}
    >
      {letter === ' ' ? '\u00A0' : letter}
    </motion.span>
  );
}

export default function Hero() {
  const sectionRef = useRef(null);
  const nameRef = useRef<HTMLSpanElement>(null);
  const [animationsComplete, setAnimationsComplete] = useState(false);
  const { setRect } = useHeroNameRect();
  const { phase, setHeroReady } = useTheatre();

  // Virtual scroll position (0..SCROLL_THRESHOLD). A ref so the auto-play below
  // and the wheel handler share one source of truth.
  const accRef = useRef(0);
  const autoplayRef = useRef<ReturnType<typeof animate> | null>(null);

  const progressValue = useMotionValue(0);
  const smoothProgress = useSpring(progressValue, { stiffness: 50, damping: 20 });

  // Name glows from 0-0.5, content fades 0.5-1
  const nameGlowProgress = useTransform(smoothProgress, [0, 0.5], [0, 1]);
  const contentOpacity = useTransform(smoothProgress, [0.5, 1], [0, 1]);

  const name = "K S Venkatram";
  const nameLetters = name.split('');

  // Always start at the top on load/reload — prevents hero animation blocking mid-page reload
  useEffect(() => {
    if (typeof history !== 'undefined') history.scrollRestoration = 'manual';
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  // Reports the name's real screen position so IntroScreen can place its own
  // letters there directly — no separate measurement/re-measurement is needed
  // since the heading no longer shifts position on entrance (opacity-only below).
  // Runs as a layout effect (before paint) so the intro's very first frame
  // already has the correct position, instead of flashing at a fallback first.
  useIsomorphicLayoutEffect(() => {
    const report = () => {
      if (!nameRef.current) return;
      const r = nameRef.current.getBoundingClientRect();
      setRect({ left: r.left, top: r.top, width: r.width, height: r.height });
    };
    report();
    window.addEventListener('resize', report);
    return () => window.removeEventListener('resize', report);
  }, [setRect]);

  // Showtime: once the title sequence lifts, the green glow wave runs through
  // the name by itself and the rest of the hero fades in behind it — the same
  // reveal the wheel used to drive, now on a timer. Scrolling takes over.
  useEffect(() => {
    if (phase !== 'done') return;
    if (progressValue.get() >= 0.99) return; // already revealed by the viewer

    const complete = () => {
      autoplayRef.current = null;
      accRef.current = SCROLL_THRESHOLD;
      setAnimationsComplete(true);
      setHeroReady(true);
    };

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      progressValue.set(1);
      complete();
      return;
    }

    const t = setTimeout(() => {
      autoplayRef.current = animate(progressValue, 1, {
        duration: 3.4,
        ease: [0.45, 0, 0.2, 1],
        onComplete: complete,
      });
    }, 350);

    return () => {
      clearTimeout(t);
      autoplayRef.current?.stop();
      autoplayRef.current = null;
    };
  }, [phase, progressValue, setHeroReady]);

  useEffect(() => {
    const scrollThreshold = SCROLL_THRESHOLD; // Total scroll needed to complete animations

    const updateProgress = (scrollAmount: number) => {
      accRef.current = Math.max(0, Math.min(scrollAmount, scrollThreshold));
      const progress = accRef.current / scrollThreshold;
      progressValue.set(progress);

      // Mark complete when reached end
      if (progress >= 0.99) {
        setAnimationsComplete(true);
        setHeroReady(true);
      }
      
      // Reset completion if scrolling back
      if (progress < 0.95 && animationsComplete) {
        setAnimationsComplete(false);
      }
    };

    // Handle wheel events (for precise control)
    const handleWheel = (e: WheelEvent) => {
      const shouldInterceptScroll = !animationsComplete || (animationsComplete && e.deltaY < 0 && window.scrollY === 0);

      if (shouldInterceptScroll) {
        e.preventDefault();
        // The viewer grabbed the wheel mid auto-play — pick up from where it got to
        if (autoplayRef.current) {
          autoplayRef.current.stop();
          autoplayRef.current = null;
          accRef.current = progressValue.get() * scrollThreshold;
        }
        updateProgress(accRef.current + e.deltaY);
      }
    };

    // Handle regular scroll events (for auto-scroll and touch devices)
    const handleScroll = () => {
      if (!animationsComplete) {
        // Map page scroll position to animation progress
        const scrollY = window.scrollY;
        const maxScroll = window.innerHeight * 0.5; // Half viewport height triggers full animation
        const scrollProgress = Math.min(scrollY / maxScroll, 1) * scrollThreshold;
        updateProgress(scrollProgress);
      }
    };

    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [animationsComplete]);

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.2,
        delayChildren: 0.3,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.8,
        ease: 'easeOut',
      },
    },
  };

  return (
    <section
      id="home"
      ref={sectionRef}
      className="relative min-h-screen flex items-center justify-center overflow-hidden"
    >
      {/* Floating gradient orbs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div
          animate={{ x: [0, 60, -30, 0], y: [0, -50, 30, 0] }}
          transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute rounded-full"
          style={{
            top: '15%', left: '-10%', width: 500, height: 500,
            background: 'radial-gradient(circle, rgba(0,255,65,0.1) 0%, transparent 65%)',
            filter: 'blur(48px)',
          }}
        />
        <motion.div
          animate={{ x: [0, -60, 40, 0], y: [0, 40, -60, 0] }}
          transition={{ duration: 25, repeat: Infinity, ease: 'easeInOut', delay: 4 }}
          className="absolute rounded-full"
          style={{
            top: '30%', right: '-8%', width: 420, height: 420,
            background: 'radial-gradient(circle, rgba(0,229,255,0.09) 0%, transparent 65%)',
            filter: 'blur(56px)',
          }}
        />
        <motion.div
          animate={{ x: [0, 35, -20, 0], y: [0, -30, 50, 0] }}
          transition={{ duration: 30, repeat: Infinity, ease: 'easeInOut', delay: 9 }}
          className="absolute rounded-full"
          style={{
            bottom: '20%', left: '35%', width: 340, height: 340,
            background: 'radial-gradient(circle, rgba(0,255,65,0.07) 0%, transparent 65%)',
            filter: 'blur(64px)',
          }}
        />
        {/* Subtle dot grid */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: 'radial-gradient(circle, var(--grid-color) 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        />
      </div>

      <div className="h-screen flex items-center justify-center w-full">
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
        >
          <div className="flex flex-col md:flex-row items-center justify-center gap-12">
            {/* Profile Image */}
            <motion.div
              variants={itemVariants}
              className="relative"
              style={{ opacity: contentOpacity }}
            >
              <motion.div
                className="relative w-64 h-64 md:w-80 md:h-80"
                animate={{
                  y: [0, -10, 0],
                }}
                transition={{
                  duration: 3,
                  repeat: Infinity,
                  ease: "easeInOut"
                }}
              >
                {/* Glowing border rings */}
                <motion.div
                  className="absolute inset-0 rounded-full border-2 border-primary"
                  animate={{
                    scale: [1, 1.05, 1],
                    opacity: [0.5, 0.8, 0.5]
                  }}
                  transition={{
                    duration: 2,
                    repeat: Infinity,
                    ease: "easeInOut"
                  }}
                  style={{
                    boxShadow: '0 0 30px rgba(0,255,65,0.5)'
                  }}
                />
                <motion.div
                  className="absolute inset-0 rounded-full border border-accent"
                  animate={{
                    scale: [1, 1.1, 1],
                    opacity: [0.3, 0.6, 0.3],
                    rotate: [0, 180, 360]
                  }}
                  transition={{
                    duration: 4,
                    repeat: Infinity,
                    ease: "linear"
                  }}
                />
                
                {/* Image container */}
                <div className="relative w-full h-full rounded-full overflow-hidden border-4 border-primary/30 shadow-2xl">
                  <img
                    src="/venkat.jpg"
                    alt="K S Venkatram"
                    className="w-full h-full object-cover"
                  />
                  {/* Overlay gradient */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                </div>

                {/* Corner accents */}
                {[0, 90, 180, 270].map((rotation, i) => (
                  <motion.div
                    key={i}
                    className="absolute top-0 left-1/2 w-8 h-8"
                    style={{
                      transformOrigin: '50% 128px',
                      rotate: rotation
                    }}
                    animate={{
                      opacity: [0.3, 1, 0.3]
                    }}
                    transition={{
                      duration: 2,
                      repeat: Infinity,
                      delay: i * 0.5
                    }}
                  >
                    <div className="w-2 h-2 bg-primary rounded-full shadow-lg shadow-primary/50" />
                  </motion.div>
                ))}
              </motion.div>
            </motion.div>

            {/* Text Content */}
            <div className="text-center md:text-left flex-1">
        
              {/* Greeting */}
              <motion.div variants={itemVariants} className="mb-4">
                <span className="text-primary text-lg md:text-xl font-mono">
                  {'> Hello World, I am'}
                </span>
              </motion.div>

              {/* Name with scroll-controlled letter-by-letter glow.
                  Opacity-only entrance (no y-shift) — the intro positions its
                  own letters at this element's measured screen position, so
                  keeping that position stable from the first paint means the
                  handoff needs no re-measurement or correction. The ref sits
                  on an inline-block inner span (not the h1 itself) so the
                  measurement tightly wraps the visible text even when it's
                  centered on mobile — the h1 is block-level and its box spans
                  the full parent width regardless of text-align. */}
              <motion.h1
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.8, ease: 'easeOut', delay: 0.5 }}
                className="text-5xl md:text-7xl lg:text-8xl font-bold mb-6 whitespace-nowrap"
              >
          <span ref={nameRef} style={{ display: 'inline-block' }}>
            {nameLetters.map((letter, index) => (
              <GlowLetter
                key={index}
                letter={letter}
                index={index}
                totalLetters={nameLetters.length}
                progress={nameGlowProgress}
              />
            ))}
          </span>
              </motion.h1>

              {/* Tagline - fades in with scroll after name glows */}
              <motion.div
                variants={itemVariants}
                className="mb-8"
                style={{ opacity: contentOpacity }}
              >
                <h2 className="text-3xl md:text-4xl font-light">
                  <span style={{ color: 'var(--text-heading)' }}>AI Engineer</span>{' '}
                  <span className="text-accent">& Tech Enthusiast</span>
                </h2>
              </motion.div>

              {/* Description - fades in with scroll after name glows */}
              <motion.p
                variants={itemVariants}
                className="text-lg md:text-xl max-w-3xl mb-12 leading-relaxed"
                style={{ opacity: contentOpacity, color: 'var(--text-body)' }}
              >
                <span>4th Year AI Engineering Student at </span>
                <span className="text-accent">Amrita Vishwa Vidyapeetham, Coimbatore</span>
                <br />
                <span>Passionate about Artificial Intelligence, Machine Learning, and cutting-edge technology</span>
              </motion.p>

              {/* CTA Buttons - fade in with scroll */}
              <motion.div
                variants={itemVariants}
                className="flex flex-wrap gap-6 justify-center md:justify-start mb-12"
                style={{ opacity: contentOpacity }}
              >
          <motion.a
            href="#projects"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="px-8 py-4 bg-primary text-black font-semibold rounded-lg hover:bg-primary-dark transition-all duration-300 glow-box"
          >
            View My Work
          </motion.a>
          <motion.a
            href="/venkat.pdf"
            target="_blank"
            rel="noopener noreferrer"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="px-8 py-4 border-2 border-accent text-accent font-semibold rounded-lg hover:bg-accent/10 transition-all duration-300"
          >
            View Resume
          </motion.a>
          <motion.a
            href="#contact"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="px-8 py-4 border-2 border-primary text-primary font-semibold rounded-lg hover:bg-primary/10 transition-all duration-300"
          >
              Get In Touch
            </motion.a>
          </motion.div>

          {/* Social Links - fade in with scroll */}
          <motion.div
            variants={itemVariants}
            className="flex gap-6 justify-center md:justify-start"
            style={{ opacity: contentOpacity }}
          >
          {[
            { Icon: FaGithub, href: 'https://github.com/venkatramks', label: 'GitHub', external: true },
            { Icon: FaLinkedin, href: 'https://www.linkedin.com/in/venkatram-krishnapuram/', label: 'LinkedIn', external: true },
            { Icon: FaEnvelope, href: 'mailto:venkatram.ks@gmail.com', label: 'Email', external: false },
          ].map(({ Icon, href, label, external }) => (
            <motion.a
              key={label}
              href={href}
              target={external ? '_blank' : undefined}
              rel={external ? 'noopener noreferrer' : undefined}
              whileHover={{ scale: 1.2, rotate: 5 }}
              whileTap={{ scale: 0.9 }}
              className="text-3xl hover:text-primary transition-colors duration-300"
              style={{ color: 'var(--text-muted)' }}
              aria-label={label}
            >
                <Icon />
              </motion.a>
            ))}
          </motion.div>
        </div>
      </div>

        {/* Scroll Indicator */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.5 }}
          className="absolute bottom-10 left-1/2 transform -translate-x-1/2"
        >
          <motion.div
            animate={{ y: [0, 10, 0] }}
            transition={{ duration: 1.5, repeat: Infinity }}
            className="w-6 h-10 border-2 border-primary rounded-full flex items-start justify-center p-2"
          >
            <motion.div
              animate={{ y: [0, 12, 0] }}
              transition={{ duration: 1.5, repeat: Infinity }}
              className="w-1.5 h-1.5 bg-primary rounded-full"
            />
          </motion.div>
        </motion.div>
      </motion.div>
    </div>
    </section>
  );
}
