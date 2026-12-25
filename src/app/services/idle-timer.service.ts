
import {
  Injectable,
  NgZone,
  Inject,
  PLATFORM_ID
} from '@angular/core';

import { Router } from '@angular/router';
import { isPlatformBrowser } from '@angular/common';

@Injectable({
  providedIn: 'root'
})
export class IdleTimerService {

  private readonly idleTimeout = 5 * 60 * 1000;
  private readonly warningDuration = 30 * 1000;

  private idleTimer: ReturnType<typeof setTimeout> | undefined;
  private countdownTimer: ReturnType<typeof setInterval> | undefined;

  private remaining = 0;

  private userIsLoggedIn = false;

  private readonly isBrowser: boolean;

  private readonly events = [
    'mousemove',
    'mousedown',
    'keydown',
    'scroll',
    'touchstart'
  ];

  private readonly boundResetHandler = this.resetTimer.bind(this);

  private showModalCallback: () => void = () => {};
  private hideModalCallback: () => void = () => {};

  private updateCountdownCallback:
    (seconds: number) => void = () => {};

  private logoutCallback: () => void = () => {};

  constructor(
    private readonly router: Router,
    private readonly ngZone: NgZone,
    @Inject(PLATFORM_ID) platformId: Object
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  init(
    showModal: () => void,
    hideModal: () => void,
    updateCountdown: (seconds: number) => void,
    logout: () => void
  ): void {

    if (!this.isBrowser) return;

    this.showModalCallback = showModal;
    this.hideModalCallback = hideModal;
    this.updateCountdownCallback = updateCountdown;
    this.logoutCallback = logout;
  }

  start(): void {

    if (!this.isBrowser || this.userIsLoggedIn) return;

    this.userIsLoggedIn = true;

    this.ngZone.runOutsideAngular(() => {

      this.events.forEach(event => {
        window.addEventListener(
          event,
          this.boundResetHandler,
          true
        );
      });

    });

    this.resetTimer();
  }

  stop(): void {

    if (!this.isBrowser) return;

    this.userIsLoggedIn = false;

    this.clearTimers();

    this.hideModalCallback();

    this.events.forEach(event => {
      window.removeEventListener(
        event,
        this.boundResetHandler,
        true
      );
    });
  }

  private resetTimer(): void {

    if (!this.isBrowser || !this.userIsLoggedIn) return;

    this.clearTimers();

    this.hideModalCallback();

    this.ngZone.runOutsideAngular(() => {

      this.idleTimer = setTimeout(() => {

        this.ngZone.run(() => this.startWarning());

      }, this.idleTimeout - this.warningDuration);

    });
  }

  private startWarning(): void {

    if (!this.isBrowser || !this.userIsLoggedIn) return;

    this.remaining = this.warningDuration / 1000;

    this.showModalCallback();

    this.updateCountdownCallback(this.remaining);

    this.countdownTimer = setInterval(() => {

      this.remaining--;

      this.updateCountdownCallback(this.remaining);

      if (this.remaining <= 0) {

        if (this.countdownTimer) {
          clearInterval(this.countdownTimer);
          this.countdownTimer = undefined;
        }

        this.logoutCallback();

      }

    }, 1000);
  }

  stayLoggedIn(): void {

    if (!this.isBrowser || !this.userIsLoggedIn) return;

    this.hideModalCallback();

    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = undefined;
    }

    this.resetTimer();
  }

  logout(): void {

    if (!this.isBrowser) return;

    this.userIsLoggedIn = false;

    this.clearTimers();

    this.hideModalCallback();

    // Preserve unrelated browser session data.
    sessionStorage.removeItem('token');

    this.router.navigate(['/login']);
  }

  private clearTimers(): void {

    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = undefined;
    }

    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = undefined;
    }
  }
}
