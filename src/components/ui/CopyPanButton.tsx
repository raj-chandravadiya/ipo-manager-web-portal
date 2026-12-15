import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { copyToClipboard } from '../../utils/formatters';

interface CopyPanButtonProps {
  rawPan?: string | null;
  displayPan: string;
  prefix?: string;
  showCopiedLabel?: boolean;
  className?: string;
  iconClassName?: string;
}

/** Inline click-to-copy button for PAN strings with brief visual confirmation. */
export default function CopyPanButton({
  rawPan,
  displayPan,
  prefix,
  showCopiedLabel = false,
  className = '',
  iconClassName = 'w-3 h-3',
}: CopyPanButtonProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const cleanPan = (rawPan || '').trim();
  if (!cleanPan) {
    return (
      <span className={`font-mono ${className}`}>
        {prefix ? `${prefix}${displayPan}` : displayPan}
      </span>
    );
  }

  const handleCopy = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const ok = await copyToClipboard(cleanPan);
    if (ok) {
      setCopied(true);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={copied ? 'Copied!' : `Copy PAN ${cleanPan}`}
      aria-label={copied ? 'PAN copied' : 'Copy PAN'}
      className={`inline-flex items-center gap-1 py-0.5 px-1 rounded font-mono font-semibold transition-colors cursor-pointer touch-manipulation select-none ${
        copied ? 'text-emerald-700' : 'text-slate-700 hover:text-[#0e4b3e]'
      } ${className}`}
    >
      <span>{prefix ? `${prefix}${displayPan}` : displayPan}</span>
      {copied ? (
        <>
          <Check className={`${iconClassName} shrink-0 text-emerald-600`} />
          {showCopiedLabel && (
            <span className="text-[10px] font-sans font-semibold text-emerald-700">Copied</span>
          )}
        </>
      ) : (
        <Copy className={`${iconClassName} shrink-0 text-slate-400`} />
      )}
    </button>
  );
}
