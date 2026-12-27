/**
 * Phase 09 · Step 9.1 + Chat 1 Framer Motion Overhaul — Purposeful Motion Tokens
 *
 * Crisp, restrained transitions & Framer Motion variants tailored for food commerce,
 * dish cards, drawers, modals, and AI tool traces. Respects `prefers-reduced-motion`.
 */

export const TWIGGY_MOTION = {
  durations: {
    instant: "100ms",
    fast: "150ms",
    normal: "220ms",
    smooth: "320ms",
    panel: "380ms",
  },
  easings: {
    standard: "cubic-bezier(0.2, 0.8, 0.2, 1)",
    decelerate: "cubic-bezier(0.0, 0.0, 0.2, 1)",
    accelerate: "cubic-bezier(0.4, 0.0, 1, 1)",
    springSubtle: "cubic-bezier(0.22, 1, 0.36, 1)",
  },
  classes: {
    cardHover: "transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-elevated",
    buttonPress: "transition-colors duration-150 active:scale-[0.98]",
    fadeSlideIn: "animate-twiggy-fade-in",
    pulseSubtle: "animate-twiggy-pulse-subtle",
    drawerSlide: "transition-transform duration-300 ease-out",
  },
  framer: {
    easeStandard: [0.22, 1, 0.36, 1] as const,
    pageTransition: {
      initial: { opacity: 0, y: 10 },
      animate: { opacity: 1, y: 0 },
      transition: { duration: 0.26, ease: [0.22, 1, 0.36, 1] as const },
    },
    cardEntrance: {
      initial: { opacity: 0, y: 12 },
      animate: { opacity: 1, y: 0 },
      whileHover: { y: -3 },
      transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] as const },
    },
    staggerContainer: {
      hidden: { opacity: 0 },
      show: {
        opacity: 1,
        transition: { staggerChildren: 0.05 },
      },
    },
    staggerItem: {
      hidden: { opacity: 0, y: 12 },
      show: {
        opacity: 1,
        y: 0,
        transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] as const },
      },
    },
  },
  respectsReducedMotion: true,
} as const;
