"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { EllipsisVertical, FileText, Image as ImageIcon, LogOut, type LucideIcon } from "lucide-react";
import { Menu } from "@/components/ui/Menu";
import { cn } from "@/lib/utils";
import { Logo } from "./Logo";
import { GuardedLink, useGuardedAction } from "./NavigationGuard";

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

const NAV: NavItem[] = [
  { label: "Content", href: "/content", icon: FileText },
  { label: "Media", href: "/media", icon: ImageIcon },
];

/** Same focusable query as Modal: skip controls that are not actually displayed. */
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]):not([type="file"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function getFocusable(container: HTMLElement | null): HTMLElement[] {
  if (!container) return [];
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => el.getClientRects().length > 0,
  );
}

export const SIDEBAR_ID = "app-sidebar";

interface SidebarProps {
  collapsed: boolean;
  /** Mobile drawer is open. Desktop never sets this; layout there stays inline. */
  mobileOpen: boolean;
  /** Closed mobile drawer, after mount only. Server and desktop renders leave this false. */
  concealed: boolean;
  onClose: () => void;
  openerRef: React.RefObject<HTMLButtonElement | null>;
}

export function Sidebar({ collapsed, mobileOpen, concealed, onClose, openerRef }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const guardedAction = useGuardedAction();
  const asideRef = useRef<HTMLElement>(null);

  // Only runs once any unsaved changes have been confirmed as discarded, so Cancel keeps the session.
  const signOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  };

  useEffect(() => {
    if (!mobileOpen) return;
    const opener = openerRef.current;
    const container = asideRef.current;
    (getFocusable(container)[0] ?? container)?.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      const sidebar = asideRef.current;
      // A confirm dialog (or any other dialog) portaled outside the drawer owns Escape and Tab.
      const foreignDialog = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]')).find(
        (node) => node !== sidebar,
      );
      if (foreignDialog) return;
      // Let the account menu close itself before the drawer does.
      if (event.key === "Escape" && sidebar?.querySelector('[role="menu"]')) return;

      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        return;
      }

      if (event.key !== "Tab") return;
      const items = getFocusable(sidebar);
      if (items.length === 0) {
        event.preventDefault();
        sidebar?.focus({ preventScroll: true });
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const outside = !sidebar?.contains(active);
      if (event.shiftKey && (active === first || active === sidebar || outside)) {
        event.preventDefault();
        last.focus({ preventScroll: true });
      } else if (!event.shiftKey && (active === last || outside)) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
    };

    // The shell scrolls inside <main>, not the body. Lock both so the page behind
    // the drawer stays put, and keep the content scrollbar so the layout does not shift.
    const blockBackgroundScroll = (event: Event) => {
      const sidebar = asideRef.current;
      if (event.target instanceof Node && sidebar?.contains(event.target)) return;
      event.preventDefault();
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("wheel", blockBackgroundScroll, { passive: false });
    document.addEventListener("touchmove", blockBackgroundScroll, { passive: false });
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("wheel", blockBackgroundScroll);
      document.removeEventListener("touchmove", blockBackgroundScroll);
      document.body.style.overflow = previousOverflow;
      opener?.focus({ preventScroll: true });
    };
  }, [mobileOpen, onClose, openerRef]);

  return (
    <>
      {mobileOpen && (
        <div
          data-shell-backdrop=""
          aria-hidden="true"
          className="fixed inset-x-0 bottom-0 top-[var(--shell-topbar-h)] z-[var(--z-modal)] bg-[var(--backdrop)] touch-none overscroll-none md:hidden"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
        />
      )}
      <aside
        id={SIDEBAR_ID}
        ref={asideRef}
        tabIndex={-1}
        role={mobileOpen ? "dialog" : undefined}
        aria-modal={mobileOpen ? true : undefined}
        aria-label={mobileOpen ? "Sidebar" : undefined}
        aria-hidden={concealed ? true : undefined}
        inert={concealed ? true : undefined}
        className={cn(
          "flex h-full shrink-0 flex-col overflow-hidden border-r-[1.5px] border-line bg-page outline-none",
          "transition-[width,transform] duration-200 motion-reduce:transition-none",
          mobileOpen
            ? "max-md:fixed max-md:bottom-0 max-md:left-0 max-md:top-[var(--shell-topbar-h)] max-md:z-[var(--z-modal)] max-md:h-auto max-md:translate-x-0 max-md:shadow-modal motion-safe:max-md:starting:-translate-x-full"
            : "max-md:hidden",
        )}
        style={{ width: collapsed ? "var(--shell-sidebar-w-collapsed)" : "var(--shell-sidebar-w)" }}
      >
        <div
          className={cn(
            "flex h-[var(--shell-topbar-h)] shrink-0 items-center border-b-[1.5px] border-line",
            collapsed ? "justify-center" : "px-4",
          )}
        >
          <GuardedLink href="/content" aria-label="atomity-cms — content">
            <Logo collapsed={collapsed} />
          </GuardedLink>
        </div>

        <nav aria-label="Main" className={cn("flex flex-col gap-px py-2.5", collapsed ? "px-2" : "px-2.5")}>
          {NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <GuardedLink
                key={item.href}
                href={item.href}
                title={item.label}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-md text-[12px] whitespace-nowrap transition-colors",
                  collapsed ? "justify-center py-2" : "px-2.5 py-[6px]",
                  active ? "bg-green font-bold text-ink" : "font-medium text-muted hover:bg-hover hover:text-ink",
                )}
              >
                <item.icon size={14} aria-hidden />
                {!collapsed && item.label}
              </GuardedLink>
            );
          })}
        </nav>

        <div className="flex-1" />

        <div className={cn("flex shrink-0 items-center gap-2.5 border-t border-line py-2.5", collapsed ? "flex-col justify-center px-0" : "px-3")}>
          <span className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-md bg-green font-mono text-[10px] font-bold">
            AD
          </span>
          {!collapsed && (
            <>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[12px] font-bold">Admin</div>
                <div className="text-[10px] text-muted">Administrator</div>
              </div>
              <Menu
                align="right"
                placement="top"
                trigger={(props) => (
                  <button
                    type="button"
                    {...props}
                    aria-label="Account menu"
                    className="cursor-pointer rounded-sm p-1 text-muted hover:bg-hover hover:text-ink"
                  >
                    <EllipsisVertical size={14} />
                  </button>
                )}
                items={[{ label: "Sign out", icon: LogOut, onSelect: () => guardedAction(() => void signOut()) }]}
              />
            </>
          )}
          {collapsed && (
            <button
              type="button"
              aria-label="Sign out"
              title="Sign out"
              onClick={() => guardedAction(() => void signOut())}
              className="cursor-pointer rounded-sm p-1 text-muted hover:bg-hover hover:text-ink"
            >
              <LogOut size={14} aria-hidden />
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
