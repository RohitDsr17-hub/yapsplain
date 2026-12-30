/** The app's main sections. One list drives the laptop sidebar and the phone tab bar,
 *  so both always agree (and the native apps can copy it later). */
export type NavKey =
  | "home"
  | "explainers"
  | "create"
  | "calendar"
  | "settings"
  | "team";

export interface NavItem {
  key: NavKey;
  label: string;
  href: string;
}

export const NAV: Record<NavKey, NavItem> = {
  home: { key: "home", label: "Home", href: "/" },
  explainers: { key: "explainers", label: "Explainers", href: "/explainers" },
  create: { key: "create", label: "Create", href: "/create" },
  calendar: { key: "calendar", label: "Calendar", href: "/calendar" },
  settings: { key: "settings", label: "Settings", href: "/settings" },
  team: { key: "team", label: "Team", href: "/team" },
};

/** Laptop sidebar, top to bottom. Team is admin-only once sign-in exists (F09/F11). */
export const SIDEBAR: NavItem[] = [
  NAV.home,
  NAV.explainers,
  NAV.calendar,
  NAV.settings,
  NAV.team,
];

/** Phone bottom tab bar, left to right. Create is the big centre button; Profile opens Settings. */
export const TAB_BAR: NavItem[] = [
  NAV.home,
  NAV.explainers,
  NAV.create,
  NAV.calendar,
  { ...NAV.settings, label: "Profile" },
];

/** True when `pathname` is inside the section at `href`. Home only matches "/" exactly. */
export function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
