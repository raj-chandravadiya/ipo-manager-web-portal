import React, { useEffect, useRef, useState } from 'react';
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
 * Top-bar underline section switcher styled like a mobile ViewPager tab strip.
 */
export const StatusTabBar: React.FC<StatusTabBarProps> = ({
  options,
  value,
  onChange,
  className,
}) => {
  const tabListRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const activeTab = tabListRef.current?.querySelector(
      '[aria-selected="true"]',
    ) as HTMLElement | null;
    activeTab?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }, [value]);

  return (
    <div
      ref={tabListRef}
      role="tablist"
      className={cn(
        'flex items-stretch border-b border-slate-200 dark:border-slate-800 w-full overflow-x-auto no-scrollbar',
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
              'relative min-w-0 px-1.5 sm:px-4 md:flex-none md:px-5 py-2.5 text-[11px] sm:text-sm leading-tight text-center flex items-center justify-center transition-colors whitespace-normal sm:whitespace-nowrap cursor-pointer select-none bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0e4b3e]/40 dark:focus-visible:ring-emerald-400/40',
              opt.mobileFlexClass || 'flex-1',
              isSelected
                ? 'text-[#0e4b3e] dark:text-emerald-400 font-bold'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-medium',
            )}
          >
            <span>{opt.label}</span>
            {isSelected && (
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-1 right-1 sm:left-2 sm:right-2 h-0.5 rounded-full bg-[#0e4b3e] dark:bg-emerald-400"
              />
            )}
          </button>
        );
      })}
    </div>
  );
};

interface UseHorizontalSwipeOptions {
  options: StatusTabOption[];
  value: string;
  onChange: (value: string) => void;
}

/**
 * Returns touch event handlers and transient drag styling for left/right horizontal
 * swiping between status tabs across the full content block below the tab bar.
 */
export function useHorizontalSwipe({
  options,
  value,
  onChange,
}: UseHorizontalSwipeOptions) {
  const [dragOffset, setDragOffset] = useState(0);
  const touchStateRef = useRef<{
    x: number;
    y: number;
    time: number;
    blocked: boolean;
    axis: 'pending' | 'horizontal' | 'vertical';
  } | null>(null);

  const onTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (e.touches.length !== 1) {
      touchStateRef.current = null;
      setDragOffset(0);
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
    touchStateRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      time: Date.now(),
      blocked,
      axis: 'pending',
    };
  };

  const onTouchMove = (e: React.TouchEvent<HTMLElement>) => {
    const state = touchStateRef.current;
    if (!state || state.blocked || e.touches.length !== 1) return;

    const touch = e.touches[0]!;
    const deltaX = touch.clientX - state.x;
    const deltaY = touch.clientY - state.y;

    if (state.axis === 'pending') {
      if (Math.abs(deltaX) < 10 && Math.abs(deltaY) < 10) return;
      state.axis = Math.abs(deltaX) > Math.abs(deltaY) * 1.1 ? 'horizontal' : 'vertical';
    }

    if (state.axis === 'horizontal') {
      const currentIndex = options.findIndex((opt) => opt.value === value);
      const atLeftEdge = currentIndex <= 0 && deltaX > 0;
      const atRightEdge =
        (currentIndex === -1 || currentIndex >= options.length - 1) && deltaX < 0;
      const factor = atLeftEdge || atRightEdge ? 0.12 : 0.32;
      const clamped = Math.max(-28, Math.min(28, deltaX * factor));
      setDragOffset(clamped);
    }
  };

  const finishSwipe = (clientX: number, clientY: number) => {
    const state = touchStateRef.current;
    touchStateRef.current = null;
    setDragOffset(0);
    if (!state || state.blocked || state.axis === 'vertical') return;

    const deltaX = clientX - state.x;
    const deltaY = clientY - state.y;
    const elapsed = Date.now() - state.time;

    if (
      elapsed > 1200 ||
      Math.abs(deltaX) < 35 ||
      Math.abs(deltaX) <= Math.abs(deltaY) * 1.1
    ) {
      return;
    }

    const currentIndex = options.findIndex((opt) => opt.value === value);
    if (currentIndex === -1) return;

    if (deltaX < 0 && currentIndex < options.length - 1) {
      onChange(options[currentIndex + 1]!.value);
    } else if (deltaX > 0 && currentIndex > 0) {
      onChange(options[currentIndex - 1]!.value);
    }
  };

  const onTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    if (e.changedTouches.length !== 1) {
      touchStateRef.current = null;
      setDragOffset(0);
      return;
    }
    const touch = e.changedTouches[0]!;
    finishSwipe(touch.clientX, touch.clientY);
  };

  const onTouchCancel = () => {
    touchStateRef.current = null;
    setDragOffset(0);
  };

  const style: React.CSSProperties | undefined =
    dragOffset !== 0
      ? { transform: `translateX(${dragOffset}px)`, transition: 'none' }
      : undefined;

  return { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel, style };
}
