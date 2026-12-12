import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/utils/cn';

export interface StatusTabOption {
  value: string;
  label: string;
  mobileFlexClass?: string;
}

interface StatusTabBarProps {
  options: StatusTabOption[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

/**
 * Top-bar underline section switcher with a smoothly gliding active indicator bar.
 */
export const StatusTabBar: React.FC<StatusTabBarProps> = ({
  options,
  value,
  onChange,
  className,
}) => {
  const tabListRef = useRef<HTMLDivElement | null>(null);
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const syncIndicator = () => {
    const container = tabListRef.current;
    if (!container) return;
    const activeTab = container.querySelector('[aria-selected="true"]') as HTMLElement | null;
    if (!activeTab) return;

    const horizontalInset = activeTab.offsetWidth > 64 ? 8 : 4;
    setIndicator({
      left: activeTab.offsetLeft + horizontalInset,
      width: Math.max(16, activeTab.offsetWidth - horizontalInset * 2),
      ready: true,
    });
  };

  useLayoutEffect(() => {
    syncIndicator();
    const activeTab = tabListRef.current?.querySelector(
      '[aria-selected="true"]',
    ) as HTMLElement | null;
    activeTab?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }, [value, options.length]);

  useEffect(() => {
    const container = tabListRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => syncIndicator());
    observer.observe(container);
    return () => observer.disconnect();
  }, [value]);

  return (
    <div
      ref={tabListRef}
      role="tablist"
      className={cn(
        'relative flex items-stretch border-b border-slate-200 dark:border-slate-800 w-full overflow-x-auto no-scrollbar',
        className,
      )}
    >
      {options.map((opt) => {
        const isSelected = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={isSelected}
            onClick={() => onChange(opt.value)}
            className={cn(
              'relative min-w-0 px-1.5 sm:px-4 md:flex-none md:px-5 py-2.5 text-[11px] sm:text-sm leading-tight text-center flex items-center justify-center transition-colors duration-200 whitespace-normal sm:whitespace-nowrap cursor-pointer select-none bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0e4b3e]/40 dark:focus-visible:ring-emerald-400/40',
              opt.mobileFlexClass || 'flex-1',
              isSelected
                ? 'text-[#0e4b3e] dark:text-emerald-400 font-bold'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-medium',
            )}
          >
            <span>{opt.label}</span>
          </button>
        );
      })}

      {indicator.ready && (
        <span
          aria-hidden="true"
          style={{
            transform: `translate3d(${indicator.left}px, 0, 0)`,
            width: `${indicator.width}px`,
          }}
          className="pointer-events-none absolute bottom-0 left-0 h-0.5 rounded-full bg-[#0e4b3e] dark:bg-emerald-400 transition-[transform,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
        />
      )}
    </div>
  );
};

export interface SwipeTabPagerProps {
  options: StatusTabOption[];
  value: string;
  onChange: (value: string) => void;
  renderPane: (tabValue: string, meta: { isActive: boolean; isNeighbor: boolean }) => React.ReactNode;
  className?: string;
  containerRef?: React.RefObject<HTMLDivElement | null>;
}

const SLIDE_GAP_PX = 16;

/**
 * True side-by-side ViewPager carousel: drags follow finger 1:1 with the incoming
 * adjacent page peeking and gliding into place alongside the outgoing page.
 */
