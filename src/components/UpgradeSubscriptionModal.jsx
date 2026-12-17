import { useEffect, useMemo, useState } from 'react';
import { FaCheck, FaTimes, FaComment, FaPaperPlane, FaCoins, FaWallet, FaInfinity } from 'react-icons/fa';
import axios from 'axios';
import CreditCostsPanel from './CreditCostsPanel';
import { liveCreditSettingsRequest, subscribeCreditSettingsRefresh } from '../utils/creditSettingsLive';

const DEFAULT_PACKS = [
  { plan: 'basic', creditsLabel: '150 Credits/Mo', price: '18.75', perDay: '0.63', featuredNote: '150 credits per month' },
  { plan: 'premium', creditsLabel: '600 Credits/Mo', price: '126.00', perDay: '4.00' },
  { plan: 'vip', creditsLabel: '1500 Credits/Mo', price: '285.00', perDay: '9.10' },
];

const DEFAULT_BONUSES = [
  { iconType: 'paperplane', bold: 'Make the first move', rest: 'Spot someone you’d like to get to know? Send a message and see where it leads.' },
  { iconType: 'comment', bold: 'Go beyond small talk', rest: 'Find out what you have in common and see if there’s a spark.' },
  { iconType: 'infinity', bold: 'Pick up where you left off', rest: 'Keep your messages together so it’s easy to find a conversation and jump back in.' },
  { iconType: 'coins', bold: 'Use your credits your way', rest: 'Keep chatting, send a virtual gift, or take the conversation to a video call.' },
  { iconType: 'wallet', bold: 'Top up whenever you like', rest: 'If you need more credits, you can buy another pack whenever you’re ready.' },
];

const BONUS_ICON_FALLBACKS = ['paperplane', 'comment', 'infinity', 'coins', 'wallet'];

function uniqueBonusIcons(bonuses) {
  const seen = new Set();
  return (bonuses || []).map((item, idx) => {
    let iconType = String(item?.iconType || BONUS_ICON_FALLBACKS[idx] || 'wallet');
    if (iconType === 'coins' && /top up/i.test(String(item?.bold || ''))) iconType = 'wallet';
    if (seen.has(iconType)) {
      iconType = BONUS_ICON_FALLBACKS.find((candidate) => !seen.has(candidate)) || 'wallet';
    }
    seen.add(iconType);
    return { ...item, iconType };
  });
}

function isLegacyPacks(packs) {
  return (packs || []).some((pack) => ['19.99', '149', '299'].includes(String(pack?.price)));
}

