export const MEDIA_ASSETS = {
  hero: '/src/assets/images/hero_service_hall_1797783141034.jpg',
  clinic: '/src/assets/images/service_clinic_desk_1797783141959.jpg',
  campus: '/src/assets/images/service_campus_office_1797783141834.jpg',
  support: '/src/assets/images/service_support_centre_1797783139873.jpg',
};

export function getServiceImage(imageKey) {
  return MEDIA_ASSETS[imageKey] || MEDIA_ASSETS.hero;
}

export function formatShortDate(isoDate) {
  if (!isoDate) return '—';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatTime(timeStr) {
  if (!timeStr) return '—';
  const [h, m] = timeStr.slice(0, 5).split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return timeStr;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatDateTime(isoTs) {
  if (!isoTs) return '—';
  const dt = new Date(isoTs);
  if (Number.isNaN(dt.getTime())) return isoTs;
  return dt.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function todayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