export const SwipeTabPager: React.FC<SwipeTabPagerProps> = ({
  options,
  value,
  onChange,
  renderPane,
  className,
  containerRef,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const activeIndex = Math.max(
    0,
    options.findIndex((opt) => opt.value === value),
  );

  const prevIndexRef = useRef<number>(activeIndex);
  const swipeCommittedToIndexRef = useRef<number | null>(null);
  const isAnimatingRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  const touchStateRef = useRef<{
    x: number;
    y: number;
    prevX: number;
    prevTime: number;
    lastX: number;
    lastTime: number;
    blocked: boolean;
    axis: 'pending' | 'horizontal' | 'vertical';
  } | null>(null);

  const clearSettleTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearSettleTimer();
  }, []);

  const settleAtRest = (index: number) => {
    const track = trackRef.current;
    if (!track) return;
    track.dataset.interacting = 'false';
    track.style.transition = 'none';
    track.style.transform =
      index === 0
        ? 'translate3d(0, 0, 0)'
        : `translate3d(calc(${-index * 100}% - ${index * SLIDE_GAP_PX}px), 0, 0)`;
    track.style.willChange = '';
    isAnimatingRef.current = false;
    swipeCommittedToIndexRef.current = null;
  };

  const animateTrackToIndex = (targetIndex: number) => {
    const track = trackRef.current;
    const viewport = viewportRef.current;
    if (!track || !viewport) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      settleAtRest(targetIndex);
      return;
    }

    const width = viewport.clientWidth || 1;
    const stepPx = width + SLIDE_GAP_PX;
    clearSettleTimer();
    isAnimatingRef.current = true;
    track.dataset.interacting = 'true';
    track.style.willChange = 'transform';
    track.style.transition = 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1)';
    track.style.transform = `translate3d(${-targetIndex * stepPx}px, 0, 0)`;

    timerRef.current = window.setTimeout(() => {
      settleAtRest(targetIndex);
      timerRef.current = null;
    }, 310);
  };

  // Sync track position on mount and animate parallel tab changes triggered by clicking tabs
  useLayoutEffect(() => {
    const track = trackRef.current;
    const viewport = viewportRef.current;
    const prevIndex = prevIndexRef.current;
    prevIndexRef.current = activeIndex;

    if (!track) return;

    if (prevIndex === activeIndex) {
      if (!isAnimatingRef.current) {
        settleAtRest(activeIndex);
      }
      return;
    }

    // If a touch swipe already started the live glide to activeIndex, don't restart from prevIndex
    if (swipeCommittedToIndexRef.current === activeIndex) {
      return;
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!viewport || prefersReducedMotion) {
      settleAtRest(activeIndex);
      return;
    }

    const width = viewport.clientWidth || 1;
    const stepPx = width + SLIDE_GAP_PX;
    clearSettleTimer();
    isAnimatingRef.current = true;
    track.dataset.interacting = 'true';
    track.style.willChange = 'transform';
    track.style.transition = 'none';
    track.style.transform = `translate3d(${-prevIndex * stepPx}px, 0, 0)`;

    void track.offsetWidth;

    track.style.transition = 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1)';
    track.style.transform = `translate3d(${-activeIndex * stepPx}px, 0, 0)`;

    timerRef.current = window.setTimeout(() => {
      settleAtRest(activeIndex);
      timerRef.current = null;
    }, 310);
  }, [activeIndex]);

  const setViewportNode = (node: HTMLDivElement | null) => {
    viewportRef.current = node;
    if (containerRef) {
      (containerRef as React.MutableRefObject<HTMLDivElement | null>).current = node;
    }
  };

  const onTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (isAnimatingRef.current || e.touches.length !== 1) {
      touchStateRef.current = null;
      return;
    }

    const target = e.target as HTMLElement | null;
    let blocked = false;
    if (target) {
      if (target.closest('input, select, textarea, [data-no-swipe]')) {
        blocked = true;
      } else {
        const scrollable = target.closest('.overflow-x-auto') as HTMLElement | null;
        if (scrollable && scrollable.scrollWidth > scrollable.clientWidth + 8) {
          blocked = true;
        }
      }
    }

    const touch = e.touches[0]!;
    const now = Date.now();
    touchStateRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      prevX: touch.clientX,
      prevTime: now,
      lastX: touch.clientX,
      lastTime: now,
      blocked,
      axis: 'pending',
    };
  };

  const onTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const state = touchStateRef.current;
    const track = trackRef.current;
    const viewport = viewportRef.current;
    if (!state || state.blocked || !track || !viewport || e.touches.length !== 1) return;

    const touch = e.touches[0]!;
    const deltaX = touch.clientX - state.x;
    const deltaY = touch.clientY - state.y;
    const now = Date.now();

    if (state.axis === 'pending') {
      if (Math.abs(deltaX) < 8 && Math.abs(deltaY) < 8) return;
      state.axis = Math.abs(deltaX) > Math.abs(deltaY) * 1.05 ? 'horizontal' : 'vertical';
      if (state.axis === 'horizontal') {
        clearSettleTimer();
        track.dataset.interacting = 'true';
        track.style.willChange = 'transform';
      }
    }

    if (now - state.lastTime >= 35) {
      state.prevX = state.lastX;
      state.prevTime = state.lastTime;
      state.lastX = touch.clientX;
      state.lastTime = now;
    }

    if (state.axis === 'horizontal') {
      const width = viewport.clientWidth || 1;
      const stepPx = width + SLIDE_GAP_PX;
      const basePx = -activeIndex * stepPx;
      const atLeftEdge = activeIndex === 0 && deltaX > 0;
      const atRightEdge = activeIndex === options.length - 1 && deltaX < 0;

      const dragPx =
        atLeftEdge || atRightEdge
          ? Math.max(-44, Math.min(44, deltaX * 0.25))
          : Math.max(-stepPx, Math.min(stepPx, deltaX));

      track.style.transition = 'none';
      track.style.transform = `translate3d(${basePx + dragPx}px, 0, 0)`;
    }
  };

  const finishSwipe = (clientX: number) => {
    const state = touchStateRef.current;
    touchStateRef.current = null;
    if (!state || state.blocked || state.axis !== 'horizontal') {
      if (state && !state.blocked && trackRef.current?.dataset.interacting === 'true') {
        animateTrackToIndex(activeIndex);
      }
      return;
    }

    const width = viewportRef.current?.clientWidth || 1;
    const deltaX = clientX - state.x;
    const vx = (clientX - state.prevX) / Math.max(1, Date.now() - state.prevTime);

    const passedDistance = Math.abs(deltaX) >= Math.max(52, width * 0.22);
    const passedVelocity =
      Math.abs(vx) >= 0.3 && Math.abs(deltaX) >= 22 && Math.sign(vx) === Math.sign(deltaX);

    let targetIndex = activeIndex;
    if (passedDistance || passedVelocity) {
      if (deltaX < 0 && activeIndex < options.length - 1) {
        targetIndex = activeIndex + 1;
      } else if (deltaX > 0 && activeIndex > 0) {
        targetIndex = activeIndex - 1;
      }
    }

    if (targetIndex !== activeIndex) {
      swipeCommittedToIndexRef.current = targetIndex;
      animateTrackToIndex(targetIndex);
      onChange(options[targetIndex]!.value);
    } else {
      animateTrackToIndex(activeIndex);
    }
  };

  const onTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.changedTouches.length !== 1) {
      touchStateRef.current = null;
      animateTrackToIndex(activeIndex);
      return;
    }
    finishSwipe(e.changedTouches[0]!.clientX);
  };

  const onTouchCancel = () => {
    touchStateRef.current = null;
    animateTrackToIndex(activeIndex);
  };

  return (
    <div
      ref={setViewportNode}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchCancel}
      className={cn('relative w-full overflow-x-clip touch-pan-y overscroll-x-contain', className)}
    >
      <div
        ref={trackRef}
        data-interacting="false"
        className="swipe-pager-track flex w-full items-start gap-4"
      >
        {options.map((opt, idx) => {
          const isActive = idx === activeIndex;
          const isNeighbor = Math.abs(idx - activeIndex) === 1;
          const shouldRender = isActive || isNeighbor;

          return (
            <div
              key={opt.value}
              data-active={isActive ? 'true' : 'false'}
              aria-hidden={!isActive}
              className="swipe-pager-slide w-full shrink-0 min-w-0"
            >
              {shouldRender ? renderPane(opt.value, { isActive, isNeighbor }) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
};

