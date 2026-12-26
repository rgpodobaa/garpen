import { Moon, Sun } from 'lucide-react';
import { useGarpenStore } from '../store/useGarpenStore';

export function ThemeToggle() {
  const theme = useGarpenStore((s) => s.theme);
  const setTheme = useGarpenStore((s) => s.setTheme);

  const isCurrentlyDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const handleToggle = () => {
    setTheme(isCurrentlyDark ? 'light' : 'dark');
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={isCurrentlyDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
      title={isCurrentlyDark ? 'Modo claro' : 'Modo oscuro'}
      className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-600 transition hover:bg-slate-100 active:scale-95 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
    >
      {isCurrentlyDark ? <Sun className="h-4.5 w-4.5" /> : <Moon className="h-4.5 w-4.5" />}
    </button>
  );
}
