function money2(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100) / 100;
}

export function parseOffPercent(pack) {
  if (pack?.offPercent !== '' && pack?.offPercent != null && Number.isFinite(Number(pack.offPercent))) {
    return Math.max(0, Math.min(99, Number(pack.offPercent)));
  }
  const match = String(pack?.offLabel || pack?.saveLabel || '').match(/(\d+(?:\.\d+)?)\s*%/);
  if (!match) return 0;
  return Math.max(0, Math.min(99, Number(match[1])));
}

export function calcWasPrice(price, offPercent) {
  const selling = money2(price);
  const off = Number(offPercent) || 0;
  if (selling <= 0 || off <= 0 || off >= 100) return 0;
  return money2(selling / (1 - off / 100));
}

export function calcOffPercent(wasPrice, price) {
  const was = money2(wasPrice);
  const selling = money2(price);
  if (was <= 0 || selling <= 0 || selling >= was) return 0;
  return Math.round(((was - selling) / was) * 100);
}

export function refillWasPrice(pack) {
  const price = money2(pack?.price);
  const was = money2(pack?.wasPrice);
  if (was > price) return was;
  return calcWasPrice(price, parseOffPercent(pack));
}

export function refillOffPercent(pack) {
  const price = money2(pack?.price);
  const was = refillWasPrice(pack);
  if (was > price) return calcOffPercent(was, price);
  return Math.round(parseOffPercent(pack));
}

export function refillOffLabel(pack) {
  const off = refillOffPercent(pack);
  return off > 0 ? `${off}% OFF` : '';
}
