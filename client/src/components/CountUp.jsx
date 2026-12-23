import { useCountUp } from '../hooks/useCountUp.js';

export default function CountUp({ to, decimals = 0, suffix = '' }) {
  const v = useCountUp(to, 1600, decimals);
  return <b>{v.toFixed(decimals)}{suffix}</b>;
}
