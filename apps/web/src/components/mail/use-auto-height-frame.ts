import { useCallback, useEffect, useRef, useState } from "react";

const INITIAL_HEIGHT = 240;

/**
 * Sizes a same-origin `srcdoc` frame to its content so the mail scrolls with
 * the detail pane instead of inside a second, nested scroll area. The frame
 * stays script-free: only this parent code reads its document.
 */
export function useAutoHeightFrame() {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(INITIAL_HEIGHT);
  const cleanupRef = useRef<() => void>(() => {});

  const measure = useCallback(() => {
    const doc = frameRef.current?.contentDocument;
    if (!doc?.body) return;
    // The body's own box, not the document's, so the frame can also shrink
    // (the document is never shorter than the frame itself).
    const next = Math.ceil(doc.body.getBoundingClientRect().height);
    if (next > 0) setHeight(next);
  }, []);

  // Runs on every load, including the reload after "show remote images".
  const handleLoad = useCallback(() => {
    cleanupRef.current();
    const doc = frameRef.current?.contentDocument;
    if (!doc?.body) return;

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(doc.body);
    // Images change the height as they arrive.
    const images = Array.from(doc.images);
    for (const image of images) image.addEventListener("load", measure);
    cleanupRef.current = () => {
      observer.disconnect();
      for (const image of images) image.removeEventListener("load", measure);
    };
  }, [measure]);

  useEffect(() => {
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("resize", measure);
      cleanupRef.current();
    };
  }, [measure]);

  return { frameRef, height, handleLoad };
}
