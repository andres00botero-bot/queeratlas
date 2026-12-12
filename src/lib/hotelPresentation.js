export { hotelBookingCopy } from './i18n/hotelBooking.js';

export function isHotelView(place) {
  return String(place?.type || '').trim().toLowerCase() === 'hotel';
}
