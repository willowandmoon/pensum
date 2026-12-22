import { DAY_LABELS } from "@/lib/types";

export interface PlannerSlot {
  dayOfWeek: number; // 0 = Lun ... 6 = Dom
  startTime: string; // "08:00"
  endTime: string; // "10:00"
}

export interface PlannerGroup {
  id: string;
  label: string;
  note?: string;
  slots: PlannerSlot[];
}

export interface PlannerCourse {
  courseCode: string;
  enabled: boolean;
  groups: PlannerGroup[];
}

export interface PlannerSavedOption {
  id: string;
  name: string;
  selections: Record<string, string>;
}

export interface PlannerData {
  courses: PlannerCourse[];
  options: PlannerSavedOption[];
}

export interface PlannerBlock {
  courseCode: string;
  groupId: string;
  groupLabel: string;
  note?: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  hasConflict: boolean;
}

export interface ConflictPair {
  codeA: string;
  groupA: string;
  codeB: string;
  groupB: string;
  dayOfWeek: number;
  overlapStart: string;
  overlapEnd: string;
}

export interface ScheduleMetrics {
  daysCount: number;
  activeDays: number[];
  earliestStart: number | null; // minutes
  latestEnd: number | null; // minutes
  gapMinutes: number;
}

export interface GeneratedSchedule {
  selections: Record<string, string>;
  blocks: PlannerBlock[];
  metrics: ScheduleMetrics;
}

export type SortMode = "fewest-days" | "fewest-gaps" | "latest-start" | "earliest-end";

export interface BlockedWindow {
  enabled: boolean;
  days: number[]; // 0 = Lun ... 6 = Dom
  startTime: string;
  endTime: string;
}

export const EMPTY_PLANNER: PlannerData = { courses: [], options: [] };
export const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function timeToMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

