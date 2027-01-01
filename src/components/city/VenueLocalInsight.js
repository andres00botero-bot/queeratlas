"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BookOpenText } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { toLocalePath } from "@/lib/i18n/localeRouting";
import { voiceGuidePath } from "@/lib/voiceGuides";
import { voiceGuideCopy } from "@/lib/i18n/voiceGuides";

export default function VenueLocalInsight({ venue, locale: explicitLocale }) {
  const {locale}=useLocale(),language=explicitLocale||locale,c=voiceGuideCopy(language);
  const id=String(venue?.id||"");
  const [result,setResult]=useState({id:"",guides:[]});
  useEffect(()=>{
    if(!/^\d+$/.test(id))return;
    const controller=new AbortController();
    fetch(`/api/voices/guides?venueId=${encodeURIComponent(id)}`,{signal:controller.signal})
      .then(response=>response.ok?response.json():null).then(payload=>{if(payload)setResult({id,guides:payload.guides||[]});}).catch(()=>{});
    return()=>controller.abort();
  },[id]);
  if(result.id!==id||!result.guides.length)return null;
  return <section aria-label={c.insight} className="mt-5 border-t border-cyan-100/15 pt-5">
    <div className="flex items-center gap-2 text-cyan-100"><BookOpenText size={15} aria-hidden="true"/><h3 className="text-[11px] font-bold uppercase tracking-[0.16em]">{c.insight}</h3></div>
    <p className="mt-2 text-xs leading-5 text-white/50">{c.direct}</p>
    <ul className="mt-2 divide-y divide-white/10">{result.guides.slice(0,2).map(guide=><li key={guide.id}><Link href={toLocalePath(voiceGuidePath(guide.id),language)} className="group flex min-h-14 items-center justify-between gap-4 rounded-lg px-1 py-3 focus-visible:outline-2 focus-visible:outline-cyan-200"><span className="min-w-0"><span className="block text-sm font-semibold leading-6 text-white/90 group-hover:text-cyan-100">{guide.title}</span><span className="mt-1 block text-xs text-white/45">{c.by} {String(guide.source_name||"Atlas member").split("|")[0].trim()}</span></span><ArrowUpRight size={17} className="shrink-0 text-cyan-100/65" aria-hidden="true"/></Link></li>)}</ul>
    {result.guides.length>2&&<Link href={toLocalePath(`/now/voices?venueId=${id}`,language)} className="qa-action mt-2 inline-flex min-h-11 items-center gap-2 text-xs font-semibold text-cyan-100">{c.more}<ArrowUpRight size={13}/></Link>}
  </section>;
}
