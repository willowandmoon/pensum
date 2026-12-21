"use client";

import { useRef, useState } from "react";
import { DAY_LABELS } from "@/lib/types";

const pad = (n: number) => String(n).padStart(2,"0");
const dateKey = (d: Date) => [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join("-");
const chip = "rounded-xl px-3 py-2 hover:ring-2 hover:ring-cobalt";
const selected = " bg-cobalt text-white";
const months = new Intl.DateTimeFormat("es-CO",{month:"long",year:"numeric"});

type Props = { label:string; value:string; date?:boolean; onChange:(value:string)=>void };

export default function SchedulePicker({label,value,date=false,onChange}:Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [month,setMonth] = useState(new Date());
  const [minutes,setMinutes] = useState(false);
  const [time,setTime] = useState(0);
  const hour = Math.floor(time/60);
  const minute = time%60;
  const clock = pad(hour)+":"+pad(minute);
  const offset = (month.getDay()+6)%7;
  const count = new Date(month.getFullYear(),month.getMonth()+1,0).getDate();

  function open() {
    if (date) {
      const d = new Date(value+"T12:00");
      setMonth(new Date(d.getFullYear(),d.getMonth(),1));
    } else {
      const [h,m] = value.split(":").map(Number);
      setTime(h*60+m);
      setMinutes(false);
    }
    dialog.current?.showModal();
  }
  function choose(v:string) {
    onChange(v);
    dialog.current?.close();
  }
  function move(n:number) {
    setMonth(new Date(month.getFullYear(),month.getMonth()+n,1));
  }
  return <div className="min-w-0 flex-1">
    <button type="button" className="w-full text-left" onClick={open} aria-haspopup="dialog">
      {label}
      <span className="mt-1 flex items-center justify-between rounded-xl border-2 border-ink bg-white p-2 tabular-nums">
        {date ? value.split("-").reverse().join("/") : value}
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          {date ? <path d="M3 5h18v16H3zM3 10h18M8 2v6M16 2v6"/> : <><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></>}
        </svg>
      </span>
    </button>
    <dialog ref={dialog} aria-label={label} className="m-auto w-[min(94vw,360px)] rounded-3xl border-2 border-ink bg-cream p-4 text-sm font-bold text-ink shadow-hard backdrop:bg-ink/40">
      {date ? <>
        <div className="flex items-center justify-between">
          <button type="button" className={chip} aria-label="Mes anterior" onClick={()=>move(-1)}>←</button>
          <strong className="capitalize" aria-live="polite">{months.format(month)}</strong>
          <button type="button" className={chip} aria-label="Mes siguiente" onClick={()=>move(1)}>→</button>
        </div>
        <div className="my-3 grid grid-cols-7 gap-y-1 text-center">
          {DAY_LABELS.map(l=><span key={l} className="text-xs text-ink/60">{l}</span>)}
          {Array.from({length:count},(_,i)=>{
            const day = dateKey(new Date(month.getFullYear(),month.getMonth(),i+1));
            return <button key={day} type="button" style={{gridColumnStart:i===0?offset+1:undefined}}
              aria-pressed={value===day} onClick={()=>choose(day)}
              className={"aspect-square rounded-full hover:ring-2 hover:ring-cobalt"+(day===value?selected:day===dateKey(new Date())?" bg-paper-deep":"")}>{i+1}</button>
          })}
        </div>
      </> : <>
        <div className="flex items-center justify-center gap-1 text-2xl tabular-nums">
          <button type="button" aria-label="Horas" className={chip+(!minutes?selected:"")} onClick={()=>setMinutes(false)}>{pad(hour)}</button>
          <span>:</span>
          <button type="button" aria-label="Minutos" className={chip+(minutes?selected:"")} onClick={()=>setMinutes(true)}>{pad(minute)}</button>
          <div className="grid text-xs">
            {["a. m.","p. m."].map((t,i)=><button key={t} type="button" className={chip+(Math.floor(hour/12)===i?selected:"")}
              onClick={()=>setTime(time%720+i*720)}>{t}</button>)}
          </div>
        </div>
        <div className="relative mx-auto my-3 aspect-square w-56 max-w-full rounded-full border-2 border-ink bg-paper">
          <div className="absolute bottom-1/2 left-1/2 h-[31%] w-1 origin-bottom rounded-full bg-cobalt"
            style={{transform:"rotate("+ (minutes?minute*6:hour*30)+"deg)"}}/>
          <div className="absolute left-1/2 top-1/2 size-3 -translate-1/2 rounded-full bg-ink"/>
          {Array.from({length:12},(_,i)=>{
            const a=i*Math.PI/6;
            const active=minutes?minute===i*5:hour%12===i;
            return <button key={i} type="button" aria-pressed={active}
              className={"absolute size-9 -translate-1/2 rounded-full hover:ring-2 hover:ring-cobalt"+(active?selected:"")}
              style={{left:50+39*Math.sin(a)+"%",top:50-39*Math.cos(a)+"%"}}
              onClick={()=>{
                setTime(minutes?hour*60+i*5:(hour-hour%12+i)*60+minute);
                setMinutes(true);
              }}>{minutes?pad(i*5):i||12}</button>
          })}
        </div>
        <div className="mb-3 flex justify-center gap-3">
          {[-1,1].map(n=><button key={n} type="button" className={chip+" bg-paper-deep"}
            onClick={()=>{setMinutes(true);setTime((time+n+1440)%1440)}}>{n<0?"−1 min":"+1 min"}</button>)}
        </div>
      </>}
      <div className="flex justify-between border-t border-ink/20 pt-3">
        <button type="button" className={chip} onClick={()=>dialog.current?.close()}>Volver</button>
        <button type="button" className={chip+selected} onClick={()=>choose(date?dateKey(new Date()):clock)}>{date?"Hoy":"Aplicar"}</button>
      </div>
    </dialog>
  </div>;
}
