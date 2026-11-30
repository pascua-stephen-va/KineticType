import type { Transition, Variants } from 'motion/react';

export const EASE_SMOOTH = [0.16, 1, 0.3, 1] as const;

export const SPRING_SNAPPY: Transition = {
  type: 'spring',
  stiffness: 480,
  damping: 32,
  mass: 0.7
};

export const SPRING_PILL: Transition = {
  type: 'spring',
  stiffness: 520,
  damping: 36,
  mass: 0.8
};

export const SPRING_KEYCAP: Transition = {
  type: 'spring',
  stiffness: 680,
  damping: 30,
  mass: 0.45
};

export const MODAL_TRANSITION: Transition = {
  duration: 0.22,
  ease: EASE_SMOOTH
};

export const staggerContainer: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.055,
      delayChildren: 0.02
    }
  }
};

export const fadeUpItem: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.28,
      ease: EASE_SMOOTH
    }
  }
};

export const modalBackdropVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.18, ease: 'easeOut' } },
  exit: { opacity: 0, transition: { duration: 0.15, ease: 'easeIn' } }
};

export const modalPanelVariants: Variants = {
  hidden: { opacity: 0, scale: 0.96, y: 12 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: SPRING_SNAPPY
  },
  exit: {
    opacity: 0,
    scale: 0.97,
    y: 8,
    transition: { duration: 0.15, ease: 'easeIn' }
  }
};

export const tabPanelVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.2, ease: EASE_SMOOTH }
  },
  exit: {
    opacity: 0,
    y: -6,
    transition: { duration: 0.14, ease: 'easeIn' }
  }
};
