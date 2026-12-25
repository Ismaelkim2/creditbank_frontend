import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';

import {
  TenantOnboardingService,
  TenantInvitationValidationResponse
} from '../services/tenant-onboarding.service';

import {
  IdentificationType,
  TenantResidentRequest,
  TenantResidentResponse
} from '../services/tenant-resident-request.service';

@Component({
    selector: 'app-tenant-onboarding',
    templateUrl: './tenant-onboarding.component.html',
    styleUrls: ['./tenant-onboarding.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class TenantOnboardingComponent implements OnInit {

  // Invitation
  invitationToken = '';
  invitation: TenantInvitationValidationResponse | null = null;

  // Page states
  validatingInvitation = true;
  submittingRegistration = false;
  invitationValid = false;
  registrationCompleted = false;

  // Messages
  errorMessage = '';
  successMessage = '';

  // Form
  identificationTypes: IdentificationType[] = [
    'NATIONAL_ID',
    'PASSPORT'
  ];

  form: TenantResidentRequest = this.createEmptyForm();

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly onboardingService: TenantOnboardingService
  ) {}

  ngOnInit(): void {

    this.route.queryParamMap.subscribe(params => {

      this.invitationToken = params.get('token')?.trim() || '';

      if (!this.invitationToken) {
        this.validatingInvitation = false;
        this.invitationValid = false;
        this.errorMessage =
          'This invitation link is incomplete. Please request a new invitation.';
        return;
      }

      this.validateInvitation();
    });
  }

  // ==========================================================
// TENANT PROFILE IMAGE
// ==========================================================

selectedImage: File | null = null;
imagePreview: string | null = null;

onProfileImageSelected(event: Event): void {

  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];

  if (!file) {
    return;
  }

  const allowedTypes = [
    'image/jpeg',
    'image/png',
    'image/webp'
  ];

  if (!allowedTypes.includes(file.type)) {
    this.errorMessage =
      'Please select a JPG, PNG or WEBP image.';

    input.value = '';
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    this.errorMessage =
      'The profile photograph must not exceed 5 MB.';

    input.value = '';
    return;
  }

  this.errorMessage = '';

  this.selectedImage = file;

  const reader = new FileReader();

  reader.onload = () => {
    this.imagePreview = reader.result as string;
  };

  reader.onerror = () => {
    this.removeProfileImage();
    this.errorMessage =
      'Unable to preview this photograph. Please select another image.';
  };

  reader.readAsDataURL(file);
}

removeProfileImage(): void {

  this.selectedImage = null;
  this.imagePreview = null;

  const input = document.getElementById(
    'tenantProfileImage'
  ) as HTMLInputElement | null;

  if (input) {
    input.value = '';
  }
}

  // ==========================================================
  // FORM INITIALIZATION
  // ==========================================================

  private createEmptyForm(): TenantResidentRequest {

    return {
      fullName: '',
      identificationType: 'NATIONAL_ID',
      identificationNumber: '',
      phoneNumber: '',
      email: null,
      address: null,
      emergencyContactName: null,
      emergencyContactPhone: null,
      notes: null
    };
  }

  // ==========================================================
  // VALIDATE INVITATION
  // ==========================================================

  validateInvitation(): void {

    this.validatingInvitation = true;
    this.invitationValid = false;
    this.errorMessage = '';
    this.successMessage = '';

    this.onboardingService
      .validateInvitation(this.invitationToken)
      .subscribe({

        next: (response) => {

          this.invitation = response;
          this.validatingInvitation = false;

          if (!response.valid) {

            this.invitationValid = false;

            this.errorMessage =
              response.message ||
              'This invitation is invalid or is no longer available.';

            return;
          }

          this.invitationValid = true;

          // Use the invited name as the initial form value.
          if (response.tenantName) {
            this.form.fullName = response.tenantName;
          }
        },

        error: (error: Error) => {

          this.validatingInvitation = false;
          this.invitationValid = false;

          this.errorMessage =
            error.message ||
            'Unable to validate this invitation. Please try again.';
        }
      });
  }

  // ==========================================================
  // FORM VALIDATION
  // ==========================================================

  private validateForm(): boolean {

    if (!this.form.fullName.trim()) {
      this.errorMessage = 'Please enter your full name.';
      return false;
    }

    if (!this.form.identificationNumber.trim()) {
      this.errorMessage = 'Please enter your identification number.';
      return false;
    }

    if (!this.form.phoneNumber.trim()) {
      this.errorMessage = 'Please enter your phone number.';
      return false;
    }

    if (
      this.form.email &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.form.email.trim())
    ) {
      this.errorMessage = 'Please enter a valid email address.';
      return false;
    }

    if (
      this.form.emergencyContactName?.trim() &&
      !this.form.emergencyContactPhone?.trim()
    ) {
      this.errorMessage =
        'Please provide the emergency contact phone number.';
      return false;
    }

    if (
      this.form.emergencyContactPhone?.trim() &&
      !this.form.emergencyContactName?.trim()
    ) {
      this.errorMessage =
        'Please provide the emergency contact name.';
      return false;
    }

    return true;
  }

  // ==========================================================
  // SUBMIT TENANT REGISTRATION
  // ==========================================================

 // ==========================================================
// SUBMIT TENANT REGISTRATION WITH PROFILE IMAGE
// ==========================================================

submitRegistration(): void {

  this.errorMessage = '';
  this.successMessage = '';

  if (!this.invitationValid || !this.invitationToken) {
    this.errorMessage =
      'Your invitation is not valid. Please request a new invitation.';
    return;
  }

  if (this.submittingRegistration) {
    return;
  }

  if (!this.validateForm()) {
    return;
  }

  const request: TenantResidentRequest = {

    fullName: this.form.fullName.trim(),

    identificationType: this.form.identificationType,

    identificationNumber:
      this.form.identificationNumber.trim(),

    phoneNumber: this.form.phoneNumber.trim(),

    email: this.form.email?.trim() || null,

    address: this.form.address?.trim() || null,

    emergencyContactName:
      this.form.emergencyContactName?.trim() || null,

    emergencyContactPhone:
      this.form.emergencyContactPhone?.trim() || null,

    notes: this.form.notes?.trim() || null
  };

  this.submittingRegistration = true;

  this.onboardingService.registerTenant(
    this.invitationToken,
    request,
    this.selectedImage || undefined
  ).subscribe({

    next: (response: TenantResidentResponse) => {

      this.submittingRegistration = false;
      this.registrationCompleted = true;
      this.invitationValid = false;

      this.successMessage =
        'Your registration and profile photograph have been submitted successfully. ' +
        'Your property management team will review your details.';

      this.selectedImage = null;
      this.imagePreview = null;
    },

    error: (error: Error) => {

      this.submittingRegistration = false;

      this.errorMessage =
        error.message ||
        'Registration could not be completed. Please try again.';
    }
  });
}

  // ==========================================================
  // NAVIGATION
  // ==========================================================

  goToLogin(): void {
    this.router.navigate(['/login']);
  }

  // ==========================================================
  // DISPLAY HELPERS
  // ==========================================================

  get identificationLabel(): string {

    return this.form.identificationType === 'NATIONAL_ID'
      ? 'National ID'
      : 'Passport';
  }
}