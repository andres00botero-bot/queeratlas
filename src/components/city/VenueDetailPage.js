import Link from "next/link";
import VenueLocalInsight from "./VenueLocalInsight";
import { ArrowRight, ArrowUpRight, Clock3, MapPin, Star } from "lucide-react";
import VenueGallery from "@/components/ambassador/VenueGallery";
import AmbassadorLink from "@/components/ambassador/AmbassadorLink";
import FormattedDescription from "@/components/ui/FormattedDescription";
import LegacyVibe from "@/components/ui/LegacyVibe";
import HotelKnowBeforeYouGo from "@/components/city/HotelKnowBeforeYouGo";
import HotelBooking from "@/components/city/HotelBooking";
import { isHotelView } from "@/lib/hotelPresentation";
import VenuePracticalIntel from "@/components/city/VenuePracticalIntel";
import { cityPath, citySelectionPath } from "@/lib/cityRouting";
import { localePath } from "@/lib/seo/localizedSeo";
import { hotelGuide } from "@/lib/i18n/hotelGuide";
import hotelStyles from "./HotelView.module.css";
import { isVenueView, venueDesignCopy } from "@/lib/venuePresentation";
import VenueCategorySymbol from "./VenueCategorySymbol";
import venueStyles from "./VenueView.module.css";
import VenueUpcomingEvents from "./VenueUpcomingEvents";
import { venueCategoryPath, venueCategoryTopic } from "@/lib/seo/intentLinks";

const copy = {
  en: { map: "Explore on the city map", directions: "Directions", reviews: "Reviews", first: "Be the first to review", about: "About", visit: "Plan your visit", address: "Address", hours: "Opening hours", unknown: "Check with the venue before your visit.", website: "Website & details", explore: "Explore", places: "More places", events: "Upcoming events", city: "City guide", stay: "Book this stay", empty: "Open the city guide for more information about this place." },
  es: { map: "Explorar en el mapa de la ciudad", directions: "Cómo llegar", reviews: "Opiniones", first: "Escribe la primera opinión", about: "Acerca del lugar", visit: "Prepara tu visita", address: "Dirección", hours: "Horario", unknown: "Consulta con el local antes de tu visita.", website: "Web y detalles", explore: "Explora", places: "Más lugares", events: "Próximos eventos", city: "Guía de la ciudad", stay: "Reserva tu estancia", empty: "Abre la guía de la ciudad para saber más sobre este lugar." },
  fr: { map: "Explorer sur le plan de la ville", directions: "Itinéraire", reviews: "Avis", first: "Donnez le premier avis", about: "À propos", visit: "Préparez votre visite", address: "Adresse", hours: "Horaires", unknown: "Vérifiez auprès du lieu avant votre visite.", website: "Site et informations", explore: "Explorez", places: "Autres lieux", events: "Événements à venir", city: "Guide de la ville", stay: "Réservez votre séjour", empty: "Ouvrez le guide de la ville pour en savoir plus sur ce lieu." },
  de: { map: "Auf der Stadtkarte entdecken", directions: "Route", reviews: "Bewertungen", first: "Schreibe die erste Bewertung", about: "Über diesen Ort", visit: "Plane deinen Besuch", address: "Adresse", hours: "Öffnungszeiten", unknown: "Erkundige dich vor deinem Besuch beim Veranstaltungsort.", website: "Website und Details", explore: "Entdecke", places: "Weitere Orte", events: "Kommende Events", city: "Stadtguide", stay: "Buche deinen Aufenthalt", empty: "Öffne den Stadtguide für weitere Informationen zu diesem Ort." },
  pt: { map: "Explorar no mapa da cidade", directions: "Como chegar", reviews: "Avaliações", first: "Escreve a primeira avaliação", about: "Sobre o espaço", visit: "Planeia a tua visita", address: "Morada", hours: "Horário", unknown: "Confirma com o espaço antes da visita.", website: "Site e informações", explore: "Explora", places: "Mais espaços", events: "Próximos eventos", city: "Guia da cidade", stay: "Reserva a tua estadia", empty: "Abre o guia da cidade para saber mais sobre este espaço." },
};

const types = {
  en: { sauna: "Sauna", hotel: "Hotel", bar: "Bar", club: "Club", cafe: "Café", restaurant: "Restaurant", store: "Store", cruise_club: "Cruising club", cruising_area: "Cruising area" },
  es: { sauna: "Sauna", hotel: "Hotel", bar: "Bar", club: "Discoteca", cafe: "Café", restaurant: "Restaurante", store: "Tienda", cruise_club: "Club de cruising", cruising_area: "Zona de cruising" },
  fr: { sauna: "Sauna", hotel: "Hôtel", bar: "Bar", club: "Club", cafe: "Café", restaurant: "Restaurant", store: "Boutique", cruise_club: "Club de cruising", cruising_area: "Zone de cruising" },
  de: { sauna: "Sauna", hotel: "Hotel", bar: "Bar", club: "Club", cafe: "Café", restaurant: "Restaurant", store: "Shop", cruise_club: "Cruising-Club", cruising_area: "Cruising-Gebiet" },
  pt: { sauna: "Sauna", hotel: "Hotel", bar: "Bar", club: "Discoteca", cafe: "Café", restaurant: "Restaurante", store: "Loja", cruise_club: "Clube de cruising", cruising_area: "Zona de cruising" },
};

