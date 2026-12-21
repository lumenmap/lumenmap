"use client";

import { useEffect, useState } from "react";
import { CATEGORY_IDS } from "@/lib/charts/category-share";
import { key, limit, parsePresets, type Filters, type Preset } from "@/lib/filter-presets";
import { useDashboard } from "./DashboardProvider";

export function FilterPresets({filters, change}: {filters: Filters; change: (next: Filters)=>void}) {
  const { data } = useDashboard();
  const [rows,setRows] = useState<Preset[]>([]);
  const [name,setName] = useState("");
  const [error,setError] = useState("");
  useEffect(()=>{
    queueMicrotask(()=>{
    try {
      const saved = parsePresets(localStorage.getItem(key));
      const id = new URLSearchParams(location.search).get("preset");
      const selected = saved.find(p=>p.id===id);
      setRows(saved);
      if (selected) change(selected);
    } catch { setError("Local storage unavailable"); }
    });
  },[change]);
  function apply(next: Filters, id?: string) {
    change(next);
    const url = new URL(location.href);
    if (id) url.searchParams.set("preset",id);
    else url.searchParams.delete("preset");
    history.replaceState(history.state,"",url);
  }
  function save(next: Preset[]) {
    try {
      localStorage.setItem(key,JSON.stringify(next));
      setRows(next);
      setError("");
      setName("");
      return true;
    } catch { setError("Could not save locally"); return false; }
  }
  return <fieldset className="flex flex-wrap gap-3 text-sm">
    <legend>Chart filters · up to ten presets on this device</legend>
    <select aria-label="Category" value={filters.category} onChange={e=>apply({...filters,category:e.target.value})}>
      <option value="">All categories</option>
      {CATEGORY_IDS.map(id=><option key={id}>{id}</option>)}
    </select>
    <select aria-label="Protocol" value={filters.protocol} onChange={e=>apply({...filters,protocol:e.target.value})}>
      <option value="">All protocols</option>
      {Array.from(new Set([filters.protocol,...(data?.protocols?.bars.map(b=>b.protocol) ?? [])])).filter(Boolean).map(p=><option key={p}>{p}</option>)}
    </select>
    <input aria-label="Preset name" placeholder="Preset name" maxLength={50} value={name} onChange={e=>setName(e.target.value)}/>
    <button type="button" disabled={!name.trim() || rows.length>=limit} onClick={()=>{
      const row={...filters,id:crypto.randomUUID(),name:name.trim()};
      if(save([...rows,row])) apply(row,row.id);
    }}>Save preset</button>
    {!rows.length && <span>Choose filters and enter a name to save your first view.</span>}
    {error && <span role="alert">{error}</span>}
    {rows.map(p=><div key={p.id} className="flex gap-2">
      <button onClick={()=>apply(p,p.id)}>Apply {p.name}</button>
      <button aria-label={"Rename "+p.name} onClick={()=>{
        const label=window.prompt("New name (50 characters maximum)",p.name)?.trim();
        if(label) save(rows.map(r=>r.id===p.id?{...r,name:label.slice(0,50)}:r));
      }}>Rename</button>
      <button aria-label={"Delete "+p.name} onClick={()=>{
        if(save(rows.filter(r=>r.id!==p.id)) && new URLSearchParams(location.search).get("preset")===p.id) apply(filters);
      }}>Delete</button>
    </div>)}
  </fieldset>;
}
