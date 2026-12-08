export function stakeCountdown(subscriptionUntil: string | null, now: number) {
  const end = subscriptionUntil ? Date.parse(subscriptionUntil) : NaN;
  if (!Number.isFinite(end)) return null;
  const seconds = Math.max(0, Math.ceil((end - now) / 1000));
  return {
    ended: seconds === 0,
    days: Math.floor(seconds / 86400),
    hours: Math.floor((seconds % 86400) / 3600),
    minutes: Math.floor((seconds % 3600) / 60),
    seconds: seconds % 60,
  };
}