export function minutesToTime(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function slotsOverlap(a: PlannerSlot, b: PlannerSlot): boolean {
  if (a.dayOfWeek !== b.dayOfWeek) return false;
  return timeToMinutes(a.startTime) < timeToMinutes(b.endTime) &&
    timeToMinutes(b.startTime) < timeToMinutes(a.endTime);
}

export function groupsConflict(a: PlannerGroup, b: PlannerGroup): boolean {
  for (const sa of a.slots) {
    for (const sb of b.slots) {
      if (slotsOverlap(sa, sb)) return true;
    }
  }
  return false;
}

export function groupHitsBlockedWindow(
  group: PlannerGroup,
  blocked?: BlockedWindow | null
): boolean {
  if (!blocked || !blocked.enabled || blocked.days.length === 0) return false;
  if (!TIME_RE.test(blocked.startTime) || !TIME_RE.test(blocked.endTime)) return false;
  const bStart = timeToMinutes(blocked.startTime);
  const bEnd = timeToMinutes(blocked.endTime);
  if (bEnd <= bStart) return false;
  return group.slots.some(
    (s) =>
      blocked.days.includes(s.dayOfWeek) &&
      timeToMinutes(s.startTime) < bEnd &&
      bStart < timeToMinutes(s.endTime)
  );
}

export function formatGroupSlots(slots: PlannerSlot[]): string {
  if (!slots.length) return "Sin horario";
  const sorted = [...slots].sort(
    (a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime)
  );
  const byTime = new Map<string, number[]>();
  for (const s of sorted) {
    const key = `${s.startTime}–${s.endTime}`;
    const list = byTime.get(key) ?? [];
    list.push(s.dayOfWeek);
    byTime.set(key, list);
  }
  return [...byTime.entries()]
    .map(([range, days]) => `${days.map((d) => DAY_LABELS[d]).join("/")} ${range}`)
    .join(" · ");
}

export function computeMetrics(blocks: PlannerBlock[]): ScheduleMetrics {
  if (!blocks.length) {
    return { daysCount: 0, activeDays: [], earliestStart: null, latestEnd: null, gapMinutes: 0 };
  }
  const byDay = new Map<number, { start: number; end: number }[]>();
  let earliest = Infinity;
  let latest = -Infinity;

  for (const b of blocks) {
    const start = timeToMinutes(b.startTime);
    const end = timeToMinutes(b.endTime);
    if (start < earliest) earliest = start;
    if (end > latest) latest = end;
    const list = byDay.get(b.dayOfWeek) ?? [];
    list.push({ start, end });
    byDay.set(b.dayOfWeek, list);
  }

  let gapMinutes = 0;
  for (const list of byDay.values()) {
    list.sort((a, b) => a.start - b.start);
    let prevEnd = list[0].end;
    for (let i = 1; i < list.length; i++) {
      if (list[i].start > prevEnd) {
        gapMinutes += list[i].start - prevEnd;
      }
      if (list[i].end > prevEnd) prevEnd = list[i].end;
    }
  }

  const activeDays = [...byDay.keys()].sort((a, b) => a - b);
  return {
    daysCount: activeDays.length,
    activeDays,
    earliestStart: earliest,
    latestEnd: latest,
    gapMinutes,
  };
}

export function buildScheduleBlocks(
  courses: PlannerCourse[],
  selections: Record<string, string>
): { blocks: PlannerBlock[]; conflicts: ConflictPair[]; metrics: ScheduleMetrics } {
  const courseMap = new Map(courses.map((c) => [c.courseCode, c]));
  const raw: PlannerBlock[] = [];

  for (const [courseCode, groupId] of Object.entries(selections)) {
    const course = courseMap.get(courseCode);
    const group = course?.groups.find((g) => g.id === groupId);
    if (!course || !group) continue;
    for (const slot of group.slots) {
      raw.push({
        courseCode,
        groupId: group.id,
        groupLabel: group.label,
        note: group.note,
        dayOfWeek: slot.dayOfWeek,
        startTime: slot.startTime,
        endTime: slot.endTime,
        hasConflict: false,
      });
    }
  }

  const conflicts: ConflictPair[] = [];
  for (let i = 0; i < raw.length; i++) {
    for (let j = i + 1; j < raw.length; j++) {
      const a = raw[i];
      const b = raw[j];
      if (a.courseCode === b.courseCode) continue;
      if (slotsOverlap(a, b)) {
        a.hasConflict = true;
        b.hasConflict = true;
        const overlapStart = minutesToTime(
          Math.max(timeToMinutes(a.startTime), timeToMinutes(b.startTime))
        );
        const overlapEnd = minutesToTime(
          Math.min(timeToMinutes(a.endTime), timeToMinutes(b.endTime))
        );
        conflicts.push({
          codeA: a.courseCode,
          groupA: a.groupLabel,
          codeB: b.courseCode,
          groupB: b.groupLabel,
          dayOfWeek: a.dayOfWeek,
          overlapStart,
          overlapEnd,
        });
      }
    }
  }

  return {
    blocks: raw,
    conflicts,
    metrics: computeMetrics(raw),
  };
}

export function generateCombinations(
  courses: PlannerCourse[],
  limit = 120,
  blocked?: BlockedWindow | null
): {
  schedules: GeneratedSchedule[];
  truncated: boolean;
  missingGroupCodes: string[];
  blockedOutCodes: string[];
  blockingPairs: Array<{ codeA: string; codeB: string }>;
} {
  const enabled = courses.filter((c) => c.enabled);
  const missingGroupCodes = enabled
    .filter((c) => c.groups.length === 0)
    .map((c) => c.courseCode);

  const filteredByWindow = enabled
    .filter((c) => c.groups.length > 0)
    .map((c) => ({
      ...c,
      groups: c.groups.filter((g) => !groupHitsBlockedWindow(g, blocked)),
    }));

  const blockedOutCodes = filteredByWindow
    .filter((c) => c.groups.length === 0)
    .map((c) => c.courseCode);

  if (blockedOutCodes.length > 0) {
    return {
      schedules: [],
      truncated: false,
      missingGroupCodes,
      blockedOutCodes,
      blockingPairs: [],
    };
  }

  const active = filteredByWindow
    // Ordenar primero las materias con menos grupos reduce el árbol de búsqueda.
    .sort((a, b) => a.groups.length - b.groups.length);

  if (active.length === 0) {
    return {
      schedules: [],
      truncated: false,
      missingGroupCodes,
      blockedOutCodes: [],
      blockingPairs: [],
    };
  }

  const schedules: GeneratedSchedule[] = [];
  let truncated = false;
  const chosen: Array<{ courseCode: string; group: PlannerGroup }> = [];

  function backtrack(index: number) {
    if (schedules.length >= limit) {
      truncated = true;
      return;
    }
    if (index === active.length) {
      const selections: Record<string, string> = {};
      const blocks: PlannerBlock[] = [];
      for (const item of chosen) {
        selections[item.courseCode] = item.group.id;
        for (const slot of item.group.slots) {
          blocks.push({
            courseCode: item.courseCode,
            groupId: item.group.id,
            groupLabel: item.group.label,
            note: item.group.note,
            dayOfWeek: slot.dayOfWeek,
            startTime: slot.startTime,
            endTime: slot.endTime,
            hasConflict: false,
          });
        }
      }
      schedules.push({
        selections,
        blocks,
        metrics: computeMetrics(blocks),
      });
      return;
    }

    const current = active[index];
    for (const group of current.groups) {
      let clashes = false;
      for (const prev of chosen) {
        if (groupsConflict(prev.group, group)) {
          clashes = true;
          break;
        }
      }
      if (clashes) continue;
      chosen.push({ courseCode: current.courseCode, group });
      backtrack(index + 1);
      chosen.pop();
      if (truncated) return;
    }
  }

  backtrack(0);

  const blockingPairs: Array<{ codeA: string; codeB: string }> = [];
  if (schedules.length === 0 && active.length >= 2) {
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        const allConflict = active[i].groups.every((ga) =>
          active[j].groups.every((gb) => groupsConflict(ga, gb))
        );
        if (allConflict) {
          blockingPairs.push({ codeA: active[i].courseCode, codeB: active[j].courseCode });
        }
      }
    }
  }

  return { schedules, truncated, missingGroupCodes, blockedOutCodes: [], blockingPairs };
}