function money(value) {
  const n = Number(String(value ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) ? n.toFixed(2) : '0.00';
}

function perDayForPack(pack) {
  if (pack?.perDay) return pack.perDay;
  const fallback = DEFAULT_PACKS.find(
    (item) => item.plan === pack?.plan && String(item.price) === String(pack?.price)
  );
  if (fallback?.perDay) return fallback.perDay;
  const price = Number(String(pack?.price ?? '').replace(/[^0-9.]/g, ''));
  if (Number.isFinite(price) && price > 0) return (price / 30).toFixed(2);
  return '';
}

function renderBonusIcon(iconType) {
  const iconClass = 'text-white text-sm';
  switch (iconType) {
    case 'coins':
      return <FaCoins className={iconClass} />;
    case 'wallet':
      return <FaWallet className={iconClass} />;
    case 'comment':
      return <FaComment className={iconClass} />;
    case 'paperplane':
      return <FaPaperPlane className={iconClass} />;
    default:
      return <FaInfinity className={iconClass} />;
  }
}

export default function UpgradeSubscriptionModal({ isOpen, onClose }) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [config, setConfig] = useState(null);
  const [showAllPlans, setShowAllPlans] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState('basic');
  const [showCosts, setShowCosts] = useState(false);

  useEffect(() => {
    if (!isOpen) return undefined;
    setShowAllPlans(false);
    setSelectedPlan('basic');
    setShowCosts(false);
    setError(null);
    let cancelled = false;
    const load = () => {
      axios
        .get('/api/credits/subscription-modal', liveCreditSettingsRequest())
        .then((res) => {
          if (cancelled) return;
          if (res.data && (res.data.subscriptionPacks?.length || res.data.subscriptionModalTitle)) {
            setConfig(res.data);
          }
        })
        .catch(() => {
          if (!cancelled) setConfig({});
        });
    };
    load();
    const unsubscribe = subscribeCreditSettingsRefresh(load);
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [isOpen]);

  const packs = useMemo(() => {
    const incoming = config?.subscriptionPacks;
    if (incoming?.length && !isLegacyPacks(incoming)) return incoming;
    return DEFAULT_PACKS;
  }, [config]);

  const bonuses = uniqueBonusIcons(
    config?.subscriptionBonuses?.length && !isLegacyPacks(config?.subscriptionPacks)
      ? config.subscriptionBonuses
      : DEFAULT_BONUSES
  );
  const title = (!config?.subscriptionModalTitle || String(config.subscriptionModalTitle).includes('FREELY'))
    ? 'Real chemistry starts with a conversation'
    : config.subscriptionModalTitle;
  const subtitle = (!config?.subscriptionStep1Title || String(config.subscriptionStep1Title).startsWith('1.'))
    ? 'Get to know someone new or pick up where you left off with a monthly credit pack from Vantage Dating.'
    : config.subscriptionStep1Title;
  const benefitsTitle = (!config?.subscriptionStep2Title || String(config.subscriptionStep2Title).startsWith('2.'))
    ? 'Get to know each other better'
    : config.subscriptionStep2Title;
  const costLinkText = config?.subscriptionCostLinkText && !String(config.subscriptionCostLinkText).includes('cost of services')
    ? config.subscriptionCostLinkText
    : 'View credit costs';
  const disclaimer = (!config?.subscriptionDisclaimer || String(config.subscriptionDisclaimer).includes('1st month'))
    ? 'This is a recurring monthly subscription. You can cancel anytime in your profile settings.'
    : config.subscriptionDisclaimer;

  const visiblePacks = showAllPlans || packs.length <= 3 ? packs : packs.slice(0, 3);
  const selectedPack = packs.find((pack) => pack.plan === selectedPlan) || packs[0];

  if (!isOpen) return null;

  const handleSubscribe = async () => {
    if (!selectedPack?.plan) return;
    setError(null);
    setSubmitting(true);
    try {
      const returnPath = `${window.location.pathname}${window.location.search || ''}`;
      const { data } = await axios.post('/api/credits/create-checkout-session', {
        plan: selectedPack.plan,
        returnPath,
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
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-4 bg-black/55" onClick={onClose}>
      <div
        className="relative bg-white rounded-2xl shadow-2xl max-w-5xl w-full max-h-[calc(92*var(--vh))] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative min-h-[148px] sm:min-h-[176px] overflow-hidden rounded-t-2xl">
          <img
            src="/landing-connection.jpg"
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B1220]/90 via-[#3D1D5C]/75 to-[#5A2D8A]/45" />
          <div className="relative px-5 sm:px-8 py-7 sm:py-9 pr-14 text-white pointer-events-none">
            <h2 className="text-2xl sm:text-3xl font-semibold leading-tight">{title}</h2>
            <p className="mt-2 max-w-2xl text-sm sm:text-base text-white/90">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 z-20 p-2 rounded-full bg-white/90 text-[#1A1224] hover:bg-white transition"
            aria-label="Close"
          >
            <FaTimes />
          </button>
        </div>

        <div className="p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-7">
          <div>
            {error && <p className="text-red-600 text-sm mb-3">{error}</p>}
            <div className="space-y-3">
              {visiblePacks.map((pack) => {
                const active = selectedPack?.plan === pack.plan;
                return (
                  <button
                    key={pack.plan}
                    type="button"
                    onClick={() => setSelectedPlan(pack.plan)}
                    className={[
                      'w-full rounded-xl border px-4 py-4 text-left transition',
                      active
                        ? 'border-transparent bg-gradient-vantage text-white shadow-md'
                        : 'border-[#E4DCEB] bg-white hover:border-[#B5458F]',
                    ].join(' ')}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className={`text-lg font-bold ${active ? 'text-white' : 'text-[#1A1224]'}`}>
                          {pack.creditsLabel}
                        </div>
                        <div className={`mt-3 text-xl font-semibold ${active ? 'text-white' : 'text-[#5A2D8A]'}`}>
                          ${money(pack.price)}
                          <span className={`ml-2 text-sm font-medium ${active ? 'text-white/85' : 'text-[#6B6280]'}`}>
                            USD per month
                          </span>
                        </div>
                        {perDayForPack(pack) && (
                          <div className={`mt-1 text-sm font-semibold ${active ? 'text-white' : 'text-[#B5458F]'}`}>
                            {money(perDayForPack(pack))} USD per day
                          </div>
                        )}
                      </div>
                      <span
                        className={[
                          'mt-1 flex h-6 w-6 items-center justify-center rounded-full border',
                          active ? 'border-white bg-white text-[#5A2D8A]' : 'border-[#E4DCEB] text-transparent',
                        ].join(' ')}
                      >
                        <FaCheck className="text-xs" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {!showAllPlans && packs.length > 3 && (
              <button
                type="button"
                onClick={() => setShowAllPlans(true)}
                className="mt-3 text-sm font-semibold text-[#5A2D8A] hover:underline"
              >
                Show more plans
              </button>
            )}

            <button
              type="button"
              onClick={handleSubscribe}
              disabled={submitting}
              className="mt-5 w-full rounded-lg bg-gradient-vantage py-3.5 text-sm font-bold tracking-wide text-white hover:opacity-95 disabled:opacity-60"
            >
              {submitting ? 'STARTING CHECKOUT...' : 'CONTINUE TO CHECKOUT'}
            </button>
            <p className="mt-3 text-center text-xs text-[#6B6280]">
              Need more credits later? You can buy another pack whenever you like.
            </p>
          </div>

          <div>
            <h3 className="text-lg font-semibold text-[#1A1224] mb-4">{benefitsTitle}</h3>
            <ul className="space-y-4">
              {bonuses.map((item, idx) => (
                <li key={`${item.bold}-${idx}`} className="flex gap-3 items-start">
                  <div className="flex-shrink-0 w-10 h-10 rounded-full bg-gradient-vantage text-white flex items-center justify-center">
                    {renderBonusIcon(item.iconType)}
                  </div>
                  <div>
                    <p className="font-semibold text-[#1A1224]">{item.bold}</p>
                    <p className="text-sm text-[#6B6280] mt-0.5">{String(item.rest || '').trim()}</p>
                  </div>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => setShowCosts((v) => !v)}
              className="mt-5 text-sm font-semibold text-[#5A2D8A] hover:underline"
            >
              {costLinkText}
            </button>
            <CreditCostsPanel open={showCosts} />
            <p className="mt-4 text-xs text-[#6B6280]">{disclaimer}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
