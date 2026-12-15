"use client";
import { useReducedMotion } from "motion/react";
import { ReactLenis } from "lenis/react";
import "lenis/dist/lenis.css";

/** Smooth scrolling for the landing page only. Off for people who prefer less motion. */
export function SmoothScroll() {
  return useReducedMotion() ? null : <ReactLenis root options={{ lerp: 0.12, anchors: { offset: -80 } }} />;
}
