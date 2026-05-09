import { Injectable, signal } from '@angular/core';

export type AppTheme = 'light' | 'dark';

const STORAGE_KEY = 'app-theme';

@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  readonly theme = signal<AppTheme>('light');

  constructor() {
    if (typeof localStorage === 'undefined') {
      return;
    }
    const stored = localStorage.getItem(STORAGE_KEY) as AppTheme | null;
    const initial: AppTheme = stored === 'dark' || stored === 'light' ? stored : 'light';
    this.theme.set(initial);
    this.applyTheme(initial);
  }

  toggle(): void {
    const next: AppTheme = this.theme() === 'dark' ? 'light' : 'dark';
    this.theme.set(next);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, next);
    }
    this.applyTheme(next);
  }

  private applyTheme(t: AppTheme): void {
    if (typeof document === 'undefined') {
      return;
    }
    document.documentElement.setAttribute('data-bs-theme', t);
    document.body.style.colorScheme = t === 'dark' ? 'dark' : 'light';
  }
}
