import { useEffect, useState } from 'react';
import axios from 'axios';
import { liveCreditSettingsRequest, subscribeCreditSettingsRefresh } from '../utils/creditSettingsLive';

const DEFAULT_COSTS = {
  chatMessage: 0,
  emailSendCredits: 0,
  mingleCredits: 0,
  photoViewCredits: 15,
  videoViewCredits: 15,
  voiceMessageCredits: 10,
  voiceCallPerMinute: 0,
  videoCallPerMinute: 0,
};

function creditWord(n) {
  const value = Number(n) || 0;
  return `${value} credit${value === 1 ? '' : 's'}`;
}

export default function CreditCostsPanel({ open }) {
  const [costs, setCosts] = useState(DEFAULT_COSTS);

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    const load = () => {
      axios
        .get('/api/credits/service-costs', liveCreditSettingsRequest())
        .then((res) => {
          if (!cancelled && res.data && typeof res.data === 'object') {
            setCosts({ ...DEFAULT_COSTS, ...res.data });
          }
        })
        .catch(() => {
          if (!cancelled) setCosts(DEFAULT_COSTS);
        });
    };
    load();
    const unsubscribe = subscribeCreditSettingsRefresh(load);
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [open]);

  if (!open) return null;

  const rows = [
    ['Chat message', costs.chatMessage],
    ['Email', costs.emailSendCredits],
    ["Let's Mingle", costs.mingleCredits],
    ['Photo unlock', costs.photoViewCredits],
    ['Video unlock', costs.videoViewCredits],
    ['Voice message unlock', costs.voiceMessageCredits],
    ['Voice call / min', costs.voiceCallPerMinute],
    ['Video call / min', costs.videoCallPerMinute],
  ];

  return (
    <div className="mt-3 rounded-xl border border-[#E4DCEB] bg-[#F5F2F8] p-3 text-sm text-[#1A1224]">
      <p className="font-semibold mb-2">Credit costs</p>
      <ul className="space-y-1.5">
        {rows.map(([label, value]) => (
          <li key={label} className="flex items-center justify-between gap-3">
            <span className="text-[#6B6280]">{label}</span>
            <span className="font-semibold">{creditWord(value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
