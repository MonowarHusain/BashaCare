"use client";

import React, {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname, useSearchParams } from "next/navigation";

interface NavigationLoadingContextValue {
  isNavigating: boolean;
  triggerRouteLoading: () => void;
  stopRouteLoading: () => void;
}

const NavigationLoadingContext = createContext<NavigationLoadingContextValue>({
  isNavigating: false,
  triggerRouteLoading: () => {},
  stopRouteLoading: () => {},
});

export function useNavigationLoading() {
  return useContext(NavigationLoadingContext);
}

/**
 * Provides a brief 220ms visual transition flag when switching tabs or filter pills
 * so client-side view changes feel responsive without blocking input.
 */
export function useTabTransition(delayMs = 220) {
  const [isTransitioning, setIsTransitioning] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const runWithTransition = useCallback(
    (applyChange: () => void) => {
      applyChange();
      setIsTransitioning(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setIsTransitioning(false);
      }, delayMs);
    },
    [delayMs]
  );

  return { isTransitioning, runWithTransition };
}

function RouteChangeObserver({ onSettled }: { onSettled: () => void }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchKey = searchParams?.toString() ?? "";
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    onSettled();
  }, [pathname, searchKey, onSettled]);

  return null;
}

export function NavigationLoadingProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isNavigating, setIsNavigating] = useState(false);
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);

  const advanceTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const finishTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const failsafeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = useCallback(() => {
    if (advanceTimerRef.current) {
      clearInterval(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    if (finishTimerRef.current) {
      clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }
    if (failsafeTimerRef.current) {
      clearTimeout(failsafeTimerRef.current);
      failsafeTimerRef.current = null;
    }
  }, []);

  const stopRouteLoading = useCallback(() => {
    if (advanceTimerRef.current) {
      clearInterval(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    if (failsafeTimerRef.current) {
      clearTimeout(failsafeTimerRef.current);
      failsafeTimerRef.current = null;
    }

    setIsNavigating(false);
    setProgress(100);

    if (finishTimerRef.current) {
      clearTimeout(finishTimerRef.current);
    }
    finishTimerRef.current = setTimeout(() => {
      setVisible(false);
      setProgress(0);
    }, 240);
  }, []);

  const triggerRouteLoading = useCallback(() => {
    clearTimers();
    setVisible(true);
    setIsNavigating(true);
    setProgress((prev) => (prev > 18 && prev < 85 ? prev : 22));

    advanceTimerRef.current = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 85) return 85;
        const step = prev < 50 ? 14 : prev < 75 ? 7 : 2;
        return Math.min(85, prev + step);
      });
    }, 180);

    // Prevent bar from staying pinned if a navigation resolves without route change
    failsafeTimerRef.current = setTimeout(() => {
      stopRouteLoading();
    }, 7000);
  }, [clearTimers, stopRouteLoading]);

  useEffect(() => {
    const handleAnchorClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target;
      if (!(target instanceof Element)) return;

      const anchor = target.closest("a[href]");
      if (!anchor) return;

      const targetAttr = anchor.getAttribute("target");
      if (targetAttr && targetAttr !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const rawHref = anchor.getAttribute("href");
      if (
        !rawHref ||
        rawHref.startsWith("#") ||
        rawHref.startsWith("mailto:") ||
        rawHref.startsWith("tel:") ||
        rawHref.startsWith("javascript:")
      ) {
        return;
      }

      try {
        const nextUrl = new URL(rawHref, window.location.href);
        if (nextUrl.origin !== window.location.origin) return;
        const currentFull = `${window.location.pathname}${window.location.search}`;
        const nextFull = `${nextUrl.pathname}${nextUrl.search}`;
        if (currentFull === nextFull) return;

        triggerRouteLoading();
      } catch {
        // Ignore invalid URLs
      }
    };

    document.addEventListener("click", handleAnchorClick, true);
    return () => {
      document.removeEventListener("click", handleAnchorClick, true);
      clearTimers();
    };
  }, [triggerRouteLoading, clearTimers]);

  const value = useMemo(
    () => ({ isNavigating, triggerRouteLoading, stopRouteLoading }),
    [isNavigating, triggerRouteLoading, stopRouteLoading]
  );

  return (
    <NavigationLoadingContext.Provider value={value}>
      <Suspense fallback={null}>
        <RouteChangeObserver onSettled={stopRouteLoading} />
      </Suspense>
      <TopNavigationLoader visible={visible} progress={progress} />
      {children}
    </NavigationLoadingContext.Provider>
  );
}

export function TopNavigationLoader({
  visible,
  progress,
}: {
  visible: boolean;
  progress: number;
}) {
  if (!visible && progress === 0) return null;

  return (
    <div
      role="progressbar"
      aria-label="Page navigation progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress)}
      className={`fixed top-0 left-0 right-0 z-50 h-[3px] pointer-events-none transition-opacity duration-200 ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    >
      <div
        className="h-full bg-[#007AFF] dark:bg-blue-500 transition-[width] duration-200 ease-out shadow-[0_0_8px_rgba(0,122,255,0.45)]"
        style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
      />
    </div>
  );
}

export default TopNavigationLoader;
