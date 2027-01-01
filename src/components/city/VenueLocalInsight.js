"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BookOpenText } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { toLocalePath } from "@/lib/i18n/localeRouting";
import { voiceGuidePath } from "@/lib/voiceGuides";
import { voiceGuideCopy } from "@/lib/i18n/voiceGuides";
import styles from "./VenueLocalInsight.module.css";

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
  return <div role="region" aria-label={c.insight} className={styles.panel}>
    <div className={styles.headingRow}><BookOpenText size={17} aria-hidden="true"/><h3 className={styles.heading}>{c.insight}</h3></div>
    <p className="mt-2 text-xs leading-5 text-white/50">{c.direct}</p>
    <ul className="mt-2 divide-y divide-white/10">{result.guides.slice(0,2).map(guide=><li key={guide.id}><Link href={toLocalePath(voiceGuidePath(guide.id),language)} className={styles.guideLink}><span className="min-w-0"><span className={styles.title}>{guide.title}</span><span className="mt-1 block text-xs text-white/55">{c.by} {String(guide.source_name||"Atlas member").split("|")[0].trim()}</span></span><ArrowUpRight size={17} className={styles.arrow} aria-hidden="true"/></Link></li>)}</ul>
    {result.guides.length>2&&<Link href={toLocalePath(`/now/voices?venueId=${id}`,language)} className={styles.more}>{c.more}<ArrowUpRight size={13}/></Link>}
  </div>;
}
