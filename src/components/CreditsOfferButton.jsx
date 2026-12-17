import { useEffect, useState } from 'react';
import axios from 'axios';
import { formatOfferCountdown } from '../utils/offerCountdown';
import { liveCreditSettingsRequest, subscribeCreditSettingsRefresh } from '../utils/creditSettingsLive';

const DEFAULT_OFFER = {
  enabled: false,
  buttonText: '',
  showTimer: false,
  endsAt: '',
};

export default function CreditsOfferButton({ onClick, fallbackLabel, compact = false }) {
  const [offer, setOffer] = useState(DEFAULT_OFFER);
  const [remaining, setRemaining] = useState('');

  useEffect(() => {
    let cancelled = false;
    const loadOffer = () => {
      axios
        .get('/api/credits/offer-banner', liveCreditSettingsRequest())
        .then((res) => {
          if (!cancelled && res.data) {
            const buttonText = String(res.data.buttonText || '').trim();
            setOffer({
              ...DEFAULT_OFFER,
              ...res.data,
              enabled: res.data.enabled === true && Boolean(buttonText),
              buttonText,
            });
          }
        })
        .catch(() => {});
    };
    loadOffer();
    const unsubscribe = subscribeCreditSettingsRefresh(loadOffer);
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!offer.showTimer || !offer.endsAt) {
      setRemaining('');
      return undefined;
    }
    const tick = () => setRemaining(formatOfferCountdown(offer.endsAt));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [offer.showTimer, offer.endsAt]);

  const label = offer.enabled && offer.buttonText ? offer.buttonText : fallbackLabel;

  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'relative inline-flex items-center justify-center rounded-lg font-bold tracking-wide text-white shadow-sm transition hover:opacity-95',
        'bg-gradient-vantage',
        remaining ? 'mt-1.5' : '',
        compact
          ? 'max-w-[5.75rem] px-1.5 py-1 text-[9px] leading-[1.05] sm:max-w-none sm:px-2 sm:text-[10px]'
          : 'px-4 py-2 text-sm',
      ].join(' ')}
    >
      <span className={compact ? 'whitespace-normal text-center' : 'whitespace-nowrap'}>{label}</span>
      {offer.enabled && remaining ? (
        <span
          className={[
            'absolute -top-2 right-0 z-10 rounded-full bg-[#F8E7A1] px-1.5 py-0.5 font-bold tabular-nums leading-none text-[#5A2D8A] shadow-sm',
            compact ? 'text-[8px]' : 'text-[10px]',
          ].join(' ')}
        >
          {remaining}
        </span>
      ) : null}
    </button>
  );
}
