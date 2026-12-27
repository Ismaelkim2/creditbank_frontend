
import {
  Component,
  ChangeDetectionStrategy,
  OnDestroy
} from '@angular/core';

import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  Validators
} from '@angular/forms';

import { AuthService } from '../services/auth-service.service';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-forgot-password',
  templateUrl: './forgot-password.component.html',
  styleUrls: ['./forgot-password.component.css'],
  changeDetection: ChangeDetectionStrategy.Default,
  standalone: false
})
export class ForgotPasswordComponent implements OnDestroy {

  forgotPasswordForm: FormGroup;

  submitted = false;
  loading = false;

  showPassword = false;
  showConfirmPassword = false;

  successMessage = '';
  errorMessage = '';

  accountVerified = false;

  private clockInterval: ReturnType<typeof setInterval> | undefined;
  private redirectTimeout: ReturnType<typeof setTimeout> | undefined;

  private subscriptions = new Subscription();

  // =====================================================
  // LIVE CLOCK AND BACKGROUND SLIDES
  // =====================================================

  currentTime = '';

  currentSlide = 0;

  slides: string[] = [
    'assets/login/slide1.jpg',
    'assets/login/slide2.jpg',
    'assets/login/slide3.jpg',
    'assets/login/slide4.jpg',
    'assets/login/slide5.jpg',
    'assets/login/slide6.jpg'
  ];

  constructor(
    private readonly fb: FormBuilder,
    private readonly authService: AuthService,
    private readonly router: Router
  ) {

    this.forgotPasswordForm = this.fb.group({

      email: [
        '',
        [
          Validators.required,
          Validators.email
        ]
      ],

      nationalId: [
        '',
        [
          Validators.required,
          Validators.pattern(/^\d{8,9}$/)
        ]
      ],

      newPassword: [
        '',
        [
          Validators.required,
          Validators.minLength(8)
        ]
      ],

      confirmPassword: [
        '',
        Validators.required
      ]

    });

    this.updateClock();

    this.clockInterval = setInterval(() => {
      this.updateClock();
    }, 1000);
  }

  // =====================================================
  // FORM CONTROLS
  // =====================================================

  get f(): { [key: string]: AbstractControl } {
    return this.forgotPasswordForm.controls;
  }

  // =====================================================
  // VERIFY USER IDENTITY USING NATIONAL ID
  // =====================================================

  verifyIdentity(): void {

    this.submitted = true;

    this.errorMessage = '';
    this.successMessage = '';

    if (this.loading) {
      return;
    }

    if (
      this.f['email'].invalid ||
      this.f['nationalId'].invalid
    ) {
      this.focusFirstInvalid();
      return;
    }

    const email = String(this.f['email'].value)
      .trim()
      .toLowerCase();

    const nationalId = String(this.f['nationalId'].value)
      .trim();

    this.loading = true;

    const verificationSubscription =
      this.authService.verifyNationalId(
        email,
        nationalId
      ).subscribe({

        next: (res: any) => {

          this.loading = false;

          this.accountVerified = true;

          this.successMessage =
            res?.message ||
            'Your identity has been verified successfully. You can now reset your password.';

          this.errorMessage = '';

        },

        error: (err: any) => {

          this.loading = false;

          this.accountVerified = false;

          this.errorMessage =
            err?.error?.message ||
            'The email address and National ID do not match our records. Please check your details and try again.';

        }

      });

    this.subscriptions.add(verificationSubscription);
  }

  // =====================================================
  // RESET PASSWORD
  // =====================================================

  onSubmit(): void {

    this.submitted = true;

    this.errorMessage = '';
    this.successMessage = '';

    if (!this.accountVerified) {

      this.errorMessage =
        'Please verify your identity before resetting your password.';

      return;
    }

    if (this.loading) {
      return;
    }

    if (
      this.f['newPassword'].invalid ||
      this.f['confirmPassword'].invalid
    ) {

      this.focusFirstInvalid();
      return;
    }

    const newPassword = String(
      this.f['newPassword'].value
    );

    const confirmPassword = String(
      this.f['confirmPassword'].value
    );

    if (newPassword !== confirmPassword) {

      this.errorMessage = 'Passwords do not match.';

      return;
    }

    const resetPayload = {
      email: String(this.f['email'].value)
        .trim()
        .toLowerCase(),

      nationalId: String(this.f['nationalId'].value)
        .trim(),

      newPassword
    };

    this.loading = true;

    const resetSubscription =
      this.authService.resetPassword(
        resetPayload
      ).subscribe({

        next: (res: any) => {

          this.loading = false;

          this.successMessage =
            res?.message ||
            'Your password has been reset successfully. You can now sign in using your new password.';

          this.errorMessage = '';

          this.accountVerified = false;

          this.forgotPasswordForm.reset();

          this.submitted = false;

          this.redirectTimeout = setTimeout(() => {

            this.router.navigate(['/login']);

          }, 2500);

        },

        error: (err: any) => {

          this.loading = false;

          this.errorMessage =
            err?.error?.message ||
            'Unable to reset your password. Please try again.';

        }

      });

    this.subscriptions.add(resetSubscription);
  }

  // =====================================================
  // RETURN TO IDENTITY VERIFICATION
  // =====================================================

  editIdentity(): void {

    this.accountVerified = false;

    this.errorMessage = '';
    this.successMessage = '';

    this.f['newPassword'].reset();
    this.f['confirmPassword'].reset();

    this.submitted = false;
  }

  // =====================================================
  // PASSWORD VISIBILITY
  // =====================================================

  togglePassword(): void {
    this.showPassword = !this.showPassword;
  }

  toggleConfirmPassword(): void {
    this.showConfirmPassword = !this.showConfirmPassword;
  }

  // =====================================================
  // FORM VALIDATION
  // =====================================================

  private focusFirstInvalid(): void {

    const firstInvalid = document.querySelector(
      'form .ng-invalid'
    ) as HTMLElement | null;

    firstInvalid?.focus();
  }

  // =====================================================
  // LIVE CLOCK
  // =====================================================

  private updateClock(): void {

    const now = new Date();

    this.currentTime = now.toLocaleString('en-GB', {

      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'

    });
  }

  // =====================================================
  // CLEANUP
  // =====================================================

  ngOnDestroy(): void {

    this.subscriptions.unsubscribe();

    if (this.clockInterval) {
      clearInterval(this.clockInterval);
    }

    if (this.redirectTimeout) {
      clearTimeout(this.redirectTimeout);
    }
  }

}
