"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { Activity, ArrowDownToLine, Banknote, ChevronDown, FileText, LayoutDashboard, LogOut, Menu, MessageCircle, PackageCheck, Settings2, ShieldAlert, ShieldCheck, ShoppingBag, Users, Video, X } from "lucide-react";
import { api } from "../lib/api";
import { showToast } from "../lib/toast";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { Button } from "./ui/button";

type AdminIdentity = {
  full_name: string;
  email: string;
  roles: string[];
};

const AdminIdentityContext = createContext<AdminIdentity | null>(null);

let cachedAdminIdentity: AdminIdentity | null = null;

export function useAdminIdentity() {
  return useContext(AdminIdentityContext);
}

const navigationGroups = [
  {
    label: "Command center",
    items: [
      { href: "/admin", label: "Overview", icon: LayoutDashboard },
      { href: "/admin/providers", label: "Provider performance", icon: Activity },
    ],
  },
  {
    label: "CMS",
    items: [
      { href: "/admin/cms", label: "Home content & branding", icon: FileText },
      { href: "/admin/packages", label: "Package settings", icon: Settings2 },
      { href: "/admin/tutorials", label: "Tutorial videos", icon: Video },
    ],
  },
  {
    label: "People & trust",
    items: [
      { href: "/admin/users", label: "User registry", icon: Users },
      { href: "/admin/fraud", label: "Fraud management", icon: ShieldAlert },
      { href: "/admin/support", label: "Support tickets", icon: MessageCircle },
    ],
  },
  {
    label: "Money movement",
    items: [
      { href: "/admin/withdrawals", label: "Manual withdrawals", icon: Banknote },
      { href: "/admin/deposits", label: "Deposit requests", icon: ArrowDownToLine },
      { href: "/admin/package-purchases", label: "Package payments", icon: PackageCheck },
    ],
  },
  {
    label: "Marketplace",
    items: [
      { href: "/admin/marketplace", label: "Products & orders", icon: ShoppingBag },
    ],
  },
];

