"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import LoginScreen from "@/components/LoginScreen";
import Sidebar from "@/components/Sidebar";
import { AREA_ORDER, Course, DesignVersion, EvaluationSettings, EventType, Grade, ScheduleBlock, Status, STICKER_PACKS, StickerOption, StickerPack, User } from "@/lib/types";

const STORAGE_KEY = "pensum-user";
const LAST_DESIGN_KEY = "pensum-design:last";
const SIDEBAR_OPEN_KEY = "pensum-sidebar-open";
const designStorageKey = (email: string) => `pensum-design:${email}`;
const progressStickerStorageKey = (email: string, packId: string) => `pensum-progress-sticker:${email}:${packId}`;

function readLastDesignVersion(): DesignVersion {
  try {
    return localStorage.getItem(LAST_DESIGN_KEY) === "folia" ? "folia" : "classic";
  } catch {
    return "classic";
  }
}

function readDesignVersion(email: string): DesignVersion {
  const saved = localStorage.getItem(designStorageKey(email));
  if (saved === "folia" || saved === "classic") return saved;
  return readLastDesignVersion();
}

function readProgressStickers(email: string, packs: StickerPack[]): Record<string, string> {
  const choices: Record<string, string> = {};
  for (const pack of packs) {
    const stickerId = localStorage.getItem(progressStickerStorageKey(email, pack.id));
    if (stickerId && pack.stickers.some((sticker) => sticker.id === stickerId)) {
      choices[pack.id] = stickerId;
    }
  }
  return choices;
}

