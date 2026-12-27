'use client';

import React, { useCallback } from "react";
import {
  MotionConfig,
  motion,
  useScroll,
  useSpring,
  type HTMLMotionProps,
} from "framer-motion";
import { TWIGGY_MOTION } from "../../design-system/motion";
import { cn } from "../../lib/utils";

export function TwiggyMotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX, transformOrigin: "0% 50%" }}
      className="pointer-events-none fixed left-0 right-0 top-0 z-50 h-[3px] twiggy-neural-beam"
    />
  );
}

export function PageTransitionShell({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12, filter: "blur(4px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function MotionSection({
  children,
  className,
  ...rest
}: HTMLMotionProps<"section">) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{ duration: 0.32, ease: TWIGGY_MOTION.framer.easeStandard }}
      className={className}
      {...rest}
    >
      {children}
    </motion.section>
  );
}

export function MotionCard({
  children,
  className,
  disableHoverLift = false,
  onMouseMove,
  ...rest
}: HTMLMotionProps<"div"> & { disableHoverLift?: boolean }) {
  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!disableHoverLift) {
        const rect = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
        e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
      }
      onMouseMove?.(e);
    },
    [disableHoverLift, onMouseMove],
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={disableHoverLift ? undefined : { y: -4, scale: 1.006 }}
      whileTap={disableHoverLift ? undefined : { scale: 0.994 }}
      transition={{ type: "spring", stiffness: 360, damping: 26 }}
      onMouseMove={handleMouseMove}
      className={cn(
        !disableHoverLift && "twiggy-spotlight-card twiggy-elevation-3d",
        className,
      )}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

export function MotionStaggerList({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={TWIGGY_MOTION.framer.staggerContainer}
      initial="hidden"
      animate="show"
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function MotionStaggerItem({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div variants={TWIGGY_MOTION.framer.staggerItem} className={className}>
      {children}
    </motion.div>
  );
}
