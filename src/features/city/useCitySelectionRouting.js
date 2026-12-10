import { useCallback } from "react";

export function navigateCitySelection(href, { replace = false } = {}, router) {
  if (typeof window !== "undefined") {
    const target = new URL(href, window.location.href);
    if (target.origin === window.location.origin && target.pathname === window.location.pathname) {
      // These details are already in memory. Keep selection independent of an
      // RSC request and a whole-page view transition (including the WebGL map).
      const next = target.pathname + target.search + target.hash;
      const current = window.location.pathname + window.location.search + window.location.hash;
      if (next !== current) window.history[replace ? "replaceState" : "pushState"](null, "", next);
      return;
    }
  }
  if (replace) router.replace(href, { scroll: false });
  else router.push(href, { scroll: false });
}

export function useCitySelectionRouting({
  pathname,
  searchParams,
  placeId,
  eventId,
  serviceId,
  router,
}) {
  const navigateSelection = useCallback(
    (href, options = {}) => navigateCitySelection(href, options, router),
    [router]
  );

  const buildSelectionUrl = useCallback(
    ({ nextPlaceId = placeId, nextEventId = eventId, nextServiceId = serviceId, review = false } = {}) => {
      const params = new URLSearchParams(searchParams.toString());

      if (nextPlaceId) {
        params.set("placeId", String(nextPlaceId));
      } else {
        params.delete("placeId");
      }

      if (nextEventId) {
        params.set("eventId", String(nextEventId));
      } else {
        params.delete("eventId");
      }

      if (nextServiceId) {
        params.set("serviceId", String(nextServiceId));
      } else {
        params.delete("serviceId");
      }

      params.delete("lat");
      params.delete("lng");
      if (review) params.set("review", "1");
      else params.delete("review");

      const query = params.toString();
      return query ? `${pathname}?${query}` : pathname;
    },
    [eventId, pathname, placeId, searchParams, serviceId]
  );

  const openPlace = useCallback(
    (place, options = {}) => {
      const { review = false, ...navigationOptions } = options;
      navigateSelection(
        buildSelectionUrl({ nextPlaceId: place.id, nextEventId: null, nextServiceId: null, review }),
        navigationOptions
      );
    },
    [buildSelectionUrl, navigateSelection]
  );

  const openEvent = useCallback(
    (event, options = {}) => {
      navigateSelection(
        buildSelectionUrl({ nextPlaceId: null, nextEventId: event.id, nextServiceId: null }),
        options
      );
    },
    [buildSelectionUrl, navigateSelection]
  );

  const openService = useCallback(
    (service, options = {}) => {
      navigateSelection(
        buildSelectionUrl({ nextPlaceId: null, nextEventId: null, nextServiceId: service.id }),
        options
      );
    },
    [buildSelectionUrl, navigateSelection]
  );

  const closeService = useCallback(
    (options = {}) => {
      navigateSelection(buildSelectionUrl({ nextServiceId: null }), options);
    },
    [buildSelectionUrl, navigateSelection]
  );

  const closePlace = useCallback(
    (options = {}) => {
      navigateSelection(buildSelectionUrl({ nextPlaceId: null, nextServiceId: null }), options);
    },
    [buildSelectionUrl, navigateSelection]
  );

  const closeEvent = useCallback(
    (options = {}) => {
      navigateSelection(buildSelectionUrl({ nextEventId: null, nextServiceId: null }), options);
    },
    [buildSelectionUrl, navigateSelection]
  );

  const closeAllDetails = useCallback(
    (options = {}) => {
      navigateSelection(
        buildSelectionUrl({ nextPlaceId: null, nextEventId: null, nextServiceId: null }),
        options
      );
    },
    [buildSelectionUrl, navigateSelection]
  );

  return {
    buildSelectionUrl,
    openPlace,
    openEvent,
    openService,
    closeService,
    closePlace,
    closeEvent,
    closeAllDetails,
  };
}
