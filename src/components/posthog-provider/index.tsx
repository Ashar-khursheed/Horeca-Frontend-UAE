"use client";

import posthog from "posthog-js";
import { PostHogProvider as PHProvider, usePostHog } from "posthog-js/react";
import { Suspense, useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

let posthogInitialized = false;

function initPostHog() {
  if (posthogInitialized || typeof window === "undefined") return;
  posthogInitialized = true;
  posthog.init("phc_DnY5qqJkLgz2xgVBAtJQcsNygyHn6FgJXFnzgerUfJ97", {
    api_host: "https://us.i.posthog.com",
    person_profiles: "identified_only",
    capture_pageview: false,
    capture_pageleave: true,
    session_recording: {
      maskAllInputs: false,
    },
  });
}

function PageViewTracker({ ready }: { ready: boolean }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const ph = usePostHog();

  useEffect(() => {
    if (!ready) return;
    ph.capture("$pageview", { $current_url: window.location.href });
  }, [ready, pathname, searchParams, ph]);

  return null;
}

export default function PostHogProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [ready, setReady] = useState(posthogInitialized);

  useEffect(() => {
    if (posthogInitialized) {
      setReady(true);
      return;
    }

    const start = () => {
      initPostHog();
      setReady(true);
    };

    const schedule = () => {
      if ("requestIdleCallback" in window) {
        window.requestIdleCallback(start, { timeout: 3000 });
      } else {
        setTimeout(start, 2000);
      }
    };

    if (document.readyState === "complete") {
      schedule();
    } else {
      window.addEventListener("load", schedule, { once: true });
      return () => window.removeEventListener("load", schedule);
    }
  }, []);

  return (
    <PHProvider client={posthog}>
      <Suspense fallback={null}>
        <PageViewTracker ready={ready} />
      </Suspense>
      {children}
    </PHProvider>
  );
}