const action = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-200";

export default function VenueDetailPage({ place, city, cityName, locale, bookingHref, t }) {
  const c = copy[locale] || copy.en;
  const type = String(place.type || "").toLowerCase();
  const hotelView = isHotelView({ ...place, city });
  const venueView = isVenueView(place);
  const venueCopy = venueDesignCopy(locale);
  const category = types[locale]?.[type] || type.replaceAll("_", " ");
  const local = (path) => {
    const [pathname, query] = path.split("?");
    return localePath(pathname, locale) + (query ? `?${query}` : "");
  };
  const cityHref = local(cityPath(city));
  const categoryHref = venueCategoryPath(city, type, locale);
  const mapHref = local(citySelectionPath(city, { placeId: String(place.id) }));
  const reviewHref = local(citySelectionPath(city, { placeId: String(place.id), extraParams: { review: "1" } }));
  const reviews = Number(place.reviewCount || 0);
  const rating = Number(place.avgRating);
  const hasRating = reviews > 0 && Number.isFinite(rating) && rating > 0;
  const directions = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.location || `${place.name}, ${cityName}`)}`;
  const exploreLinks = [
    { href: cityHref, label: c.city },
    { href: local(`${cityPath(city)}/directory`), label: c.places },
    { href: local(`${cityPath(city)}?section=events`), label: c.events },
  ];

  return (
    <div className={`mx-auto max-w-6xl pb-28 ${hotelView ? hotelStyles.canonical : venueView ? venueStyles.canonical : ""}`}>
      <nav aria-label="Queer Atlas" className="flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-white/10 py-3">
        <Link href={local("/")} className="qa-display text-xl font-semibold tracking-tight focus-visible:outline-2 focus-visible:outline-cyan-200">Queer<span className="text-cyan-200">Atlas</span><span className="text-fuchsia-300">.</span></Link>
        <ol className="flex min-w-0 flex-wrap items-center gap-2 text-sm text-slate-400">
          <li><Link href={cityHref} className="py-3 text-cyan-100 hover:underline">{cityName}</Link></li>
          <li aria-hidden="true">/</li>
          <li><Link href={categoryHref} className="py-3 hover:text-cyan-100 hover:underline">{venueCategoryTopic(type) ? category : c.morePlaces}</Link></li>
        </ol>
      </nav>

      <header className={`relative isolate py-10 sm:py-16 ${hotelView ? hotelStyles.canonicalHeader : venueView ? venueStyles.canonicalHeader : ""}`}>
        {venueView && <div className={venueStyles.canonicalIdentity}><VenueCategorySymbol type={type} className={venueStyles.symbol} /><span className={venueStyles.eyebrow}>Queer Atlas / {cityName || city}</span></div>}
        <div aria-hidden="true" className="pointer-events-none absolute -top-8 right-0 -z-10 h-64 w-64 rounded-full bg-fuchsia-500/10 blur-3xl sm:w-96" />
        <p className="mb-4 flex items-center gap-2 text-sm font-medium text-cyan-200"><span className="h-1.5 w-1.5 rounded-full bg-fuchsia-300" />{category} <span className="text-white/30">·</span> {cityName}</p>
        <h1 className="qa-display max-w-4xl break-words text-4xl font-semibold leading-[1.05] tracking-[-0.04em] sm:text-6xl lg:text-7xl">{place.name}</h1>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm">
          <Link href={reviewHref} className="inline-flex min-h-11 items-center gap-2 text-amber-100 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-cyan-200">
            <Star size={16} aria-hidden="true" className={hasRating ? "fill-amber-200 text-amber-200" : "text-amber-200"} />
            {hasRating ? <><span className="font-semibold">{rating.toFixed(1)}</span><span className="text-slate-300">{c.reviews} ({reviews})</span></> : reviews > 0 ? `${c.reviews} (${reviews})` : c.first}
          </Link>
          <LegacyVibe value={place.vibe} />
        </div>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Link href={mapHref} className={`${action} bg-cyan-200 text-[#111724] hover:bg-cyan-100`}>
            <MapPin size={18} aria-hidden="true" />
            {c.map}
            <ArrowRight size={17} aria-hidden="true" />
          </Link>
          <a href={directions} target="_blank" rel="noopener noreferrer" className={`${action} border border-white/20 bg-white/5 text-white hover:bg-white/10`}>
            {c.directions}
            <ArrowUpRight size={17} aria-hidden="true" />
          </a>
        </div>
        {hotelView && <HotelBooking place={{ id: place.id, name: place.name, type: place.type, city }} locale={locale} placement="hotel_page" />}
        <AmbassadorLink kind="venue" entity={{ id: place.id, city, name: place.name, type: place.type, ambassador_protected: place.ambassador_protected, seo_indexable: place.seo_indexable, seo_quality_status: place.seo_quality_status }} />
        <VenueGallery venue={place} />
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-10">
        <div className="min-w-0 space-y-8">
          <section className={hotelView ? hotelStyles.story : venueView ? venueStyles.canonicalStory : "rounded-3xl border border-white/10 bg-[#211b30]/70 p-6 sm:p-8"}>
            <h2 className="qa-display text-2xl font-semibold tracking-tight">{venueView ? venueCopy.about : c.about}</h2>
            <FormattedDescription className="mt-5 text-base leading-7 text-slate-200" value={place.description?.trim() || c.empty} />
          </section>
          {type === "hotel" ? (
            <HotelKnowBeforeYouGo place={place} t={t} variant={hotelView ? "hotel" : "default"} className={hotelView ? "" : "rounded-3xl border border-white/10 bg-[#211b30]/70 p-6 sm:p-8"} />
          ) : (
            <div className={venueView ? venueStyles.intel : undefined}><VenuePracticalIntel place={place} compact={venueView} locale={locale} /></div>
          )}
          <VenueLocalInsight venue={{ ...place, city }} locale={locale} />
        </div>

        <aside className="row-start-1 min-w-0 space-y-5 lg:sticky lg:top-6 lg:col-start-2 lg:row-start-auto" aria-label={c.visit}>
          <section className="rounded-3xl border border-cyan-200/20 bg-gradient-to-br from-[#233244] to-[#201c30] p-6">
            <h2 className="qa-display text-xl font-semibold">{c.visit}</h2>
            <dl className="mt-6 space-y-6 text-sm">
              <div><dt className="flex items-center gap-2 text-cyan-200"><MapPin size={15} aria-hidden="true" />{c.address}</dt><dd className="mt-2 break-words leading-6 text-slate-100">{place.location || cityName}</dd></div>
              <div><dt className="flex items-center gap-2 text-cyan-200"><Clock3 size={15} aria-hidden="true" />{c.hours}</dt><dd className="mt-2 whitespace-pre-line leading-6 text-slate-100">{String(place.hours || "").trim() || c.unknown}</dd></div>
            </dl>
            {place.link && <a href={String(place.link)} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-fuchsia-200 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-cyan-200">{c.website}<ArrowUpRight size={16} aria-hidden="true" /></a>}
          </section>
          <VenueUpcomingEvents venue={{ ...place, city }} />
          {bookingHref && !hotelView && <section className="rounded-3xl border border-[#e7c67f]/30 bg-[#e7c67f]/[0.08] p-6">
            <h2 className="qa-display text-xl font-semibold text-[#f2d997]">{c.stay}</h2>
            <p className="mt-3 text-sm leading-6 text-slate-200">{t("city.bookingAvailabilityHint", "Check current prices and availability on Booking.com.")}</p>
            <a href={bookingHref} target="_blank" rel="sponsored noopener noreferrer" className={`${action} mt-5 w-full bg-[#e7c67f] text-[#211b33] hover:bg-[#f2d997]`}>{t("city.checkAvailabilityOnBooking", "Check availability on Booking.com")}<ArrowUpRight size={17} aria-hidden="true" /></a>
            <p className="mt-3 text-xs leading-5 text-slate-400">{t("city.bookingAffiliateDisclosure", "Via Booking.com · Queer Atlas may earn a commission at no extra cost to you.")}</p>
          </section>}
        </aside>
      </div>

      <nav aria-label={`${c.explore} ${cityName}`} className="mt-12 border-t border-white/10 py-8 sm:mt-16">
        <h2 className="qa-display mb-5 text-2xl font-semibold">{c.explore} {cityName}</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {exploreLinks.map(({ href, label }) => (
            <Link key={href} href={href} className="group flex min-h-16 items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-4 text-sm font-medium text-slate-200 transition-colors hover:border-fuchsia-200/30 hover:bg-fuchsia-200/5 focus-visible:outline-2 focus-visible:outline-cyan-200">
              {label}
              <ArrowRight size={17} className="shrink-0 text-cyan-200" aria-hidden="true" />
            </Link>
          ))}
        </div>
        {type === "hotel" && <Link href={local("/topics/hotels")} className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm text-cyan-200 hover:underline">{hotelGuide[locale].heading} {hotelGuide[locale].subtitle}<ArrowRight size={16} aria-hidden="true" /></Link>}
      </nav>
    </div>
  );
}
