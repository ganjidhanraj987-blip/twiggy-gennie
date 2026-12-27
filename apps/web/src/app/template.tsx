import React from "react";
import { PageTransitionShell } from "../components/motion/TwiggyMotion";

export default function RootTemplate({ children }: { children: React.ReactNode }) {
  return <PageTransitionShell>{children}</PageTransitionShell>;
}
