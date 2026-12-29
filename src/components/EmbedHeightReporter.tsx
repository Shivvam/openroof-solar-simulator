"use client";
import React, { useEffect, useRef } from "react";
import { buildHeightPostMessage } from "../lib/simulatorFlow.js";

export function EmbedHeightReporter({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === "undefined") return;
    const send = () => {
      const msg = buildHeightPostMessage(el.scrollHeight + 24);
      window.parent?.postMessage(msg, "*");
    };
    send();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(send) : null;
    ro?.observe(el);
    window.addEventListener("resize", send);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", send);
    };
  }, []);
  return <div ref={ref}>{children}</div>;
}
