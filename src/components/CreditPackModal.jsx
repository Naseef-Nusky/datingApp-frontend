import { useEffect, useMemo, useState } from 'react';
import { FaTimes } from 'react-icons/fa';
import axios from 'axios';
import CreditCostsPanel from './CreditCostsPanel';
import { formatOfferCountdown, refillOffLabel, refillWasPrice } from '../utils/offerCountdown';
import { liveCreditSettingsRequest, subscribeCreditSettingsRefresh } from '../utils/creditSettingsLive';

const DEFAULT_REFILL_PACKS = [
  { id: 'p20', credits: 20, price: 12, offPercent: 25, offLabel: '25% OFF', wasPrice: 16 },
  { id: 'p60', credits: 60, price: 33, offPercent: 25, offLabel: '25% OFF', wasPrice: 44 },
  { id: 'p175', credits: 175, price: 86, badge: 'POPULAR', offPercent: 25, offLabel: '25% OFF', wasPrice: 114.67 },
  { id: 'p420', credits: 420, price: 194, offPercent: 25, offLabel: '25% OFF', wasPrice: 258.67 },
  { id: 'p1000', credits: 1000, price: 425, badge: 'BEST VALUE', offPercent: 25, offLabel: '25% OFF', wasPrice: 566.67 },
];

const DEFAULT_OFFER = {
  enabled: true,
  buttonText: '25%+ OFF CREDITS',
  showTimer: false,
  endsAt: '',
};

function isLegacyPacks(packs) {
  const ids = (packs || []).map((pack) => String(pack?.id || ''));
  const prices = (packs || []).map((pack) => Number(pack?.price));
  return ids.includes('p50') || ids.includes('p160') || prices.includes(16) || prices.includes(39);
}

function money(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n.toFixed(2) : '0.00';
}