const expandableNavigationGroups = new Set(["CMS", "People & trust"]);

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname().replace(/\/+$/, "") || "/";
  const router = useRouter();
  const activeExpandableGroups = navigationGroups
    .filter((group) =>
      group.label === "CMS" && group.items.some((item) =>
        pathname === item.href || pathname.startsWith(`${item.href}/`),
      ),
    )
    .map((group) => group.label);
  const [identity, setIdentity] = useState<AdminIdentity | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [expandedNavigationGroups, setExpandedNavigationGroups] = useState<string[]>(() => activeExpandableGroups);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  useEffect(() => {
    if (pathname === "/admin/login") return;
    if (cachedAdminIdentity) {
      setIdentity(cachedAdminIdentity);
      return;
    }

    let active = true;
    api<AdminIdentity>("/auth/admin/me")
      .then((nextIdentity) => {
        cachedAdminIdentity = nextIdentity;
        if (active) setIdentity(nextIdentity);
      })
      .catch(() => {
        if (active) setIdentity(null);
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  async function logout() {
    setLoggingOut(true);
    setLogoutError("");
    try {
      await api<void>("/auth/admin/logout", { method: "POST" });
      cachedAdminIdentity = null;
      showToast({ title: "Signed out", description: "You have been signed out.", variant: "success" });
      router.push("/admin/login");
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : "Unable to sign out.");
      setLoggingOut(false);
    }
  }

  const initials = identity?.full_name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
  const currentPage = navigationGroups
    .flatMap((group) => group.items)
    .find((item) => pathname === item.href || (item.href !== "/admin" && pathname.startsWith(`${item.href}/`)));

  if (pathname === "/admin/login") return <>{children}</>;

  return (
    <AdminIdentityContext.Provider value={identity}>
      <main className="app-shell admin-app-shell">
      <Button
        className="mobile-menu-toggle"
        variant="ghost"
        size="icon"
        type="button"
        aria-label={menuOpen ? "Close admin navigation" : "Open admin navigation"}
        aria-expanded={menuOpen}
        aria-controls="admin-navigation"
        onClick={() => setMenuOpen((open) => !open)}
      >
        <span aria-hidden="true">{menuOpen ? <X /> : <Menu />}</span>
      </Button>
      {menuOpen && (
        <Button
          className="mobile-menu-backdrop"
          variant="ghost"
          type="button"
          aria-label="Close admin navigation"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <aside className={`app-sidebar admin-sidebar${menuOpen ? " is-open" : ""}`}>
        <Link className="brand" href="/admin" onClick={() => setMenuOpen(false)}>
          <i aria-hidden="true">W</i>
          <span className="admin-brand-copy">
            <strong>WorkBit</strong>
            <small className="tagline">Platform operations</small>
          </span>
        </Link>
        <div className="admin-sidebar-divider" aria-hidden="true" />
        <nav id="admin-navigation" aria-label="Admin navigation">
          {navigationGroups.map((group) => {
            if (expandableNavigationGroups.has(group.label)) {
              const expanded = expandedNavigationGroups.includes(group.label);
              const GroupIcon = group.label === "CMS" ? FileText : Users;
              const submenuId = `admin-navigation-${group.label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
              const groupIsActive = group.items.some((item) =>
                pathname === item.href || pathname.startsWith(`${item.href}/`),
              );

              return (
                <div className="admin-nav-group" key={group.label}>
                  <button
                    className={`app-nav-link admin-group-toggle${groupIsActive ? " is-active" : ""}`}
                    type="button"
                    aria-expanded={expanded}
                    aria-controls={submenuId}
                    onClick={() =>
                      setExpandedNavigationGroups((groups) =>
                        expanded
                          ? groups.filter((label) => label !== group.label)
                          : [...groups, group.label],
                      )
                    }
                  >
                    <span className="nav-icon" aria-hidden="true"><GroupIcon size={17} /></span>
                    {group.label}
                    <ChevronDown className="admin-group-chevron" size={16} aria-hidden="true" />
                  </button>
                  {expanded && (
                    <div className="admin-nav-submenu" id={submenuId}>
                      {group.items.map((item) => {
                        const active = pathname === item.href ||
                          pathname.startsWith(`${item.href}/`);
                        return (
                          <Link
                            className={`app-nav-link${active ? " is-active" : ""}`}
                            href={item.href}
                            prefetch={false}
                            aria-current={active ? "page" : undefined}
                            key={item.href}
                            onClick={() => setMenuOpen(false)}
                          >
                            <span className="nav-icon" aria-hidden="true"><item.icon size={17} /></span>
                            {item.label}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <div className="admin-nav-group" key={group.label}>
                  <p className="nav-caption">{group.label}</p>
                  {group.items.map((item) => {
                    const active = pathname === item.href ||
                      (item.href !== "/admin" && pathname.startsWith(`${item.href}/`));
                    return (
                      <Link
                        className={`app-nav-link${active ? " is-active" : ""}`}
                        href={item.href}
                        prefetch={false}
                        aria-current={active ? "page" : undefined}
                        key={item.href}
                        onClick={() => setMenuOpen(false)}
                      >
                        <span className="nav-icon" aria-hidden="true"><item.icon size={17} /></span>
                        {item.label}
                      </Link>
                    );
                  })}
              </div>
            );
          })}
        </nav>
        <div className="sidebar-spacer" />
        {logoutError && <p className="logout-error" role="alert">{logoutError}</p>}
        <div className="sidebar-account">
          <span className="admin-avatar-wrap">
            <Avatar className="user-avatar" aria-hidden="true">
              <AvatarFallback>{initials || "AD"}</AvatarFallback>
            </Avatar>
          </span>
          <span className="sidebar-user-copy">
            <strong>{identity?.full_name || "Loading profile…"}</strong>
            <small>{identity?.roles.join(", ") || "Loading role…"}</small>
          </span>
          <Button
            className="logout-button"
            variant="ghost"
            size="icon"
            onClick={() => void logout()}
            disabled={loggingOut}
            type="button"
            aria-label={loggingOut ? "Signing out" : "Sign out"}
          >
            {loggingOut ? <span aria-hidden="true">…</span> : <LogOut size={16} />}
          </Button>
        </div>
      </aside>
      <section className="app-content admin-app-content">
        <header className="admin-console-topbar">
          <div>
            <p>WORKBIT <span>/</span> ADMIN CONSOLE</p>
            <strong>{currentPage?.label ?? "Operations"}</strong>
          </div>
          <div className="admin-console-session">
            <span className="admin-console-secure"><ShieldCheck size={15} /> Secure admin session</span>
            <span className="admin-console-user">{identity?.full_name || "Loading profile…"}</span>
          </div>
        </header>
        {children}
      </section>
      </main>
    </AdminIdentityContext.Provider>
  );
}
