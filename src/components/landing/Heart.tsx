"use client";
import dynamic from "next/dynamic";

/** three.js is large and needs a browser, so it loads after the page text. */
export const Heart = dynamic(() => import("./HeartScene"), { ssr: false, loading: () => <div className="heart-scene" /> });
