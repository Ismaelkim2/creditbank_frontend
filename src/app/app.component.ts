
import {
  Component,
  OnInit,
  AfterViewInit,
  Inject,
  PLATFORM_ID,
  ChangeDetectionStrategy
} from '@angular/core';

import { Router } from '@angular/router';
import { isPlatformBrowser } from '@angular/common';

import { AuthService } from './services/auth-service.service';
import { IdleTimerService } from './services/idle-timer.service';
import { ThemeService } from './services/theme-service.service';
import { SeoService } from './services/seo.service';

@Component({
    selector: 'app-root',
    templateUrl: './app.component.html',
    styleUrls: ['./app.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class AppComponent implements OnInit, AfterViewInit {

  isBrowser: boolean;

  isMobileSidebarActive = false;

  // Idle session modal state
  showIdleModal = false;
  idleCountdown = 30;

  constructor(
    private authService: AuthService,
    private router: Router,
    private idleService: IdleTimerService,
    private readonly seoService: SeoService,
    private themeService: ThemeService,
    @Inject(PLATFORM_ID) platformId: Object
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  /**
   * Application initialization.
   *
   * IMPORTANT:
   * Do not redirect unauthenticated users globally from here.
   *
   * Public routes such as:
   * - /login
   * - /register
   * - /forgot-password
   * - /staff-invitation?token=...
   *
   * must remain accessible without authentication.
   *
   * Protected routes are already handled by AuthGuard.
   */
  ngOnInit(): void {

    if (!this.isBrowser) {
      return;
    }

    // Initialize idle monitoring only for authenticated users.
    if (this.authService.isLoggedIn()) {

      this.idleService.init(
        this.showModal.bind(this),
        this.hideModal.bind(this),
        this.updateCountdown.bind(this),
        this.logoutUser.bind(this)
      );

    }

  }

  /**
   * Start idle monitoring after the application view initializes.
   */
  ngAfterViewInit(): void {

    if (!this.isBrowser) {
      return;
    }

    if (this.authService.isLoggedIn()) {
      this.idleService.start();
    }

  }

  /**
   * Toggle the mobile sidebar.
   */
  toggleSidebarMobile(): void {
    this.isMobileSidebarActive = !this.isMobileSidebarActive;
  }

  /**
   * Expose authentication state to the application template.
   */
  get isLoggedIn(): boolean {
    return this.authService.isLoggedIn();
  }

  /**
   * Display the idle warning modal.
   */
  showModal(): void {
    this.showIdleModal = true;
  }

  /**
   * Hide the idle warning modal.
   */
  hideModal(): void {
    this.showIdleModal = false;
  }

  /**
   * Update the idle countdown.
   */
  updateCountdown(seconds: number): void {
    this.idleCountdown = seconds;
  }

  /**
   * Continue the current authenticated session.
   */
  continueSession(): void {
    this.hideModal();
    this.idleService.stayLoggedIn();
  }

  /**
   * Log out after idle timeout or user confirmation.
   */
  logoutUser(): void {
    this.hideModal();
    this.idleService.logout();
  }

}
