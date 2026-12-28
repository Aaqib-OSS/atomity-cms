"use client";

import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { ToastProvider } from "@/components/ui/Toast";
import { NavigationGuardProvider } from "./NavigationGuard";
import { SIDEBAR_ID, Sidebar } from "./Sidebar";
import { resolveBreadcrumb, TopBar } from "./TopBar";

/**
 * Tailwind's `md` breakpoint (`width >= 48rem`). The shell reads the same query
 * after mount and treats the server render as desktop, so SSR markup is never inert.
 */
const MOBILE_SHELL_QUERY = "(width < 48rem)";

function subscribeToMobileShell(onChange: () => void) {
  const query = window.matchMedia(MOBILE_SHELL_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function isMobileShell() {
  return window.matchMedia(MOBILE_SHELL_QUERY).matches;
}

function isMobileShellOnServer() {
  return false;
}

/**
 * Persistent chrome around every signed-in screen: sidebar + top bar + scrollable
 * content. The one client boundary in the layout — pages stay Server Components.
 * Below `md` the sidebar is an off-canvas drawer; desktop keeps the inline rail.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();
  const isMobile = useSyncExternalStore(subscribeToMobileShell, isMobileShell, isMobileShellOnServer);

  // Close only after the path changes. GuardedLink can cancel a click while a
  // screen has unsaved changes; the drawer must stay open until navigation happens.
  const [seenPathname, setSeenPathname] = useState(pathname);
  if (pathname !== seenPathname) {
    setSeenPathname(pathname);
    setMobileOpen(false);
  }

  // Drop a leftover open drawer when the viewport widens back to desktop.
  const [seenMobile, setSeenMobile] = useState(isMobile);
  if (isMobile !== seenMobile) {
    setSeenMobile(isMobile);
    if (!isMobile) setMobileOpen(false);
  }

  const closeMobile = useCallback(() => setMobileOpen(false), []);
  const onToggleSidebar = () => {
    if (isMobile) setMobileOpen((open) => !open);
    else setCollapsed((value) => !value);
  };

  const drawerOpen = isMobile && mobileOpen;

  return (
    <ToastProvider>
      <NavigationGuardProvider>
        <div className="flex h-screen overflow-hidden">
          <Sidebar
            collapsed={isMobile ? false : collapsed}
            mobileOpen={drawerOpen}
            concealed={isMobile && !mobileOpen}
            onClose={closeMobile}
            openerRef={toggleRef}
          />
          <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
            <TopBar
              breadcrumb={resolveBreadcrumb(pathname)}
              onToggleSidebar={onToggleSidebar}
              sidebarExpanded={isMobile ? mobileOpen : !collapsed}
              sidebarId={SIDEBAR_ID}
              toggleRef={toggleRef}
            />
            {/* inert keeps the page behind the drawer out of the tab order without changing its scrollbar. */}
            <div className="min-h-0 flex-1 overflow-y-auto" inert={drawerOpen ? true : undefined}>
              {children}
            </div>
          </main>
        </div>
      </NavigationGuardProvider>
    </ToastProvider>
  );
}
