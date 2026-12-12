import { useEffect, useLayoutEffect, useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';

type Theme = 'system' | 'light' | 'dark';
const key = 'courtside-theme';
function savedTheme(): Theme {
  try {
    const value = localStorage.getItem(key);
    if (value === 'light' || value === 'dark') return value;
  } catch { /* The control also works with storage disabled. */ }
  return 'system';
}
export function ThemeSelect() {
  const [theme, setTheme] = useState<Theme>(savedTheme);
  useLayoutEffect(() => {
    const preference = window.matchMedia?.('(prefers-color-scheme: dark)');
    function apply() {
      const dark = theme === 'system' ? preference?.matches === true : theme === 'dark';
      document.documentElement.classList.toggle('dark', dark);
      document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
    }
    apply();
    preference?.addEventListener('change', apply);
    return () => preference?.removeEventListener('change', apply);
  }, [theme]);
  useEffect(() => {
    const sync = () => setTheme(savedTheme());
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  const Icon = { system: Monitor, light: Sun, dark: Moon }[theme];
  return <div className="theme-control"><Icon aria-hidden="true"/>
    <NativeSelect aria-label="Color theme" value={theme} onChange={e => {
      const next = e.target.value as Theme;
      setTheme(next);
      try { localStorage.setItem(key, next); } catch { /* Use the in-memory preference. */ }
    }}>
      <NativeSelectOption value="system">System</NativeSelectOption>
      <NativeSelectOption value="light">Light</NativeSelectOption>
      <NativeSelectOption value="dark">Dark</NativeSelectOption>
    </NativeSelect></div>;
}
