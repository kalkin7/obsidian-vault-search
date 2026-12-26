export type DashboardLayoutMode =
  | "three-column"
  | "two-column"
  | "single-column";

export interface DashboardLayoutPrefs {
  leftWidth: number;
  rightWidth: number;
  sidebarCollapsed: boolean;
}

export const LEFT_MIN_WIDTH = 210;
export const LEFT_MAX_WIDTH = 260;
export const LEFT_DEFAULT_WIDTH = 236;

export const RIGHT_MIN_WIDTH = 320;
export const RIGHT_MAX_WIDTH = 410;
export const RIGHT_DEFAULT_WIDTH = 360;

export const LAYOUT_THREE_COL_MIN = 1120;
export const LAYOUT_TWO_COL_MIN = 760;

const STORAGE_KEY = "vs-wiki-dashboard-layout-v1";
const BOOKMARKS_STORAGE_KEY = "vs-wiki-dashboard-bookmarks-v1";

export interface DashboardBookmark {
  id: string;
  kind: "wiki" | "turn";
  title: string;
  subtitle: string;
  path?: string;
  conversationId?: string;
  turnId?: string;
  savedAt: string;
}

/** Compute responsive layout mode from the view container's actual inner width. */
export function computeLayoutMode(width: number): DashboardLayoutMode {
  if (!Number.isFinite(width) || width < LAYOUT_TWO_COL_MIN) {
    return "single-column";
  }
  if (width >= LAYOUT_THREE_COL_MIN) {
    return "three-column";
  }
  return "two-column";
}

export function clampLeftWidth(width: number): number {
  if (!Number.isFinite(width)) return LEFT_DEFAULT_WIDTH;
  return Math.max(LEFT_MIN_WIDTH, Math.min(LEFT_MAX_WIDTH, Math.round(width)));
}

export function clampRightWidth(width: number): number {
  if (!Number.isFinite(width)) return RIGHT_DEFAULT_WIDTH;
  return Math.max(
    RIGHT_MIN_WIDTH,
    Math.min(RIGHT_MAX_WIDTH, Math.round(width)),
  );
}

export function defaultLayoutPrefs(): DashboardLayoutPrefs {
  return {
    leftWidth: LEFT_DEFAULT_WIDTH,
    rightWidth: RIGHT_DEFAULT_WIDTH,
    sidebarCollapsed: false,
  };
}

/** Device-local persistence for column widths and sidebar collapse state only.
 *  Guarded against non-DOM environments (mobile bundle / Vitest node). */
export function loadLayoutPrefs(): DashboardLayoutPrefs {
  const defaults = defaultLayoutPrefs();
  if (typeof window === "undefined") return defaults;
  try {
    const raw = window.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<DashboardLayoutPrefs>;
    return {
      leftWidth: clampLeftWidth(Number(parsed.leftWidth ?? defaults.leftWidth)),
      rightWidth: clampRightWidth(
        Number(parsed.rightWidth ?? defaults.rightWidth),
      ),
      sidebarCollapsed: Boolean(parsed.sidebarCollapsed),
    };
  } catch {
    return defaults;
  }
}

export function saveLayoutPrefs(prefs: DashboardLayoutPrefs): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage?.setItem(
      STORAGE_KEY,
      JSON.stringify({
        leftWidth: clampLeftWidth(prefs.leftWidth),
        rightWidth: clampRightWidth(prefs.rightWidth),
        sidebarCollapsed: Boolean(prefs.sidebarCollapsed),
      }),
    );
  } catch {
    // Ignore storage quota or private-mode failures.
  }
}

export function loadDashboardBookmarks(): DashboardBookmark[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage?.getItem(BOOKMARKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is DashboardBookmark =>
        Boolean(item) &&
        typeof item.id === "string" &&
        (item.kind === "wiki" || item.kind === "turn") &&
        typeof item.title === "string",
    );
  } catch {
    return [];
  }
}

export function saveDashboardBookmarks(items: DashboardBookmark[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage?.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota or private-mode failures.
  }
}