interface AppContextValue {
  user: User;
  designVersion: DesignVersion;
  updateDesignVersion: (version: DesignVersion) => void;
  sidebarOpen: boolean;
  toggleSidebar: () => void;
  stickerPacks: StickerPack[];
  stickersById: Record<string, StickerOption>;
  activeStickerPack: StickerPack;
  progressSticker: StickerOption;
  updateProgressSticker: (stickerId: string) => boolean;
  createStickerPack: (label: string) => Promise<StickerPack>;
  updateStickerPackLabel: (id: string, label: string) => Promise<void>;
  deleteStickerPack: (id: string) => Promise<void>;
  createSticker: (packId: string, label: string, imageData: string) => Promise<StickerOption>;
  updateSticker: (id: string, label: string, imageData?: string) => Promise<void>;
  deleteSticker: (id: string) => Promise<void>;
  courses: Course[];
  statuses: Record<string, Status>;
  stickers: Record<string, string>;
  grades: Grade[];
  evaluationSettings: EvaluationSettings;
  gradesStatus: "loading" | "ready" | "error";
  saveEvaluation: (courseCode: string, cutWeights: number[], convertExisting: boolean) => Promise<{ ok: boolean; error?: string }>;
  scheduleBlocks: ScheduleBlock[];
  eventTypes: EventType[];
  isAdmin: boolean;
  saveEventType: (name: string | null, previous?: string) => Promise<EventType[]>;
  courseByCode: Map<string, Course>;
  coursesByLevel: Map<number, Course[]>;
  creditsByLevel: Map<number, { count: number; credits: number }>;
  lockedCodes: Set<string>;
  totalCredits: number;
  completedCredits: number;
  currentCredits: number;
  currentCount: number;
  pct: number;
  cycleStatus: (code: string, next: Status) => boolean;
  setSticker: (code: string, sticker: string | null) => void;
  addGrade: (
    courseCode: string,
    description: string,
    score: number,
    weight: number,
    cutIndex?: number | null
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteGrade: (id: number) => Promise<void>;
  updateGrade: (grade: Grade, description: string, score: number, weight: number) => Promise<{ ok: boolean; error?: string }>;
  saveScheduleBlock: (block: ScheduleBlock) => Promise<{ ok: boolean; error?: string }>;
  setCancelled: (id: number, occurrence: string, cancelled: boolean) => Promise<void>;
  deleteScheduleBlock: (id: number) => Promise<void>;
  updateCurrentSemester: (semester: number | null) => Promise<void>;
  updateBaselineAverages: (
    semesterAverage: number | null,
    cumulativeAverage: number | null
  ) => Promise<{ ok: boolean; error?: string }>;
  updateStickerPack: (packId: string) => Promise<{ ok: boolean; error?: string }>;
  updateAvatar: (avatarData: string | null) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp debe usarse dentro de <AppProvider>");
  return ctx;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [designVersion, setDesignVersion] = useState<DesignVersion>("classic");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [stickerPacks, setStickerPacks] = useState<StickerPack[]>(STICKER_PACKS);
  const [progressStickers, setProgressStickers] = useState<Record<string, string>>({});
  const [bootstrapped, setBootstrapped] = useState(false);
  const [courses, setCourses] = useState<Course[]>([]);
  const [statuses, setStatuses] = useState<Record<string, Status>>({});
  const [stickers, setStickers] = useState<Record<string, string>>({});
  const [grades, setGrades] = useState<Grade[]>([]);
  const [evaluationSettings, setEvaluationSettings] = useState<EvaluationSettings>({});
  const [gradesStatus, setGradesStatus] = useState<"loading" | "ready" | "error">("loading");
  const [isAdmin, setIsAdmin] = useState(false);
  const [eventTypes, setEventTypes] = useState<EventType[]>([]);
  const [scheduleBlocks, setScheduleBlocks] = useState<ScheduleBlock[]>([]);
  const pendingSaves = useRef<Record<string, Promise<unknown>>>({});

  useEffect(() => {
    let active = true;
    async function restore() {
      try {
        if (active) {
          setDesignVersion(readLastDesignVersion());
          setSidebarOpen(localStorage.getItem(SIDEBAR_OPEN_KEY) !== "false");
        }
        const saved = localStorage.getItem(STORAGE_KEY);
        if (!saved) return;
        const profile = JSON.parse(saved);
        const response = await fetch("/api/login", {cache:"no-store"});
        const session = await response.json();
        if (active && session.email && session.email === profile.email) {
          const nextDesign = readDesignVersion(profile.email);
          localStorage.setItem(LAST_DESIGN_KEY, nextDesign);
          setDesignVersion(nextDesign);
          setProgressStickers(readProgressStickers(profile.email, STICKER_PACKS));
          const syncedProfile = { ...profile, avatarUrl: session.avatarUrl ?? profile.avatarUrl ?? null };
          localStorage.setItem(STORAGE_KEY, JSON.stringify(syncedProfile));
          setUser(syncedProfile);
          setIsAdmin(session.role === "admin");
        }
      } catch {
        // Una sesión sin verificar debe volver a autenticarse.
      } finally {
        if (active) setBootstrapped(true);
      }
    }
    void restore();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!user) return;
    fetch(`/api/pensum?email=${encodeURIComponent(user.email)}`)
      .then((res) => res.json())
      .then((data) => {
        setCourses(data.courses ?? []);
        setStatuses(data.statuses ?? {});
        setStickers(data.stickers ?? {});
      });
    let active = true;
    fetch(`/api/grades?email=${encodeURIComponent(user.email)}`)
      .then(async res => {
        if (!res.ok) throw new Error("No se pudieron cargar las notas.");
        const data = await res.json();
        if (!active) return;
        setGrades(data.grades ?? []);
        setEvaluationSettings(data.evaluationSettings ?? {});
        setGradesStatus("ready");
      })
      .catch(() => { if (active) setGradesStatus("error"); });
    fetch("/api/stickers", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return;
        const data = await res.json();
        if (!active || !Array.isArray(data.packs) || data.packs.length === 0) return;
        setStickerPacks(data.packs);
        setProgressStickers(readProgressStickers(user.email, data.packs));
      })
      .catch(() => {});
    fetch(`/api/schedule?email=${encodeURIComponent(user.email)}`)
      .then(async res => {
        if (!active) return;
        if (res.status === 401) {
          localStorage.removeItem(STORAGE_KEY);
          setUser(null);
          setIsAdmin(false);
          setScheduleBlocks([]);
          setEventTypes([]);
          return;
        }
        if (!res.ok) return;
        const data = await res.json();
        if (!active) return;
        setIsAdmin(data.isAdmin === true);
        setScheduleBlocks(data.blocks ?? []);
        setEventTypes(data.eventTypes ?? []);
      });
    return () => { active = false; };
  }, [user]);

  const stickersById = useMemo<Record<string, StickerOption>>(
    () =>
      Object.fromEntries(
        stickerPacks.flatMap((pack) => pack.stickers.map((sticker) => [sticker.id, sticker]))
      ),
    [stickerPacks]
  );

  const courseByCode = useMemo(() => {
    const map = new Map<string, Course>();
    for (const c of courses) map.set(c.code, c);
    return map;
  }, [courses]);

  const coursesByLevel = useMemo(() => {
    const map = new Map<number, Course[]>();
    for (const c of courses) {
      if (!map.has(c.level)) map.set(c.level, []);
      map.get(c.level)!.push(c);
    }
    for (const list of map.values()) {
      list.sort((a, b) => AREA_ORDER.indexOf(a.area) - AREA_ORDER.indexOf(b.area));
    }
    return map;
  }, [courses]);

  const creditsByLevel = useMemo(() => {
    const map = new Map<number, { count: number; credits: number }>();
    for (const c of courses) {
      const entry = map.get(c.level) ?? { count: 0, credits: 0 };
      entry.count += 1;
      entry.credits += c.credits;
      map.set(c.level, entry);
    }
    return map;
  }, [courses]);

  // Una materia está bloqueada si aún no has visto TODOS sus prerrequisitos.
  const lockedCodes = useMemo(() => {
    const locked = new Set<string>();
    for (const c of courses) {
      if (c.prereqs.length === 0) continue;
      const allDone = c.prereqs.every((code) => statuses[code] === "completed");
      if (!allDone) locked.add(c.code);
    }
    return locked;
  }, [courses, statuses]);

  const totalCredits = useMemo(
    () => courses.reduce((sum, c) => sum + c.credits, 0),
    [courses]
  );

  const completedCredits = useMemo(
    () =>
      courses
        .filter((c) => statuses[c.code] === "completed")
        .reduce((sum, c) => sum + c.credits, 0),
    [courses, statuses]
  );

  const currentCredits = useMemo(
    () =>
      courses
        .filter((c) => statuses[c.code] === "current")
        .reduce((sum, c) => sum + c.credits, 0),
    [courses, statuses]
  );

  const currentCount = useMemo(
    () => Object.values(statuses).filter((s) => s === "current").length,
    [statuses]
  );

  const pct =
    totalCredits > 0 ? Math.min(100, Math.round((completedCredits / totalCredits) * 100)) : 0;

  function handleAuthenticated(nextUser: User) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextUser));
    const nextDesign = readDesignVersion(nextUser.email);
    localStorage.setItem(LAST_DESIGN_KEY, nextDesign);
    setDesignVersion(nextDesign);
    setProgressStickers(readProgressStickers(nextUser.email, stickerPacks));
    setUser(nextUser);
  }

  function updateDesignVersion(version: DesignVersion) {
    if (!user) return;
    localStorage.setItem(designStorageKey(user.email), version);
    localStorage.setItem(LAST_DESIGN_KEY, version);
    setDesignVersion(version);
  }

  function toggleSidebar() {
    setSidebarOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_OPEN_KEY, String(next));
      } catch {
        // Ignorar errores de almacenamiento
      }
      return next;
    });
  }

  function logout() {
    void fetch("/api/login", {method:"DELETE"});
    setIsAdmin(false);
    localStorage.removeItem(STORAGE_KEY);
    localStorage.setItem(LAST_DESIGN_KEY, designVersion);
    setUser(null);
    setProgressStickers({});
    setCourses([]);
    setStatuses({});
    setStickers({});
    setGrades([]);
    setEvaluationSettings({});
    setGradesStatus("loading");
    setScheduleBlocks([]);
    setEventTypes([]);
  }

  const cycleStatus = useCallback(
    (code: string, next: Status): boolean => {
      if (!user) return false;
      if (next !== "pending" && lockedCodes.has(code)) return false;

      setStatuses((prev) => {
        const copy = { ...prev };
        if (next === "pending") delete copy[code];
        else copy[code] = next;
        return copy;
      });

      // La fila se borra al volver a "pending", así que su sticker también
      // deja de aplicar (queda huérfano en la base de datos).
      if (next === "pending") {
        setStickers((prev) => {
          if (!(code in prev)) return prev;
          const copy = { ...prev };
          delete copy[code];
          return copy;
        });
      }

      const email = user.email;
      const previous = pendingSaves.current[code] ?? Promise.resolve();
      pendingSaves.current[code] = previous.then(() =>
        fetch("/api/status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, courseCode: code, status: next }),
        }).catch(() => {})
      );
      return true;
    },
    [user, lockedCodes]
  );

  const setSticker = useCallback(
    (code: string, sticker: string | null) => {
      if (!user) return;

      setStickers((prev) => {
        const copy = { ...prev };
        if (sticker === null) delete copy[code];
        else copy[code] = sticker;
        return copy;
      });

      const email = user.email;
      const previous = pendingSaves.current[code] ?? Promise.resolve();
      pendingSaves.current[code] = previous.then(() =>
        fetch("/api/sticker", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, courseCode: code, sticker }),
        }).catch(() => {})
      );
    },
    [user]
  );

  const addGrade = useCallback(
    async (courseCode: string, description: string, score: number, weight: number, cutIndex?: number | null) => {
      if (!user) return { ok: false, error: "No hay sesión activa." };
      const res = await fetch("/api/grades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: user.email, courseCode, description, score, weight, cutIndex }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) return { ok: false, error: data?.error ?? "Error de servidor." };
      setGrades((prev) => [...prev, data.grade]);
      return { ok: true };
    },
    [user]
  );

  const deleteGrade = useCallback(
    async (id: number) => {
      if (!user) return;
      const res = await fetch(`/api/grades?email=${encodeURIComponent(user.email)}&id=${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("No se pudo eliminar la nota.");
      setGrades((prev) => prev.filter((g) => g.id !== id));
    },
    [user]
  );

  const saveScheduleBlock = useCallback(
    async (block: ScheduleBlock) => {
      if (!user) return { ok: false, error: "No hay sesión activa." };
      const res = await fetch("/api/schedule", {
        method: block.id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: user.email, ...block }),
      });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error ?? "Error de servidor." };
      setScheduleBlocks((prev) => [...prev.filter((b) => b.id !== block.id), ...data.blocks]);
      return { ok: true };
    },
    [user]
  );

  const deleteScheduleBlock = useCallback(
    async (id: number) => {
      if (!user) return;
      const res = await fetch(`/api/schedule?email=${encodeURIComponent(user.email)}&id=${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("No se pudo eliminar.");
      setScheduleBlocks((prev) => prev.filter((b) => b.id !== id));
    },
    [user]
  );

  const updateCurrentSemester = useCallback(
    async (semester: number | null) => {
      if (!user) return;
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: user.email, currentSemester: semester }),
      });
      const data = await res.json();
      if (res.ok) {
        setUser(data.user);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data.user));
      }
    },
    [user]
  );

  const updateBaselineAverages = useCallback(
    async (semesterAverage: number | null, cumulativeAverage: number | null) => {
      if (!user) return { ok: false, error: "No hay sesión activa." };
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: user.email,
          baselineSemesterAverage: semesterAverage,
          baselineAverage: cumulativeAverage,
        }),
      });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error ?? "Error de servidor." };
      setUser(data.user);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data.user));
      return { ok: true };
    },
    [user]
  );

  const updateStickerPack = useCallback(
    async (packId: string) => {
      if (!user) return { ok: false, error: "No hay sesión activa." };
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: user.email, stickerPack: packId }),
      });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error ?? "Error de servidor." };
      setUser(data.user);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data.user));
      return { ok: true };
    },
    [user]
  );

  const updateAvatar = useCallback(
    async (avatarData: string | null) => {
      if (!user) return { ok: false, error: "No hay sesión activa." };
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: user.email, avatarData }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.user) {
        return { ok: false, error: data?.error ?? "No se pudo guardar la foto." };
      }
      setUser(data.user);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data.user));
      return { ok: true };
    },
    [user]
  );

  if (!bootstrapped) return null;

  if (!user) {
    return (
      <LoginScreen
        designVersion={designVersion}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  const activeStickerPack =
    stickerPacks.find((pack) => pack.id === user.stickerPack) ??
    stickerPacks[0] ??
    STICKER_PACKS[0];
  const fallbackSticker =
    stickerPacks.find((pack) => pack.stickers.length > 0)?.stickers[0] ??
    STICKER_PACKS[0].stickers[0];
  const progressSticker =
    activeStickerPack.stickers.find(
      (sticker) => sticker.id === progressStickers[activeStickerPack.id]
    ) ??
    activeStickerPack.stickers.find(
      (sticker) => sticker.id.endsWith("/feliz") || sticker.id.endsWith("/sonriente")
    ) ??
    activeStickerPack.stickers[0] ??
    fallbackSticker;

  const value: AppContextValue = {
    user,
    designVersion,
    updateDesignVersion,
    sidebarOpen,
    toggleSidebar,
    stickerPacks,
    stickersById,
    activeStickerPack,
    progressSticker,
    updateProgressSticker(stickerId) {
      if (!activeStickerPack.stickers.some((sticker) => sticker.id === stickerId)) return false;
      try {
        localStorage.setItem(progressStickerStorageKey(user.email, activeStickerPack.id), stickerId);
      } catch {
        return false;
      }
      setProgressStickers((previous) => ({ ...previous, [activeStickerPack.id]: stickerId }));
      return true;
    },
    async createStickerPack(label) {
      const res = await fetch("/api/stickers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entity: "pack", label }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.pack) {
        throw new Error(data?.error ?? "No se pudo crear el pack.");
      }
      setStickerPacks(data.packs);
      return data.pack as StickerPack;
    },
    async updateStickerPackLabel(id, label) {
      const res = await fetch("/api/stickers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entity: "pack", id, label }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.packs) {
        throw new Error(data?.error ?? "No se pudo editar el pack.");
      }
      setStickerPacks(data.packs);
    },
    async deleteStickerPack(id) {
      const res = await fetch(
        `/api/stickers?entity=pack&id=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.packs) {
        throw new Error(data?.error ?? "No se pudo eliminar el pack.");
      }
      setStickerPacks(data.packs);
      const deletedSet = new Set<string>(data.deletedStickerIds ?? []);
      if (deletedSet.size > 0) {
        setStickers((prev) => {
          const next: Record<string, string> = {};
          for (const [code, stickerId] of Object.entries(prev)) {
            if (!deletedSet.has(stickerId)) next[code] = stickerId;
          }
          return next;
        });
      }
      if (user.stickerPack === id && data.fallbackPackId) {
        const updatedUser = { ...user, stickerPack: data.fallbackPackId };
        setUser(updatedUser);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedUser));
      }
    },
    async createSticker(packId, label, imageData) {
      const res = await fetch("/api/stickers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entity: "sticker", packId, label, imageData }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.sticker) {
        throw new Error(data?.error ?? "No se pudo agregar el sticker.");
      }
      setStickerPacks(data.packs);
      return data.sticker as StickerOption;
    },
    async updateSticker(id, label, imageData) {
      const res = await fetch("/api/stickers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entity: "sticker", id, label, imageData }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.packs) {
        throw new Error(data?.error ?? "No se pudo editar el sticker.");
      }
      setStickerPacks(data.packs);
    },
    async deleteSticker(id) {
      const res = await fetch(
        `/api/stickers?entity=sticker&id=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.packs) {
        throw new Error(data?.error ?? "No se pudo eliminar el sticker.");
      }
      setStickerPacks(data.packs);
      setStickers((prev) => {
        const next: Record<string, string> = {};
        for (const [code, stickerId] of Object.entries(prev)) {
          if (stickerId !== id) next[code] = stickerId;
        }
        return next;
      });
    },
    courses,
    statuses,
    stickers,
    grades,
    evaluationSettings,
    gradesStatus,
    async saveEvaluation(courseCode, cutWeights, convertExisting) {
      const res = await fetch("/api/grades", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: user.email, courseCode, cutWeights, convertExisting }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) return { ok: false, error: data?.error ?? "No se pudo guardar la evaluación." };
      setEvaluationSettings(prev => ({ ...prev, [courseCode]: data.cutWeights }));
      setGrades(prev => [...prev.filter(grade => grade.courseCode !== courseCode), ...data.grades]);
      return { ok: true };
    },
    scheduleBlocks,
    isAdmin,
    eventTypes,
    async saveEventType(name, previous) {
      const res = await fetch("/api/schedule", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: user.email, name, previous }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) throw new Error(data?.error ?? "No se pudo guardar el tipo.");
      setEventTypes(data.eventTypes);
      const types: EventType[] = data.eventTypes;
      setScheduleBlocks(blocks => blocks.map(block => {
        const type = types.find(t => t.id === block.eventTypeId);
        return type ? { ...block, customType: type.name } : block;
      }));
      return types;
    },
    courseByCode,
    coursesByLevel,
    creditsByLevel,
    lockedCodes,
    totalCredits,
    completedCredits,
    currentCredits,
    currentCount,
    pct,
    cycleStatus,
    setSticker,
    addGrade,
    deleteGrade,
    async updateGrade(grade, description, score, weight) {
      const res = await fetch("/api/grades", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: user.email, id: grade.id, cutIndex: grade.cutIndex ?? null, description, score, weight }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) return { ok: false, error: data?.error ?? "No se pudo editar la nota." };
      setGrades(prev => prev.map(item => item.id === grade.id ? data.grade : item));
      return { ok: true };
    },
    saveScheduleBlock,
    async setCancelled(id, occurrence, cancelled) {
      const res = await fetch("/api/schedule", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({email:user.email, id, occurrence, cancelled}),
      });
      if (!res.ok) throw new Error("No se pudo actualizar el evento.");
      const { cancellations } = await res.json();
      setScheduleBlocks(prev => prev.map(b => b.id===id ? {...b, cancellations} : b));
    },
    deleteScheduleBlock,
    updateCurrentSemester,
    updateBaselineAverages,
    updateStickerPack,
    updateAvatar,
    logout,
  };

  return (
    <AppContext.Provider value={value}>
      <div data-design={designVersion} className="relative min-h-screen lg:flex">
        <Sidebar />
        <main className={`min-w-0 flex-1 pb-20 lg:pb-0 ${sidebarOpen ? "" : "lg:pl-14"}`}>{children}</main>
      </div>
    </AppContext.Provider>
  );
}
