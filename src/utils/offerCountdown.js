export function padTime(value) {
  return String(value).padStart(2, '0');
}

export function formatOfferCountdown(endsAt) {
  const end = new Date(endsAt).getTime();
  if (!Number.isFinite(end)) return '';
  const total = Math.max(0, Math.floor((end - Date.now()) / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return `${padTime(hours)}:${padTime(minutes)}:${padTime(seconds)}`;
}

export { refillOffLabel, refillOffPercent, refillWasPrice } from './refillOfferCalc';
