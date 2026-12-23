"use client";

import Dropdown from "@/components/Dropdown";

import { useEffect, useMemo, useRef, useState } from "react";
import ConfirmDialog from "@/components/ConfirmDialog";
import SchedulePicker from "@/components/SchedulePicker";
import Link from "next/link";
import { useApp } from "@/lib/AppContext";
import { AREA_INFO, DAY_LABELS } from "@/lib/types";
import type { ScheduleBlock, Slot } from "@/lib/types";

const START_HOUR = 6;
const END_HOUR = 22;


function timeToMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

const labels = { class: "Clase", task: "Entrega", exam: "Examen" };
const colors = { class: "bg-blue-100", task: "bg-amber-100", exam: "bg-pink-100" };
const btn = "rounded-xl border border-ink px-3 py-2 text-sm font-bold transition hover:bg-paper-deep";
const field = "mt-1 block w-full rounded-xl border border-ink bg-white p-2 font-semibold";
const keyOf = (date: Date) => [date.getFullYear(), String(date.getMonth()+1).padStart(2,"0"), String(date.getDate()).padStart(2,"0")].join("-");
const weekday = (date: Date) => (date.getDay()+6)%7;
const shift = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate()+n, 12);
const short = (d: Date) => d.toLocaleDateString("es-CO", {day:"numeric", month:"short"});
const timestamp = (b: ScheduleBlock) => new Date(b.date+"T"+b.startTime).getTime();

