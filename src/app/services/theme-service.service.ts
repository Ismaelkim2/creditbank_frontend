
import {
  Injectable,
  Inject,
  PLATFORM_ID,
  DOCUMENT
} from '@angular/core';

import { isPlatformBrowser } from '@angular/common';
import { BehaviorSubject } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class ThemeService {

  private readonly darkModeSubject =
    new BehaviorSubject<boolean>(false);

  readonly darkMode$ =
    this.darkModeSubject.asObservable();

  private readonly isBrowser: boolean;

  constructor(
    @Inject(PLATFORM_ID) platformId: Object,
    @Inject(DOCUMENT) private readonly document: Document
  ) {

    this.isBrowser = isPlatformBrowser(platformId);

    if (!this.isBrowser) {
      return;
    }

    const saved = localStorage.getItem('darkMode');

    const isDark = saved === 'true';

    this.darkModeSubject.next(isDark);

    this.applyTheme(isDark);
  }

  toggleTheme(): void {

    if (!this.isBrowser) return;

    const value = !this.darkModeSubject.value;

    this.darkModeSubject.next(value);

    this.applyTheme(value);
  }

  isDarkMode(): boolean {
    return this.darkModeSubject.value;
  }

  private applyTheme(isDark: boolean): void {

    if (!this.isBrowser) return;

    if (isDark) {
      this.document.body.classList.add('dark-mode');
    } else {
      this.document.body.classList.remove('dark-mode');
    }

    localStorage.setItem(
      'darkMode',
      String(isDark)
    );
  }
}
