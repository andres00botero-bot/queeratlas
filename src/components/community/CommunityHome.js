"use client";

import Link from "next/link";
import { ArrowRight, BriefcaseBusiness, Lightbulb, Mail, MessageSquare, NotebookPen, UserRound, Users } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { toLocalePath } from "@/lib/i18n/localeRouting";
import { communityHomeCopy } from "@/lib/communityHomeCopy";

export default function CommunityHome({ onNavigate }) {
  const { locale } = useLocale();
  const c = communityHomeCopy(locale);
  const sections = [
    { key: "people", panel: "discovery", icon: Users, tone: "text-cyan-200", wash: "from-cyan-200/[0.09]", border: "group-hover:border-cyan-200/40" },
    { key: "rooms", panel: "chat", icon: MessageSquare, tone: "text-fuchsia-200", wash: "from-fuchsia-200/[0.09]", border: "group-hover:border-fuchsia-200/40" },
    { key: "jobs", panel: "jobs", icon: BriefcaseBusiness, tone: "text-amber-200", wash: "from-amber-200/[0.07]", border: "group-hover:border-amber-200/40" },
    { key: "build", panel: "improve", icon: Lightbulb, tone: "text-emerald-200", wash: "from-emerald-200/[0.07]", border: "group-hover:border-emerald-200/40" },
  ];
  return <section data-community-home aria-labelledby="community-home-heading" className="relative space-y-7 pb-16 text-left [&_h2]:!text-left [&_h3]:!text-left [&_p]:!text-left [&_p]:[hyphens:none] sm:pb-20">
    <header className="max-w-3xl pt-2">
      <h2 id="community-home-heading" className="qa-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">{c.title}</h2>
      <p className="mt-3 text-base leading-7 text-slate-300">{c.intro}</p>
    </header>
    <div className="grid gap-4 md:grid-cols-2 sm:gap-5">
      {sections.map(({ key, panel, icon: Icon, tone, wash, border }) => {
        const [name, title, description, action, detail] = c[key];
        return <Link key={key} href={toLocalePath(`/community?view=${panel}`, locale)} aria-labelledby={`community-home-${key}-name community-home-${key}-action`} aria-describedby={`community-home-${key}-description`}
          onClick={event => { if (onNavigate && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) { event.preventDefault(); onNavigate(panel); } }}
          className="group min-w-0 rounded-3xl outline-offset-4 focus-visible:outline-2 focus-visible:outline-cyan-200">
          <article className={`flex h-full flex-col rounded-3xl border border-white/10 bg-gradient-to-br ${wash} to-[#1b1929] p-5 transition-colors ${border} sm:p-6`}>
            <div className="flex items-center gap-3"><span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/[0.05] ${tone}`}><Icon size={20} aria-hidden="true" /></span><h3 id={`community-home-${key}-name`} className={`qa-display text-2xl font-semibold ${tone}`}>{name}</h3></div>
            <p className="mt-5 text-lg font-semibold leading-snug text-white">{title}</p>
            <p id={`community-home-${key}-description`} className="mt-2 max-w-xl text-sm leading-6 text-slate-300">{description}</p>
            <p className="mb-5 mt-4 text-xs leading-5 text-slate-400">{detail}</p>
            <span id={`community-home-${key}-action`} className={`mt-auto flex min-h-11 items-center justify-between gap-3 border-t border-white/10 pt-4 text-sm font-semibold ${tone}`}>{action}<ArrowRight size={17} aria-hidden="true" className="shrink-0 transition-transform group-hover:translate-x-1" /></span>
          </article>
        </Link>;
      })}
    </div>
    <section aria-labelledby="community-personal-heading" className="border-t border-white/10 pt-6">
      <h3 id="community-personal-heading" className="mb-4 text-sm font-semibold text-slate-300">{c.personal}</h3>
      <div className="grid gap-2 lg:grid-cols-3 lg:gap-5">
        {[["messages", "/messages", Mail], ["profile", "/favorites", UserRound], ["voices", "/now/voices", NotebookPen]].map(([key, path, Icon]) => <Link key={key} href={toLocalePath(path, locale)} className="group flex min-w-0 items-start gap-3 rounded-2xl p-3 transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-cyan-200">
          <Icon size={18} aria-hidden="true" className="mt-1 shrink-0 text-cyan-200/80" /><span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-white">{c[key][0]}</span><span className="mt-1 block text-xs leading-5 text-slate-400">{c[key][1]}</span></span><ArrowRight size={14} aria-hidden="true" className="mt-1 shrink-0 text-slate-400 group-hover:text-cyan-200" />
        </Link>)}
      </div>
    </section>
  </section>;
}