export default function CalendarioPage() {
  const { isAdmin, designVersion, setCancelled, eventTypes, courses, statuses, scheduleBlocks, saveScheduleBlock, deleteScheduleBlock } = useApp();
  const isFolia = designVersion === "folia";
  const [view,setView] = useState("Semana");
  const [grid,setGrid] = useState(true);
  const [slots,setSlots] = useState<Slot[]>([]);
  const [different,setDifferent] = useState(false);
  const [now,setNow] = useState(() => new Date());
  const [cursor,setCursor] = useState(now);
  const [draft,setDraft] = useState<ScheduleBlock | null>(null);
  const [occurrence,setOccurrence] = useState("");
  const [action,setAction] = useState<"delete"|"cancel"|null>(null);
  const original = scheduleBlocks.find(b=>b.id===draft?.id);
  const selectedType = eventTypes.find(type => type.id === draft?.eventTypeId);
  const [error,setError] = useState("");
  const [saving,setSaving] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [dayWindowStart, setDayWindowStart] = useState(() => Math.min(weekday(new Date()), 4));
  const modal = useRef<HTMLDialogElement>(null);
  const monthScrollRef = useRef<HTMLElement>(null);
  const weekScrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  const month = view === "Mes";
  const todayStartCol = Math.min(weekday(now), 4);

  function getActiveScrollContainer(): HTMLElement | null {
    return month ? monthScrollRef.current : weekScrollRef.current;
  }

  function getDayColWidth(container: HTMLElement, isWeek: boolean) {
    return (container.scrollWidth - (isWeek ? 52 : 0)) / 7;
  }

  function scrollToDayCol(col: number, behavior: ScrollBehavior = "auto") {
    const container = getActiveScrollContainer();
    if (!container) return;
    const clamped = Math.min(4, Math.max(0, col));
    const colWidth = getDayColWidth(container, !month);
    if (colWidth <= 0) return;
    container.scrollTo({ left: Math.round(clamped * colWidth), behavior });
    setDayWindowStart(clamped);
  }

  function handleHorizontalScroll(container: HTMLElement, isWeek: boolean) {
    if (!isMobile) return;
    const colWidth = getDayColWidth(container, isWeek);
    if (colWidth <= 0) return;
    const col = Math.min(4, Math.max(0, Math.round(container.scrollLeft / colWidth)));
    setDayWindowStart(col);
  }

  function shiftMobileDays(delta: number) {
    scrollToDayCol(dayWindowStart + delta, "smooth");
  }

  useEffect(() => {
    if (!isMobile || !grid) return;
    const frame = requestAnimationFrame(() => {
      const container = month ? monthScrollRef.current : weekScrollRef.current;
      if (!container) return;
      const colWidth = (container.scrollWidth - (!month ? 52 : 0)) / 7;
      if (colWidth <= 0) return;
      container.scrollTo({ left: Math.round(todayStartCol * colWidth), behavior: "auto" });
      setDayWindowStart(todayStartCol);
    });
    return () => cancelAnimationFrame(frame);
  }, [isMobile, month, grid, todayStartCol]);
  const first = month ? new Date(cursor.getFullYear(),cursor.getMonth(),1,12) : shift(cursor,-weekday(cursor));
  const count = month ? new Date(cursor.getFullYear(),cursor.getMonth()+1,0).getDate() : 7;
  const days = Array.from({length:count},(_,i)=>shift(first,i));
  const currentCourses = useMemo(() => courses.filter(c=>statuses[c.code]==="current"),[courses,statuses]);
  const sorted = [...scheduleBlocks].sort((a,b)=>a.startTime.localeCompare(b.startTime));
  const upcoming = sorted.filter(b=>b.date && !b.cancellations?.[b.date] && timestamp(b)>=+now-60000)
    .sort((a,b)=>timestamp(a)-timestamp(b)).slice(0,4);
  function open(b?: ScheduleBlock, d=cursor) {
    setError("");
    setOccurrence(b?.date || keyOf(d));
    setDifferent(false);
    setSlots([{dayOfWeek:b?.dayOfWeek??weekday(d),startTime:b?.startTime??"07:00",endTime:b && !b.date?b.endTime:"09:00"}]);
    const defaultType = eventTypes.find(type => type.kind === "class") ?? eventTypes[0];
    setDraft(b ?? { id:0, kind:defaultType?.kind ?? "task", eventTypeId:defaultType?.id ?? "", customType:defaultType?.name ?? "", courseCode:currentCourses[0]?.code ?? "",
      title:"", date:keyOf(d), dayOfWeek:weekday(d), startTime:"07:00", endTime:"09:00" });
    modal.current?.showModal();
  }
  async function submit(operation:"save"|"delete"|"cancel"="save") {
    if (!draft || saving) return;
    setError("");
    setSaving(true);
    try {
      if (operation==="cancel") {
        await setCancelled(draft.id, occurrence, !draft.cancelled);
      } else if (operation==="delete") {
        await deleteScheduleBlock(draft.id);
      } else {
        if (!selectedType) return setError("Selecciona un tipo disponible.");
        if (!draft.courseCode) return setError("Selecciona una materia.");
        if (draft.kind==="class" && !slots.length) return setError("Selecciona al menos un día.");
        const times = different ? slots : slots.map(s=>({...slots[0],dayOfWeek:s.dayOfWeek}));
        const result = await saveScheduleBlock(draft.kind==="class" ? {...draft,...times[0],slots:times} : draft);
        if (!result.ok) return setError(result.error ?? "No se pudo guardar.");
        if (draft.kind !== "class") {
          setCursor(new Date(draft.date+"T12:00"));

        }
      }
      modal.current?.close();
    } catch {
      setError("No se pudo actualizar el horario. Intenta de nuevo.");
    } finally {
      setSaving(false);
    }
  }
  function navigate(n:number) {
    setCursor(month ? new Date(cursor.getFullYear(),cursor.getMonth()+n,1,12) : shift(cursor,n*7));
  }

  // Zoom de la grilla del horario (mismo control que el tablero del Pensum).
  const [zoom, setZoom] = useState(1);
  const courseByCode = useMemo(() => {
    const map = new Map<string, (typeof courses)[number]>();
    for (const c of courses) map.set(c.code, c);
    return map;
  }, [courses]);

  const weekly=sorted.filter(b=>!b.date);
  const startHour=Math.min(START_HOUR,...weekly.map(b=>Math.floor(timeToMinutes(b.startTime)/60)));
  const endHour=Math.max(END_HOUR,...weekly.map(b=>Math.ceil(timeToMinutes(b.endTime)/60)));
  const hours=Array.from({length:endHour-startHour},(_,i)=>startHour+i);
  const rowHeight=38*zoom;
  function itemsFor(d:Date) {
    const key=keyOf(d);
    return sorted.flatMap((b):ScheduleBlock[]=>{
      const snapshot=b.cancellations?.[key];
      if (snapshot) return [{...b,...snapshot,cancelled:true}];
      return (b.date ? b.date===key : b.dayOfWeek===weekday(d)) ? [b] : [];
    }).sort((a,b)=>a.startTime.localeCompare(b.startTime));
  }
  const description=(b:ScheduleBlock)=>[b.cancelled?"Cancelado":"",b.customType||labels[b.kind],b.title,courseByCode.get(b.courseCode)?.name,b.startTime,b.date?"":b.endTime].filter(Boolean).join(" · ");
  const tone=(b:ScheduleBlock)=>b.cancelled?"bg-stone-200 text-stone-700 border-dashed":(b.eventTypeId && !["class","task","exam"].includes(b.eventTypeId))?"bg-violet-100":colors[b.kind];

  return (
    <div className="mx-auto w-full max-w-[1700px] px-4 py-6 sm:px-6 sm:py-7 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="font-display text-2xl font-bold">Mi horario</h1>
          <p className="text-sm font-semibold text-ink/70">Eventos semanales y recordatorios</p>
        </div>
        <button className={btn + (isFolia ? " bg-grass text-white shadow-hard-sm" : " !border-cobalt bg-cobalt text-white hover:!bg-cobalt/90 shadow-sm")} onClick={()=>open()}>+ Agendar</button>
      </div>
      {upcoming.length>0 && <section className="mb-5">
        <h2 className="font-bold mb-2">Próximos recordatorios</h2>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {upcoming.map(b=><button key={b.id} onClick={()=>open(b)} className={btn+" text-left "+tone(b)}>
            <span className="text-xs">{b.customType||labels[b.kind]} · {keyOf(now)===b.date?"Hoy":keyOf(shift(now,1))===b.date?"Mañana":short(new Date(timestamp(b)))} · {b.startTime}</span>
            <strong className="block truncate">{b.title}</strong>
            <span className="block truncate text-xs">{courseByCode.get(b.courseCode)?.name}</span>
          </button>)}
        </div>
      </section>}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className={isFolia ? "flex gap-1" : "flex gap-1 rounded-xl border border-[#d9caa8] bg-cream p-1"}>
          {["Semana","Mes"].map(v=><button key={v} aria-pressed={view===v} className={isFolia ? btn+(view===v?" bg-ink text-cream":" bg-cream") : `rounded-lg px-3 py-1.5 text-xs font-bold transition ${view===v ? "bg-cobalt text-cream" : "text-ink/70 hover:bg-paper-deep"}`} onClick={()=>setView(v)}>{v}</button>)}
        </div>
        <div className={isFolia ? "flex gap-1" : "flex gap-1 rounded-xl border border-[#d9caa8] bg-cream p-1"}>
          {["Lista","Cuadrícula"].map((v,i)=><button key={v} aria-pressed={grid===!!i} className={isFolia ? btn+(grid===!!i?" bg-cobalt text-white":" bg-cream") : `rounded-lg px-3 py-1.5 text-xs font-bold transition ${grid===!!i ? "bg-cobalt text-cream" : "text-ink/70 hover:bg-paper-deep"}`} onClick={()=>setGrid(!!i)}>{v}</button>)}
        </div>
        {<div className="flex flex-wrap items-center gap-2 text-sm font-bold">
          <button className={isFolia ? btn : "rounded-xl border border-[#d9caa8] bg-cream px-3 py-1.5 text-xs font-bold hover:bg-paper-deep"} onClick={()=>{setCursor(new Date()); if (isMobile && grid) scrollToDayCol(todayStartCol, "smooth")}}>Hoy</button>
          <button aria-label="Anterior" className={isFolia ? btn : "rounded-xl border border-[#d9caa8] bg-cream px-2.5 py-1.5 text-xs font-bold hover:bg-paper-deep"} onClick={()=>navigate(-1)}>‹</button>
          <span aria-live="polite" className="text-xs sm:text-sm">{month ? first.toLocaleDateString("es-CO",{month:"long",year:"numeric"}) : short(first)+" – "+short(days[6])+" "+days[6].getFullYear()}</span>
          <button aria-label="Siguiente" className={isFolia ? btn : "rounded-xl border border-[#d9caa8] bg-cream px-2.5 py-1.5 text-xs font-bold hover:bg-paper-deep"} onClick={()=>navigate(1)}>›</button>
        </div>}
      </div>
      {grid && (
        <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl border-2 border-ink bg-cream px-2.5 py-1.5 text-xs font-bold shadow-hard-sm md:hidden">
          <button
            type="button"
            aria-label="Ver días anteriores"
            disabled={dayWindowStart <= 0}
            onClick={() => shiftMobileDays(-2)}
            className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-ink bg-paper-deep text-sm font-bold disabled:opacity-35"
          >
            ‹
          </button>
          <span className="text-center text-ink">
            {DAY_LABELS[dayWindowStart]} – {DAY_LABELS[dayWindowStart + 2]}
            <span className="ml-1.5 font-semibold text-ink/55">· desliza</span>
          </span>
          <button
            type="button"
            aria-label="Ver días siguientes"
            disabled={dayWindowStart >= 4}
            onClick={() => shiftMobileDays(2)}
            className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-ink bg-paper-deep text-sm font-bold disabled:opacity-35"
          >
            ›
          </button>
        </div>
      )}
      <dialog ref={modal} onCancel={e=>{if(saving)e.preventDefault()}} className="m-auto w-[min(92vw,460px)] rounded-3xl border-2 border-ink bg-cream p-5 shadow-hard backdrop:bg-black/40">
        {draft && <form className="grid gap-3 text-sm font-bold" onSubmit={e=>{e.preventDefault();void submit()}}>
          <h2 className="font-display text-xl">{draft.cancelled?"Evento cancelado":draft.id?"Editar evento":"Nuevo evento"}</h2>
          {draft.cancelled ? <p className="rounded-xl bg-paper p-3">{description(draft)} · {occurrence.split("-").reverse().join("/")}</p> :
          <fieldset disabled={saving} className="grid gap-3">
            <Dropdown label="Tipo" placeholder="Selecciona un tipo"
              value={draft.eventTypeId ?? ""}
              options={eventTypes.map(type => ({value:type.id, label:type.name}))}
              onChange={value=>{
                const type = eventTypes.find(t => t.id === value);
                if (!type) return;
                setDraft({...draft,eventTypeId:type.id,customType:type.name,kind:type.kind ?? "task",
                  date:draft.date||keyOf(new Date(occurrence+"T12:00"))});
              }}/>
            {!eventTypes.length && <p className="text-xs text-ink/65">
              {isAdmin ? <Link href="/ajustes" className="text-cobalt underline">Agrega un tipo de evento en Ajustes</Link>
                : "El administrador debe agregar tipos de evento."}
            </p>}
            {draft.id !== 0 && !selectedType && <p className="text-xs text-ink/65">
              El tipo anterior ({draft.customType || labels[draft.kind]}) ya no está disponible. Selecciona otro para editar el evento.
            </p>}
            <Dropdown label="Materia" placeholder="Selecciona una materia" search="Buscar por nombre o código"
              value={draft.courseCode} onChange={courseCode=>setDraft({...draft,courseCode})}
              options={[...currentCourses,...courses.filter(c=>statuses[c.code]!=="current")].map(c=>({
                value:c.code,label:c.name,group:statuses[c.code]==="current"?"En curso":"Otras materias"
              }))}/>
            {selectedType && selectedType.kind === null && <Dropdown label="Repetición" value={draft.kind}
              options={[{value:"task",label:"Una vez"},{value:"class",label:"Cada semana"}]}
              onChange={value=>setDraft({...draft,kind:value==="class"?"class":"task"})}/>}
            {draft.kind==="class" ? <>
              <div>Repetir cada semana</div>
              <div className="grid grid-cols-7 gap-1">
                {DAY_LABELS.map((label,i)=>{
                  const active=slots.some(s=>s.dayOfWeek===i);
                  return <button key={label} type="button" aria-pressed={active}
                    className={"rounded-lg border-2 border-ink py-2 text-xs "+(active?"bg-cobalt text-white":"bg-white")}
                    onClick={()=>setSlots(active ? slots.filter(s=>s.dayOfWeek!==i) :
                      [...slots,{dayOfWeek:i,startTime:slots[0]?.startTime??draft.startTime,endTime:slots[0]?.endTime??draft.endTime}])}>{label}</button>
                })}
              </div>
              {slots.length>1 && <label className="flex items-center gap-2">
                <input type="checkbox" checked={different} onChange={e=>setDifferent(e.target.checked)}/> Horario diferente por día
              </label>}
              {(different?slots:slots.slice(0,1)).map((slot,i)=>
                <div key={slot.dayOfWeek} className="flex items-center gap-2">
                  {different && <span className="w-8">{DAY_LABELS[slot.dayOfWeek]}</span>}
                  {(["startTime","endTime"] as const).map(k=>
                    <SchedulePicker key={k} label={k==="startTime"?"Inicio":"Fin"} value={slot[k]}
                      onChange={value=>setSlots(slots.map((s,j)=>i===j?{...s,[k]:value}:s))}/>)}
                </div>)}
              <p className="text-xs text-ink/65">Cada día se podrá editar o eliminar por separado.</p>
            </> : <>
              <label>Título<input className={field} required maxLength={120} placeholder="Ej. Parcial de álgebra" value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
              <div className="grid grid-cols-2 gap-2">
                <SchedulePicker date label="Fecha" value={draft.date} onChange={date=>setDraft({...draft,date})}/>
                <SchedulePicker label="Hora" value={draft.startTime} onChange={startTime=>setDraft({...draft,startTime})}/>
              </div>
            </>}
          </fieldset>}
          {error && <p role="alert" className="text-red-700">{error}</p>}
          {!!draft.id && <div className="flex flex-wrap justify-between gap-2 border-t border-ink/20 pt-3">
            {!draft.cancelled ? <button disabled={saving} type="button" className="rounded-xl bg-paper-deep p-2" onClick={()=>setAction("cancel")}>Cancelar evento</button>
              : original && (original.date ? original.date===occurrence : original.dayOfWeek===weekday(new Date(occurrence+"T12:00"))) &&
                <button disabled={saving} type="button" className="text-cobalt" onClick={()=>submit("cancel")}>Reactivar evento</button>}
            {isAdmin && <button disabled={saving} type="button" className="p-2 text-red-700" onClick={()=>setAction("delete")}>Eliminar</button>}
          </div>}
          <div className="flex justify-end gap-2">
            <button disabled={saving} type="button" className={btn} onClick={()=>modal.current?.close()}>Cerrar</button>
            {!draft.cancelled && <button disabled={saving || !selectedType} className={btn+" bg-grass text-white"}>{saving?"Guardando…":"Guardar"}</button>}
          </div>
        </form>}
      </dialog>
      {action && original && <ConfirmDialog
        title={action==="delete"?"¿Eliminar definitivamente?":"¿Cancelar el evento?"}
        message={description(original)+". "+(action==="delete"
          ? (original.date?"Se borrará el evento y su registro.":"Se eliminará este bloque de todas las semanas, incluidas sus cancelaciones.")
          : "Se marcará como cancelado el "+occurrence.split("-").reverse().join("/")+". Podrás reactivarlo desde el calendario.")}
        action={action==="delete"?"Eliminar":"Cancelar evento"}
        onDismiss={()=>setAction(null)}
        onConfirm={()=>{setAction(null);void submit(action)}}/>}
      {!grid ? <section className="rounded-3xl border-2 border-ink bg-cream px-4 shadow-hard">
        {days.map(d=>{
          const date=keyOf(d);
          const items=itemsFor(d);
          return <div key={date} className="flex flex-wrap gap-2 items-start border-b border-dashed border-ink/25 py-3 last:border-0">
            <button className={"w-32 rounded-xl p-2 text-left text-sm font-bold hover:bg-paper-deep "+(date===keyOf(now)?"bg-tangerine/40":"")} onClick={()=>open(undefined,d)}>
              {DAY_LABELS[weekday(d)]} {short(d)} ＋
            </button>
            <div className="grid min-w-[min(100%,230px)] flex-1 gap-2">
              {!items.length && <p className="py-2 text-sm text-ink/60">Sin eventos</p>}
              {items.map(b=><button key={b.id} onClick={()=>open(b,d)} className={"flex items-center flex-wrap gap-x-3 gap-y-1 rounded-xl px-3 py-2 text-left text-sm hover:ring-2 "+tone(b)}>
                <strong>{b.startTime}{!b.date && " – "+b.endTime}</strong>
                <span className="text-xs font-bold uppercase">{b.customType||labels[b.kind]}</span>
                <span className="min-w-0 break-words">{b.title && <strong>{b.title} · </strong>}{courseByCode.get(b.courseCode)?.name ?? b.courseCode}</span>
                <span className="ml-auto text-xs font-bold underline">{b.cancelled?"Cancelado":"Editar"}</span>
              </button>)}
            </div>
          </div>
        })}
      </section> : month ? (
        <section
          ref={monthScrollRef}
          onScroll={(e) => handleHorizontalScroll(e.currentTarget, false)}
          className="overflow-x-auto snap-x snap-proximity rounded-2xl border-2 border-ink bg-cream shadow-hard md:snap-none"
        >
          <div
            className="grid grid-cols-7 md:min-w-[700px]"
            style={isMobile ? { width: "calc(100% * 7 / 3)" } : undefined}
          >
            {DAY_LABELS.map(l=><div key={l} className="snap-start bg-paper-deep py-2 text-center text-sm font-bold">{l}</div>)}
            {Array.from({length:Math.ceil((weekday(first)+count)/7)*7},(_,i)=>{
              const d=shift(first,i-weekday(first));
              const date=keyOf(d);
              return <div key={date} className={"min-h-24 border-t border-r border-ink/15 p-1.5 "+(date===keyOf(now)?"bg-amber-100/60":d.getMonth()!==first.getMonth()?"bg-ink/5 text-ink/55":"")}>
                <button onClick={()=>open(undefined,d)} aria-label={"Agendar el "+short(d)} className="flex w-full justify-between rounded-lg px-1 py-0.5 text-xs font-bold hover:bg-paper-deep">
                  <span>{d.getDate()}{date===keyOf(now)?" · Hoy":""}</span><span>＋</span>
                </button>
                {itemsFor(d).map(b=><button key={b.id} title={description(b)} onClick={()=>open(b,d)}
                  className={"mt-1 block w-full truncate rounded-md px-1.5 py-1 text-left text-xs font-bold text-ink hover:ring-1 "+tone(b)}>
                  {b.cancelled?"Cancelado · ":""}{b.startTime} {b.customType || b.title || courseByCode.get(b.courseCode)?.name || b.courseCode}
                  {b.customType && " · "+(b.title||courseByCode.get(b.courseCode)?.name)}
                </button>)}
              </div>
            })}
          </div>
        </section>
      ) : (
      <div className="rounded-3xl border-[2.5px] border-ink bg-cream p-3 shadow-hard sm:p-4">
        <div className="mb-3 flex items-center justify-between gap-3 border-b-2 border-dashed border-ink/30 px-1 pb-3">
          <span className="text-[11px] font-bold text-ink/50">Pulsa un evento para editarlo</span>
          <div className="flex items-center gap-1 rounded-full border-2 border-ink bg-[color:var(--color-paper-deep)] p-0.5 shadow-hard-sm">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.5, +(z / 1.2).toFixed(3)))}
              className="flex h-7 w-7 items-center justify-center rounded-full font-bold text-ink transition hover:bg-cream"
              aria-label="Alejar"
            >
              −
            </button>
            <span className="min-w-[3.2rem] text-center text-xs font-bold tabular-nums text-ink">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2, +(z * 1.2).toFixed(3)))}
              className="flex h-7 w-7 items-center justify-center rounded-full font-bold text-ink transition hover:bg-cream"
              aria-label="Acercar"
            >
              +
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="ml-0.5 rounded-full px-2.5 py-1 text-xs font-bold text-ink transition hover:bg-cream"
            >
              Ajustar
            </button>
          </div>
        </div>

        <div
          ref={weekScrollRef}
          onScroll={(e) => handleHorizontalScroll(e.currentTarget, true)}
          className="max-h-[68vh] overflow-auto snap-x snap-proximity scroll-pl-[52px] md:snap-none md:scroll-pl-0"
        >
          <div
            className="grid md:min-w-[720px]"
            style={{
              width: isMobile
                ? `calc(52px + (100% - 52px) * ${(7 / 3) * Math.max(1, zoom)})`
                : Math.max(100, zoom * 100) + "%",
              gridTemplateColumns: "52px repeat(7,minmax(0,1fr))",
            }}
          >
            <div className="sticky top-0 left-0 z-30 bg-cream"/>
            {days.map(d=><button key={keyOf(d)} onClick={()=>open(undefined,d)}
              className={"sticky top-0 z-10 snap-start border-b border-ink/20 py-2 text-xs font-bold hover:bg-paper-deep "+(keyOf(now)===keyOf(d)?"bg-cobalt text-white hover:text-ink":"bg-cream")}>
              {DAY_LABELS[weekday(d)]} {d.getDate()} ＋
            </button>)}
            {days.some(d=>itemsFor(d).some(b=>b.date)) && <>
              <span className="sticky left-0 z-20 bg-cream py-2 text-[10px] font-bold">Avisos</span>
              {days.map(d=><div key={keyOf(d)} className="border-l border-ink/10 p-1">
                {itemsFor(d).filter(b=>b.date).map(b=><button key={b.id} title={description(b)} onClick={()=>open(b,d)}
                  className={"mb-1 block w-full truncate rounded-md p-1 text-left text-xs font-bold "+tone(b)}>{b.cancelled?"Cancelado · ":""}{b.startTime} {b.title}</button>)}
              </div>)}
            </>}
            <div className="sticky left-0 z-20 bg-cream">{hours.map(h=><div key={h} style={{height:rowHeight}} className="border-t border-ink/15 text-xs font-bold text-ink/60">{String(h).padStart(2,"0")}:00</div>)}</div>
            {days.map(d=><div key={keyOf(d)} className="relative border-l border-ink/15">
              {hours.map(h=><div key={h} style={{height:rowHeight}} className="border-t border-ink/15"/>)}
              {itemsFor(d).filter(b=>!b.date).map(b=>{
                const start=timeToMinutes(b.startTime);
                const course=courseByCode.get(b.courseCode);
                return <button key={b.id} onClick={()=>open(b,d)} title={description(b)}
                  className={"absolute inset-x-0.5 overflow-hidden rounded-lg border border-ink p-1 text-left text-xs font-bold hover:ring-2 "+tone(b)}
                  style={{top:(start/60-startHour)*rowHeight,height:Math.max(16,(timeToMinutes(b.endTime)-start)*rowHeight/60),
                    backgroundColor:course&&!b.cancelled&&b.eventTypeId==="class"?AREA_INFO[course.area]?.bg:undefined}}>
                  {b.cancelled && <span className="block text-red-800">Cancelado</span>}
                  {b.customType && <span className="block truncate">{b.customType}</span>}
                  <span className="block truncate">{course?.name??b.courseCode}</span>
                  {b.startTime} – {b.endTime}
                </button>
              })}
            </div>)}
          </div>
        </div>
      </div>)}
    </div>
  );
}
