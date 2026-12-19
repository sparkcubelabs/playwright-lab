import { useEffect, useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';

const key = 'sparkcube.playwright-lab.theme';
const options = [
  { id: 'system', label: 'System', Icon: Monitor },
  { id: 'light', label: 'Light', Icon: Sun },
  { id: 'dark', label: 'Dark', Icon: Moon },
] as const;
type Mode = (typeof options)[number]['id'];

function readMode(): Mode {
  try {
    const value = window.localStorage.getItem(key);
    return options.find(({ id }) => id === value)?.id ?? 'system';
  } catch {
    return 'system';
  }
}

export function ThemePicker() {
  const [mode, setMode] = useState(readMode);

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === key || event.key === null) setMode(readMode());
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  function choose(next: Mode) {
    setMode(next);
    try {
      if (next === 'system') window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, next);
    } catch {
      // A blocked or full storage area still permits an in-page choice.
    }
  }

  return (
    <fieldset className="theme-picker">
      <legend>Color theme</legend>
      {options.map(({ id, label, Icon }) => (
        <label key={id}>
          <input
            type="radio"
            name="theme"
            value={id}
            checked={mode === id}
            onChange={() => choose(id)}
          />
          <span>
            <Icon size={16} aria-hidden="true" />
            {label}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
