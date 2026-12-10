import type { NavKey } from '@/lib/nav';
import { BedIcon, PlaneIcon, WalletIcon } from './icons';

export function NavIcon({ navKey, size }: { navKey: NavKey; size?: number }) {
  if (navKey === 'flights') return <PlaneIcon size={size} />;
  if (navKey === 'stays') return <BedIcon size={size} />;
  return <WalletIcon size={size} />;
}
