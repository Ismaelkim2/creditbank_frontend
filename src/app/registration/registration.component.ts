
import {
  Component,
  ChangeDetectionStrategy,
  OnDestroy
} from '@angular/core';

import {
  FormBuilder,
  FormGroup,
  Validators,
  AbstractControl
} from '@angular/forms';

import { Router } from '@angular/router';
import { AuthService } from '../services/auth-service.service';

@Component({
  selector: 'app-register',
  templateUrl: './registration.component.html',
  styleUrls: ['./registration.component.css'],
  changeDetection: ChangeDetectionStrategy.Default,
  standalone: false
})
export class RegistrationComponent implements OnDestroy {

  registerForm: FormGroup;

  submitted = false;
  loading = false;

  showPassword = false;
  showConfirmPassword = false;

  registrationError = '';
  registrationSuccess = '';

  passwordStrength = '';

  passwordHasLength = false;
  passwordHasUpper = false;
  passwordHasLower = false;
  passwordHasNumber = false;
  passwordHasSpecial = false;

  readonly adminContact = '0722612266';
  readonly adminPhoneLink = 'tel:0722612266';

  readonly redirectDelay = 60000;

  private redirectTimer?: ReturnType<typeof setTimeout>;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router
  ) {

    this.registerForm = this.fb.group({

      name: [
        '',
        [
          Validators.required,
          Validators.minLength(2),
          Validators.maxLength(150)
        ]
      ],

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
          Validators.pattern(/^\d{7,8}$/)
        ]
      ],

      phoneNumber: [
        '',
        [
          Validators.required,
          Validators.pattern(/^\+?[0-9]{10,13}$/)
        ]
      ],

      password: [
        '',
        [
          Validators.required,
          Validators.minLength(8),
          Validators.pattern(/^(?=.*[A-Za-z])(?=.*\d).+$/)
        ]
      ],

      confirmPassword: [
        '',
        Validators.required
      ]

    });

    this.registerForm
      .get('password')
      ?.valueChanges
      .subscribe(value => {
        this.checkPasswordStrength(value || '');
      });
  }

  get f(): { [key: string]: AbstractControl } {
    return this.registerForm.controls;
  }

  onSubmit(): void {

    // Do not submit again after successful registration.
    if (this.registrationSuccess || this.loading) {
      return;
    }

    this.submitted = true;
    this.registrationError = '';

    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      this.focusFirstInvalid();
      return;
    }

    if (this.passwordsDoNotMatch()) {
      this.registrationError = 'Passwords do not match.';
      return;
    }

    this.loading = true;

    // Public registration must always create an APPLICANT.
    // Applicants must never select their own role.
    const payload = {

      name: this.f['name'].value.trim(),

      email: this.f['email'].value.trim().toLowerCase(),

      nationalId: this.f['nationalId'].value.trim(),

      phoneNumber: this.f['phoneNumber'].value.trim(),

      password: this.f['password'].value

    };

    this.authService.register(payload).subscribe({

      next: () => {

        this.loading = false;

        // Activate the success notification.
        // The registration form will disappear through @if.
        this.registrationSuccess = 'submitted';

        // Reset the registration form.
        this.registerForm.reset();

        this.submitted = false;

        // Reset password strength indicators.
        this.passwordStrength = '';

        this.passwordHasLength = false;
        this.passwordHasUpper = false;
        this.passwordHasLower = false;
        this.passwordHasNumber = false;
        this.passwordHasSpecial = false;

        this.showPassword = false;
        this.showConfirmPassword = false;

        // Automatically redirect after exactly 60 seconds.
        this.redirectTimer = setTimeout(() => {
          this.goToLogin();
        }, this.redirectDelay);

      },

      error: (error) => {

        this.loading = false;

        this.registrationError =
          error?.error?.message ||
          error?.error?.error ||
          (typeof error?.error === 'string' ? error.error : '') ||
          'Registration could not be completed. Please check your details and try again.';

      }

    });

  }

  passwordsDoNotMatch(): boolean {

    const password = this.f['password'].value;
    const confirm = this.f['confirmPassword'].value;

    return !!confirm && password !== confirm;
  }

  checkPasswordStrength(password: string): void {

    this.passwordHasLength = password.length >= 8;
    this.passwordHasUpper = /[A-Z]/.test(password);
    this.passwordHasLower = /[a-z]/.test(password);
    this.passwordHasNumber = /[0-9]/.test(password);
    this.passwordHasSpecial = /[\W_]/.test(password);

    const score =
      Number(this.passwordHasLength) +
      Number(this.passwordHasUpper) +
      Number(this.passwordHasLower) +
      Number(this.passwordHasNumber) +
      Number(this.passwordHasSpecial);

    if (!password) {
      this.passwordStrength = '';
    } else if (score <= 2) {
      this.passwordStrength = 'Weak';
    } else if (score <= 4) {
      this.passwordStrength = 'Medium';
    } else {
      this.passwordStrength = 'Strong';
    }

  }

  private focusFirstInvalid(): void {

    const firstInvalid = document.querySelector(
      'form input.ng-invalid'
    ) as HTMLElement | null;

    firstInvalid?.focus();

  }

  togglePassword(): void {
    this.showPassword = !this.showPassword;
  }

  toggleConfirmPassword(): void {
    this.showConfirmPassword = !this.showConfirmPassword;
  }

  goToLogin(): void {

    // Prevent multiple redirects and cancel the automatic timer.
    if (this.redirectTimer) {
      clearTimeout(this.redirectTimer);
      this.redirectTimer = undefined;
    }

    this.router.navigate(['/login'], {
      queryParams: {
        registration: 'submitted'
      }
    });

  }

  ngOnDestroy(): void {

    if (this.redirectTimer) {
      clearTimeout(this.redirectTimer);
      this.redirectTimer = undefined;
    }

  }

}
