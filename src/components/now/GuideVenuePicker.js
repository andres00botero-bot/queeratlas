"use client";
import { useEffect, useState } from "react";
import { MapPin, Search, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { voiceGuideCopy } from "@/lib/i18n/voiceGuides";

export default function GuideVenuePicker({ value, onChange }) {
  const {locale}=useLocale(),c=voiceGuideCopy(locale);
  const [query,setQuery]=useState(""),[rows,setRows]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState(false);
  useEffect(()=>{
    const text=query.trim();let cancelled=false;
    if(text.length<2){queueMicrotask(()=>{setRows([]);setBusy(false);setError(false);});return;}
    const timer=setTimeout(async()=>{
      setBusy(true);setError(false);
      const term=text.replace(/[\\%_]/g,"\\$&");
      try {
        const result=await supabase.from("places").select("id,name,city,type,seo_quality_status").ilike("name",`%${term}%`).order("name").limit(8);
        if(!cancelled){setRows((result.data||[]).filter(row=>!["draft","hold","rejected","blocked","not_published"].includes(row.seo_quality_status)));setError(Boolean(result.error));}
      } catch { if(!cancelled){setRows([]);setError(true);} }
      finally { if(!cancelled)setBusy(false); }
    },350);
    return()=>{cancelled=true;clearTimeout(timer);};
  },[query]);
  return <div className="rounded-2xl border border-cyan-100/15 bg-cyan-100/[0.035] p-4">
    <p className="text-xs font-semibold text-cyan-100">{c.linkVenue}<span className="ml-2 font-normal text-white/40">{c.optional}</span></p>
    <p className="mt-1 text-xs leading-5 text-white/50">{c.pickerHint}</p>
    {value?<div className="mt-3 flex items-center gap-3 rounded-xl border border-cyan-100/20 bg-black/20 p-3"><MapPin size={16} className="shrink-0 text-cyan-200"/><div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold text-white">{value.name}</p><p className="text-xs text-white/50">{String(value.city||"").replaceAll("_"," ")}</p></div><button type="button" onClick={()=>onChange(null)} aria-label={c.unlink} className="qa-action rounded-full p-3 text-white/65 hover:bg-white/10"><X size={15}/></button></div>:
      <><label className="mt-3 flex items-center gap-2 rounded-xl border border-white/15 bg-black/25 px-3"><Search size={15} className="text-cyan-100/60"/><input value={query} maxLength={120} onChange={event=>setQuery(event.target.value)} aria-label={c.searchVenue} placeholder={c.searchVenue} className="min-h-12 min-w-0 flex-1 bg-transparent text-sm text-white outline-none"/></label>
      <p className="mt-2 text-xs text-white/50" role="status">{busy?c.searching:error?c.searchError:query.trim().length>=2&&!rows.length?c.noVenues:""}</p>
      {!!rows.length&&<ul className="mt-2 divide-y divide-white/10">{rows.map(row=><li key={row.id}><button type="button" onClick={()=>{onChange(row);setQuery("");setRows([]);}} className="qa-action flex min-h-12 w-full items-center justify-between gap-3 rounded-lg px-2 py-2 text-left hover:bg-white/5"><span className="text-sm font-semibold text-white/90">{row.name}</span><span className="shrink-0 text-xs text-cyan-100/60">{String(row.city).replaceAll("_"," ")}</span></button></li>)}</ul>}</>}
  </div>;
}
