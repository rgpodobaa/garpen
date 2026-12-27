import { ArrowLeft } from 'lucide-react';
import { BRAND } from '../config/brand';
import { ThemeToggle } from './ThemeToggle';

interface HeaderProps {
  onBack?: () => void;
  backLabel?: string;
  rightSlot?: React.ReactNode;
}

export function Header({ onBack, backLabel = 'Volver', rightSlot }: HeaderProps) {
  return (
    <header className="safe-top sticky top-0 z-30 border-b border-slate-200/70 bg-slate-50/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#0B1117]/85">
      <div className="mx-auto flex min-h-14 max-w-lg items-center justify-between gap-2 px-4 py-1">
        <div className="flex min-w-0 items-center gap-2.5">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              aria-label={backLabel}
              className="-ml-1 flex h-11 items-center gap-1 rounded-xl px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-200/70 active:scale-95 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="h-4.5 w-4.5" />
              <span>{backLabel}</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <img
                src="/icon.svg"
                alt={BRAND.name}
                className="h-8 w-8 rounded-lg shadow-sm"
              />
              <span className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                {BRAND.name}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {rightSlot}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
