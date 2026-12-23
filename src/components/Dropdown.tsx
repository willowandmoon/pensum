"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";

type Option = { value: string; label: string; group?: string };
type Props = {
  label: string;
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  search?: string;
  hideLabel?: boolean;
  variant?: "classic" | "folia";
};

const normalize = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

export default function Dropdown({ label, options, value, onChange, placeholder, search, hideLabel, variant = "classic" }: Props) {
  const isFoliaVariant = variant === "folia";
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const selected = options.find(o => o.value === value);
  const visible = options.filter(o => normalize(o.label + " " + o.value).includes(normalize(query)));

  function highlight(index: number) {
    setActive(index);
    requestAnimationFrame(() => {
      const box = list.current;
      const item = document.getElementById(id + "-" + index);
      if (!box || !item) return;
      const top = item.offsetTop;
      if (top < box.scrollTop) box.scrollTop = top;
      else if (top + item.offsetHeight > box.scrollTop + box.clientHeight)
        box.scrollTop = top + item.offsetHeight - box.clientHeight;
    });
  }

  function show() {
    const button = trigger.current!;
    const menu = panel.current!;
    const rect = button.getBoundingClientRect();
    const below = window.innerHeight - rect.bottom;
    const above = below < 290 && rect.top > below;
    Object.assign(menu.style, {
      left: rect.left + "px", width: rect.width + "px",
      top: above ? "auto" : rect.bottom + 5 + "px",
      bottom: above ? window.innerHeight - rect.top + 5 + "px" : "auto",
      maxHeight: Math.min(310, (above ? rect.top : below) - 16) + "px",
    });
    setQuery("");
    setOpen(true);
    menu.showPopover();
    input.current?.focus({preventScroll:true});
    highlight(Math.max(0, options.findIndex(o => o.value === value)));
  }

  function close() {
    panel.current?.hidePopover();
    setOpen(false);
    trigger.current?.focus({preventScroll:true});
  }

  function choose(option: Option) {
    onChange(option.value);
    close();
  }

  function keyDown(e: KeyboardEvent) {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        show();
      }
      return;
    }
    if (e.key === "Tab") { close(); return; }
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
      return;
    }
    if (e.key === "Enter" || (!search && e.key === " ")) {
      e.preventDefault();
      if (visible[active]) choose(visible[active]);
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (visible.length) highlight((active + (e.key === "ArrowDown" ? 1 : -1) + visible.length) % visible.length);
    }
  }

  const focusId = open && visible[active] ? id+"-"+active : undefined;
  return (
    <div className={isFoliaVariant ? "min-w-0 text-[15px] font-medium text-[#113824]" : "min-w-0 text-sm font-bold text-ink"} onKeyDown={keyDown}>
      <span className={hideLabel ? "sr-only" : isFoliaVariant ? "mb-1.5 block text-xs font-semibold text-[#3c5947]" : "mb-1 block"} id={id+"-label"}>{label}</span>
      <button ref={trigger} type="button" role="combobox" aria-controls={id}
        aria-expanded={open} aria-labelledby={id+"-label "+id+"-value"} aria-activedescendant={focusId}
        popoverTarget={id+"-menu"} disabled={!options.length} onClick={e=>{e.preventDefault(); if (open) close(); else show()}}
        className={isFoliaVariant
          ? "flex w-full items-center justify-between gap-2 rounded-xl border border-[#5f7968] bg-[#faf5eb] px-4 py-3 text-left text-[15px] font-medium text-[#113824] outline-none transition-all hover:bg-[#fffdf8] focus-visible:border-[#113c26] focus-visible:bg-[#fffdf8] focus-visible:ring-2 focus-visible:ring-[#113c26]/15 disabled:opacity-60"
          : "flex w-full items-center justify-between gap-2 rounded-xl border-2 border-ink bg-white px-3 py-2 text-left font-semibold hover:bg-paper focus-visible:ring-2 focus-visible:ring-cobalt aria-expanded:shadow-hard-sm disabled:opacity-60"}>
        <span id={id+"-value"} className="truncate">{selected?.label ?? placeholder}</span>
        <svg className={"shrink-0 transition-transform "+(open?"rotate-180":"")} width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3 6l5 5 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
        </svg>
      </button>
      <div id={id+"-menu"} ref={panel} popover="auto" onToggle={e=>setOpen(e.newState==="open")}
        className={isFoliaVariant
          ? "fixed inset-auto m-0 flex-col overflow-hidden rounded-2xl border border-[#b9c9bc] bg-[#fffdf8] p-1.5 text-[#113824] shadow-[0_12px_28px_rgb(17_60_38/14%)] [&:popover-open]:flex"
          : "fixed inset-auto m-0 flex-col overflow-hidden rounded-2xl border-2 border-ink bg-cream p-1.5 text-ink shadow-hard [&:popover-open]:flex"}>
        {search && <input ref={input} placeholder={search} aria-label={search} autoComplete="off"
          role="combobox" aria-expanded={open} aria-controls={id} aria-activedescendant={focusId}
          value={query} onChange={e=>{setQuery(e.target.value); highlight(0)}}
          className={isFoliaVariant
            ? "mb-1.5 w-full shrink-0 rounded-xl border border-[#c3d2c5] bg-[#faf5eb] px-3 py-2 text-sm font-medium text-[#113824] placeholder:text-[#5c7265] outline-none focus:border-[#113c26] focus:bg-white"
            : "mb-1 w-full shrink-0 rounded-xl border-2 border-ink/20 bg-white px-3 py-2 font-semibold outline-none focus:border-cobalt"}/>}
        <div id={id} ref={list} role="listbox" aria-label={label} className="relative min-h-0 overflow-y-auto overscroll-contain">
          {visible.map((o,i)=><div key={o.value} role="presentation">
            {o.group && o.group!==visible[i-1]?.group &&
              <div className="px-2 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wide text-ink/60">{o.group}</div>}
            <div id={id+"-"+i} role="option" aria-selected={o.value===value}
              onClick={()=>choose(o)} onMouseMove={()=>setActive(i)}
              className={"flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm font-semibold "+
                (isFoliaVariant
                  ? (active===i?"bg-[#113c26] text-[#faf5eb]":o.value===value?"bg-[#e8f0e2] text-[#113824]":"")
                  : (active===i?"bg-cobalt text-white":o.value===value?"bg-paper-deep":""))}>
              <span className="min-w-0 break-words">{o.label}</span>
              {o.value===value && <span aria-hidden>✓</span>}
            </div>
          </div>)}
          {!visible.length && <p role="status" className="p-3 text-center text-xs">Sin resultados</p>}
        </div>
      </div>
    </div>
  );
}
