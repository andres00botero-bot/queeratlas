"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { toLocalePath } from "@/lib/i18n/localeRouting";

const FloatingHomeButton = dynamic(() => import("@/components/ui/FloatingHomeButton"), {
  ssr: false,
});
const ScrollToTopButton = dynamic(() => import("@/components/ui/ScrollToTopButton"), {
  ssr: false,
});
const MessageAlertGate = dynamic(() => import("@/components/messaging/MessageAlertGate"), {
  ssr: false,
});
const PwaInstallGate = dynamic(() => import("@/components/pwa/PwaInstallGate"), {
  ssr: false,
});
const TrafficHeartbeat = dynamic(() => import("@/components/ui/TrafficHeartbeat"), {
  ssr: false,
});
const ProfileSetupReminder = dynamic(() => import("@/components/community/ProfileSetupReminder"), {
  ssr: false,
});

export default function DeferredGlobalChrome() {
  const pathname = usePathname();
  const isMessagesPage = toLocalePath(pathname, "en") === "/en/messages";
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
      const idleId = window.requestIdleCallback(() => setIsReady(true), { timeout: 1200 });
      return () => window.cancelIdleCallback?.(idleId);
    }

    const timeoutId = window.setTimeout(() => setIsReady(true), 220);
    return () => window.clearTimeout(timeoutId);
  }, []);

  return (
    <>
      {isMessagesPage ? (
        <footer className="qa-messages-navigation">
          <FloatingHomeButton />
          <ScrollToTopButton />
        </footer>
      ) : (
        <footer className="qa-global-navigation">
          <FloatingHomeButton />
          <ScrollToTopButton />
        </footer>
      )}
      {isReady ? (
        <>
          <MessageAlertGate />
          <PwaInstallGate />
          <TrafficHeartbeat />
          <ProfileSetupReminder />
        </>
      ) : null}
    </>
  );
}
