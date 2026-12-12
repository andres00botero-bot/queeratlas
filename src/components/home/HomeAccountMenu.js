"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ChevronDown, LogOut, Settings2, ShieldCheck, UserRound } from "lucide-react";
import { AssignmentLink } from "@/components/ambassador/AmbassadorLink";
import AmbassadorBadge from "@/components/ambassador/AmbassadorBadge";
import { toLocalePath } from "@/lib/i18n/localeRouting";
import { homeHeaderCopy } from "@/lib/i18n/homeHeader";
import styles from "./HomeHero.module.css";

export default function HomeAccountMenu({ name, pronouns, assignments, locale, isAdmin, adminLabel, onSignOut, isSigningOut, signOutLabel }) {
  const ref = useRef(null);
  const c = homeHeaderCopy(locale);
  useEffect(() => {
    const outside = event => { if (!ref.current?.contains(event.target)) ref.current?.removeAttribute("open"); };
    const escape = event => {
      if (event.key === "Escape" && ref.current?.open) {
        ref.current.removeAttribute("open");
        ref.current.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, []);
  return <details ref={ref} className={styles.account} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.removeAttribute("open"); }}>
    <summary aria-label={`${c.account}: ${name}`}>
      <span className={styles.identity}><span className={styles.memberName}>{name}{[...new Set(assignments.map(item => item.role))].map(role => <AmbassadorBadge key={role} role={role} />)}</span>{pronouns && <small>{pronouns}</small>}</span>
      <ChevronDown size={14} aria-hidden="true" />
    </summary>
    <nav className={styles.accountPanel} aria-label={c.account} onClick={event => { if (event.target.closest("a,button")) ref.current?.removeAttribute("open"); }}>
      <Link href={toLocalePath("/favorites", locale)}><UserRound size={16} aria-hidden="true" />{c.atlas}</Link>
      <AssignmentLink assignments={assignments} label={c.workspace} className={styles.mobileOnly} />
      {isAdmin && <Link href="/admin" className={styles.mobileOnly}><ShieldCheck size={16} aria-hidden="true" />{adminLabel}</Link>}
      <Link href={toLocalePath("/privacy-settings", locale)}><Settings2 size={16} aria-hidden="true" />{c.settings}</Link>
      <button type="button" disabled={isSigningOut} onClick={onSignOut}><LogOut size={16} aria-hidden="true" />{signOutLabel}</button>
    </nav>
  </details>;
}
