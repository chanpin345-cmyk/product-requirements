'use client';

import { useEffect } from 'react';

export function ThemeToggle() {
  useEffect(() => {
    document.documentElement.classList.remove('dark');
    localStorage.setItem('rwa-platform-theme', 'light');
  }, []);

  return null;
}
