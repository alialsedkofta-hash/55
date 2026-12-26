import {
  Droplets,
  Zap,
  Snowflake,
  Hammer,
  PaintRoller,
  HardHat,
  LayoutGrid,
  Grid2x2,
  Wrench,
} from 'lucide-react';
import type { TradeId } from '../types/hirfa';

interface TradeIconProps {
  trade: TradeId | 'all';
  className?: string;
}

export function TradeIcon({ trade, className = 'w-4 h-4' }: TradeIconProps) {
  switch (trade) {
    case 'plumbing':
      return <Droplets className={className} aria-hidden="true" />;
    case 'electrical':
      return <Zap className={className} aria-hidden="true" />;
    case 'hvac':
      return <Snowflake className={className} aria-hidden="true" />;
    case 'carpentry':
      return <Hammer className={className} aria-hidden="true" />;
    case 'painting':
      return <PaintRoller className={className} aria-hidden="true" />;
    case 'metalwork':
      return <HardHat className={className} aria-hidden="true" />;
    case 'tiling':
      return <Grid2x2 className={className} aria-hidden="true" />;
    case 'all':
      return <LayoutGrid className={className} aria-hidden="true" />;
    default:
      return <Wrench className={className} aria-hidden="true" />;
  }
}