const CreditPackModal = ({ isOpen, onClose, requiredCredits = 0, returnPath = null }) => {
  const [packs, setPacks] = useState(DEFAULT_REFILL_PACKS);
  const [selectedPackId, setSelectedPackId] = useState(DEFAULT_REFILL_PACKS[2]?.id || DEFAULT_REFILL_PACKS[0]?.id);
  const [purchasing, setPurchasing] = useState(false);
  const [error, setError] = useState(null);
  const [showCosts, setShowCosts] = useState(false);
  const [offer, setOffer] = useState(DEFAULT_OFFER);
  const [remaining, setRemaining] = useState('');

  useEffect(() => {
    if (!isOpen) return undefined;
    setShowCosts(false);
    setError(null);
    let cancelled = false;
    const load = () => {
      axios
        .get('/api/credits/refill-packs', liveCreditSettingsRequest())
        .then((res) => {
          if (cancelled) return;
          if (Array.isArray(res.data?.packs) && res.data.packs.length && !isLegacyPacks(res.data.packs)) {
            setPacks(res.data.packs);
          } else {
            setPacks(DEFAULT_REFILL_PACKS);
          }
        })
        .catch(() => {});
      axios
        .get('/api/credits/offer-banner', liveCreditSettingsRequest())
        .then((res) => {
          if (!cancelled && res.data) setOffer({ ...DEFAULT_OFFER, ...res.data });
        })
        .catch(() => {});
    };
    load();
    const unsubscribe = subscribeCreditSettingsRefresh(load);
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !offer.showTimer || !offer.endsAt) {
      setRemaining('');
      return undefined;
    }
    const tick = () => setRemaining(formatOfferCountdown(offer.endsAt));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [isOpen, offer.showTimer, offer.endsAt]);

  const minimumCredits = Math.max(0, Number(requiredCredits) || 0);
  const packsToShow = useMemo(() => {
    const eligible = minimumCredits > 0
      ? packs.filter((pack) => (Number(pack?.credits) || 0) >= minimumCredits)
      : packs;
    return eligible.length ? eligible : packs;
  }, [packs, minimumCredits]);

  useEffect(() => {
    if (!isOpen || !packsToShow.length) return;
    const stillVisible = packsToShow.some((pack) => pack.id === selectedPackId);
    if (!stillVisible) {
      const preferred = packsToShow.find((pack) => pack.id === 'p175') || packsToShow[0];
      setSelectedPackId(preferred.id);
    }
  }, [isOpen, packsToShow, selectedPackId]);

  if (!isOpen) return null;

  const selectedPack = packsToShow.find((pack) => pack.id === selectedPackId) || packsToShow[0];
  const offerText = offer.buttonText || DEFAULT_OFFER.buttonText;

  const handlePurchase = async () => {
    if (!selectedPack) return;
    setError(null);
    setPurchasing(true);
    try {
      const { data } = await axios.post('/api/credits/refill-checkout-session', {
        packId: selectedPack.id,
        returnPath: returnPath || undefined,
      });
      if (data?.url) {
        onClose?.();
        window.location.href = data.url;
        return;
      }
      if (data?.message?.includes('not configured')) {
        setError('Payment is not configured. Please try again later.');
        return;
      }
      setError('Could not start checkout.');
    } catch (err) {
      if (err.response?.status === 503 || err.response?.data?.message?.includes('Stripe')) {
        setError('Payment is not configured. Please try again later.');
        return;
      }
      setError(err.response?.data?.message || 'Failed to start checkout');
    } finally {
      setPurchasing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-4 bg-black/55" onClick={onClose}>
      <div
        className="relative bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[calc(92*var(--vh))] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between px-5 sm:px-7 pt-6 pb-4 border-b border-[#E4DCEB]">
          <div className="min-w-0">
            <h2 className="text-2xl font-bold text-[#1A1224]">Top up your Credits</h2>
            {offer.enabled ? (
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-[#1A1224]">
                <span>Use your {offerText} on all Credit packs{remaining ? ' within:' : '.'}</span>
                {remaining ? (
                  <span className="rounded-md bg-[#F8E7A1] px-2 py-0.5 font-bold tabular-nums text-[#C2410C]">
                    {remaining}
                  </span>
                ) : null}
              </div>
            ) : (
              <p className="mt-1 text-sm text-[#6B6280]">
                Use Credits for messaging, video calls and other features.
              </p>
            )}
            {minimumCredits > 0 && (
              <p className="mt-2 text-sm font-semibold text-[#B5458F]">
                You need at least {minimumCredits} credits to complete this action.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="relative z-20 ml-3 p-2 rounded-full hover:bg-[#F5F2F8] text-[#6B6280]"
            aria-label="Close"
          >
            <FaTimes />
          </button>
        </div>

        <div className="p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-2 gap-7">
          <div>
            <p className="text-sm font-semibold text-[#1A1224] mb-3">
              Save more on bigger packs: lower price per Credit.
            </p>
            {error && <p className="text-red-600 text-sm mb-3">{error}</p>}
            <div className="space-y-2.5">
              {packsToShow.map((pack) => {
                const credits = Number(pack.credits) || 0;
                const price = Number(pack.price) || 0;
                const wasPrice = refillWasPrice(pack);
                const active = selectedPack?.id === pack.id;
                const unit = credits > 0 ? price / credits : 0;
                const wasUnit = credits > 0 && wasPrice > price ? wasPrice / credits : 0;
                const offLabel = refillOffLabel(pack);
                return (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => setSelectedPackId(pack.id)}
                    className={[
                      'w-full rounded-xl border px-4 py-3 text-left transition',
                      active
                        ? 'border-transparent bg-gradient-vantage text-white shadow-md'
                        : 'border-[#B5458F]/40 bg-white hover:border-[#5A2D8A]',
                    ].join(' ')}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={[
                          'h-5 w-5 rounded-full border flex items-center justify-center',
                          active ? 'border-white bg-white' : 'border-[#B5458F]',
                        ].join(' ')}
                      >
                        {active && <span className="h-2.5 w-2.5 rounded-full bg-[#5A2D8A]" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className={`text-base font-bold ${active ? 'text-white' : 'text-[#1A1224]'}`}>
                          {credits} Credits
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          {offLabel ? (
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${active ? 'bg-white/20 text-white' : 'bg-[#F3EEF8] text-[#5A2D8A]'}`}>
                              {offLabel}
                            </span>
                          ) : null}
                          {pack.badge ? (
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${active ? 'bg-white/20 text-white' : 'bg-[#F3EEF8] text-[#5A2D8A]'}`}>
                              {pack.badge}
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={`text-lg font-bold ${active ? 'text-white' : 'text-[#1A1224]'}`}>
                          {money(unit)} USD
                        </div>
                        {wasUnit > 0 ? (
                          <div className={`text-xs line-through ${active ? 'text-white/75' : 'text-[#6B6280]'}`}>
                            {money(wasUnit)} USD per Credit
                          </div>
                        ) : (
                          <div className={`text-xs ${active ? 'text-white/80' : 'text-[#6B6280]'}`}>
                            per Credit
                          </div>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="mt-4 text-center text-lg font-semibold text-[#1A1224]">
              You pay: {money(selectedPack?.price)} USD in total.
            </p>
          </div>

          <div className="rounded-2xl bg-[#F7F5F9] p-5">
            <p className="text-sm text-[#6B6280]">
              Use Credits for messaging, video calls and other features, see what each feature costs.
            </p>
            <button
              type="button"
              onClick={() => setShowCosts((v) => !v)}
              className="mt-2 text-sm font-semibold text-[#5A2D8A] hover:underline"
            >
              View credit costs
            </button>
            <CreditCostsPanel open={showCosts} />

            <div className="mt-5 text-sm text-[#1A1224]">
              You’ve selected {selectedPack?.credits ?? 0} Credits for {money(selectedPack?.price)} USD.
              Credits are added to your balance after successful payment.
            </div>

            <button
              type="button"
              onClick={handlePurchase}
              disabled={purchasing}
              className="mt-5 w-full rounded-lg bg-gradient-vantage py-3.5 text-sm font-bold tracking-wide text-white hover:opacity-95 disabled:opacity-60"
            >
              {purchasing ? 'PROCESSING...' : `PAY ${money(selectedPack?.price)} USD`}
            </button>
            <p className="mt-3 text-xs text-[#6B6280]">
              Need more credits later? You can buy another pack whenever you like.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CreditPackModal;