export function sortSchedules(schedules: GeneratedSchedule[], mode: SortMode): GeneratedSchedule[] {
  return [...schedules].sort((a, b) => {
    const ma = a.metrics;
    const mb = b.metrics;
    if (mode === "fewest-days") {
      return ma.daysCount - mb.daysCount || ma.gapMinutes - mb.gapMinutes;
    }
    if (mode === "fewest-gaps") {
      return ma.gapMinutes - mb.gapMinutes || ma.daysCount - mb.daysCount;
    }
    if (mode === "latest-start") {
      return (mb.earliestStart ?? 0) - (ma.earliestStart ?? 0) || ma.daysCount - mb.daysCount;
    }
    return (ma.latestEnd ?? 9999) - (mb.latestEnd ?? 9999) || ma.daysCount - mb.daysCount;
  });
}

export function sanitizePlannerData(raw: unknown): PlannerData | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.courses) || !Array.isArray(obj.options)) return null;
  if (obj.courses.length > 30 || obj.options.length > 30) return null;

  const seenCourses = new Set<string>();
  const courses: PlannerCourse[] = [];

  for (const item of obj.courses) {
    if (!item || typeof item !== "object") return null;
    const c = item as Record<string, unknown>;
    const courseCode = typeof c.courseCode === "string" ? c.courseCode.trim() : "";
    if (!courseCode || courseCode.length > 32 || seenCourses.has(courseCode)) return null;
    if (!Array.isArray(c.groups) || c.groups.length > 20) return null;
    seenCourses.add(courseCode);

    const seenGroups = new Set<string>();
    const groups: PlannerGroup[] = [];
    for (const gItem of c.groups) {
      if (!gItem || typeof gItem !== "object") return null;
      const g = gItem as Record<string, unknown>;
      const id = typeof g.id === "string" ? g.id.trim() : "";
      const label = typeof g.label === "string" ? g.label.trim().slice(0, 60) : "";
      const note = typeof g.note === "string" ? g.note.trim().slice(0, 80) : undefined;
      if (!id || id.length > 64 || !label || seenGroups.has(id)) return null;
      if (!Array.isArray(g.slots) || g.slots.length === 0 || g.slots.length > 14) return null;
      seenGroups.add(id);

      const slots: PlannerSlot[] = [];
      for (const sItem of g.slots) {
        if (!sItem || typeof sItem !== "object") return null;
        const s = sItem as Record<string, unknown>;
        const dayOfWeek = typeof s.dayOfWeek === "number" ? s.dayOfWeek : -1;
        const startTime = typeof s.startTime === "string" ? s.startTime : "";
        const endTime = typeof s.endTime === "string" ? s.endTime : "";
        if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) return null;
        if (!TIME_RE.test(startTime) || !TIME_RE.test(endTime)) return null;
        if (timeToMinutes(endTime) <= timeToMinutes(startTime)) return null;
        slots.push({ dayOfWeek, startTime, endTime });
      }
      groups.push(note ? { id, label, note, slots } : { id, label, slots });
    }

    courses.push({
      courseCode,
      enabled: c.enabled !== false,
      groups,
    });
  }

  const validGroupIds = new Map(
    courses.map((c) => [c.courseCode, new Set(c.groups.map((g) => g.id))])
  );

  const seenOptions = new Set<string>();
  const options: PlannerSavedOption[] = [];
  for (const oItem of obj.options) {
    if (!oItem || typeof oItem !== "object") return null;
    const o = oItem as Record<string, unknown>;
    const id = typeof o.id === "string" ? o.id.trim() : "";
    const name = typeof o.name === "string" ? o.name.trim().slice(0, 60) : "";
    if (!id || id.length > 64 || !name || seenOptions.has(id)) return null;
    if (!o.selections || typeof o.selections !== "object" || Array.isArray(o.selections)) return null;
    seenOptions.add(id);

    const selections: Record<string, string> = {};
    for (const [code, gid] of Object.entries(o.selections as Record<string, unknown>)) {
      if (typeof gid === "string" && validGroupIds.get(code)?.has(gid)) {
        selections[code] = gid;
      }
    }
    options.push({ id, name, selections });
  }

  return { courses, options };
}
