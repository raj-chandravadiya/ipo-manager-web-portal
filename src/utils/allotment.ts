export type AllotmentOutcomeBucket =
  | 'MANUAL_CHECK'
  | 'ALLOTTED'
  | 'NOT_ALLOTTED'
  | 'NOT_APPLIED'
  | 'UNCHECKED';

export interface ResolveAllotmentBucketOptions {
  effectiveStatus?: string | null;
  sharesAllotted?: number | null;
  appStatusCode?: string | null;
  isIpoAllotmentEligible?: boolean;
}

const ALLOTMENT_SORT_ORDER: Record<AllotmentOutcomeBucket, number> = {
  MANUAL_CHECK: 0,
  ALLOTTED: 1,
  NOT_ALLOTTED: 2,
  NOT_APPLIED: 3,
  UNCHECKED: 4,
};

/**
 * Maps an application and its registrar/cached check state into a normalized allotment bucket.
 */
export function resolveAllotmentBucket({
  effectiveStatus,
  sharesAllotted,
  appStatusCode,
  isIpoAllotmentEligible = false,
}: ResolveAllotmentBucketOptions): AllotmentOutcomeBucket {
  const status = (effectiveStatus || '').toUpperCase();
  const appCode = (appStatusCode || '').toUpperCase();
  const shares = sharesAllotted ?? 0;

  if (status === 'NOT_APPLIED' || status === 'NOT_FOUND') {
    return 'NOT_APPLIED';
  }

  if (
    status === 'NOT_AVAILABLE' ||
    (status === 'NOT_DECLARED' && isIpoAllotmentEligible)
  ) {
    return 'MANUAL_CHECK';
  }

  if (status === 'ALLOTTED' || shares > 0) {
    return 'ALLOTTED';
  }

  if (status === 'NOT_ALLOTTED' || appCode === 'NOT_ALLOTTED') {
    return 'NOT_ALLOTTED';
  }

  if (appCode === 'CLOSED' && shares === 0) {
    return 'NOT_ALLOTTED';
  }

  return 'UNCHECKED';
}

export function getAllotmentSortRank(bucket: AllotmentOutcomeBucket): number {
  return ALLOTMENT_SORT_ORDER[bucket];
}

export function getAllotmentCardClasses(bucket: AllotmentOutcomeBucket): string {
  switch (bucket) {
    case 'ALLOTTED':
      return 'bg-emerald-50 border-emerald-200';
    case 'NOT_ALLOTTED':
      return 'bg-rose-50 border-rose-200';
    case 'MANUAL_CHECK':
      return 'bg-amber-50 border-amber-200';
    case 'NOT_APPLIED':
    case 'UNCHECKED':
    default:
      return 'bg-white border-slate-200';
  }
}

export function getAllotmentTableRowClasses(bucket: AllotmentOutcomeBucket): string {
  switch (bucket) {
    case 'ALLOTTED':
      return 'bg-emerald-50 hover:bg-emerald-100/70';
    case 'NOT_ALLOTTED':
      return 'bg-rose-50 hover:bg-rose-100/70';
    case 'MANUAL_CHECK':
      return 'bg-amber-50 hover:bg-amber-100/70';
    case 'NOT_APPLIED':
    case 'UNCHECKED':
    default:
      return 'hover:bg-slate-50/60';
  }
}
