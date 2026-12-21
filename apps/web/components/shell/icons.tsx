"use client";

import {
  CalendarBlank,
  FilmStrip,
  GearSix,
  House,
  Plus,
  UsersThree,
  type Icon,
} from "@phosphor-icons/react";
import type { NavKey } from "@/lib/nav";

export const NAV_ICONS: Record<NavKey, Icon> = {
  home: House,
  explainers: FilmStrip,
  create: Plus,
  calendar: CalendarBlank,
  settings: GearSix,
  team: UsersThree,
};
