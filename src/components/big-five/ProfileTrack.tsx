import { cn } from '@/lib/utils';
import { LEVEL_NAME, type ScaleScore } from '@/lib/bigFive/scoring';

const MIN = 20;
const MAX = 80;
const at = (t: number) => ((Math.min(MAX, Math.max(MIN, t)) - MIN) / (MAX - MIN)) * 100;

/** Смуга від 20 до 80 T: світлий середній діапазон, лінія меж і точка результату. */
export const ProfileTrack = ({ score, className }: { score: ScaleScore; className?: string }) => (
  <div
    role="img"
    aria-label={`T-бал ${Math.round(score.t)}, межі від ${Math.round(score.lo)} до ${Math.round(score.hi)}, рівень ${LEVEL_NAME[score.level]}`}
    className={cn('relative h-7', className)}
  >
    <div className="absolute inset-y-0 rounded-sm bg-primary/10" style={{ left: `${at(45)}%`, width: `${at(55) - at(45)}%` }} />
    <div className="absolute inset-x-0 top-1/2 h-px bg-border" />
    <div
      className="absolute top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-primary/55"
      style={{ left: `${at(score.lo)}%`, width: `${at(score.hi) - at(score.lo)}%` }}
    />
    <div
      className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary ring-2 ring-card"
      style={{ left: `${at(score.t)}%` }}
    />
  </div>
);

/** Підписи під смугою: словами, щоб графік читався без знання T-балів. */
export const TrackLegend = ({ className }: { className?: string }) => (
  <div className={cn('relative h-5 text-xs text-muted-foreground', className)} aria-hidden="true">
    <span className="absolute left-0">нижче</span>
    <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap">середній рівень</span>
    <span className="absolute right-0">вище</span>
  </div>
);
