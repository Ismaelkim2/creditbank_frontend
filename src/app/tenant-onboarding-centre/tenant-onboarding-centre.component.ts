
import {
  Component,
  OnDestroy,
  OnInit,
  ChangeDetectionStrategy
} from '@angular/core';

import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';

import {
  Subject,
  interval,
  takeUntil
} from 'rxjs';

import {
  TenantInvitationChannel,
  TenantInvitationRequest,
  TenantInvitationResponse,
  TenantOnboardingService
} from '../services/tenant-onboarding.service';

import {
  TenantResidentResponse
} from '../services/tenant-resident-request.service';


@Component({
    selector: 'app-tenant-onboarding-centre',
    templateUrl: './tenant-onboarding-centre.component.html',
    styleUrls: ['./tenant-onboarding-centre.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class TenantOnboardingCentreComponent
  implements OnInit, OnDestroy {

  private readonly destroy$ = new Subject<void>();

  // =====================================================
  // PAGE STATE
  // =====================================================

  invitationClock = Date.now();

  onboardingError = '';
  onboardingSuccess = '';

  // =====================================================
  // REGISTRATION QUEUE
  // =====================================================

  pendingRegistrations: TenantResidentResponse[] = [];

  loadingPendingRegistrations = false;
  processingTenantId: number | null = null;

  pendingRejectionReasons: Record<number, string> = {};

  // =====================================================
  // INVITATION HISTORY
  // =====================================================

  tenantInvitations: TenantInvitationResponse[] = [];

  loadingInvitations = false;
  processingInvitationId: number | null = null;

  showAllInvitationHistory = false;
  showPendingApprovals = true;

  // =====================================================
  // INVITATION FORM
  // =====================================================

  sendingInvitation = false;
  showInvitationForm = false;

  invitationForm = {
    tenantName: '',
    email: '',
    phoneNumber: '',
    channel: 'SMS' as TenantInvitationChannel
  };

  // =====================================================
  // INVITATION LINK / MANUAL SHARING
  // =====================================================

  invitationLinkToShare = '';

  selectedInvitation: TenantInvitationResponse | null = null;

  showManualShare = false;

  constructor(
    private readonly onboardingService: TenantOnboardingService,
    private readonly router: Router
  ) {}


  // =====================================================
  // LIFECYCLE
  // =====================================================

  ngOnInit(): void {

    this.loadPendingRegistrations();
    this.loadTenantInvitations();

    // Keep invitation expiry labels current.
    interval(60_000)
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.invitationClock = Date.now();
      });

  }


  ngOnDestroy(): void {

    this.destroy$.next();
    this.destroy$.complete();

  }


  // =====================================================
  // DASHBOARD COUNTS
  // =====================================================

  get pendingRegistrationCount(): number {
    return this.pendingRegistrations.length;
  }


  get pendingInvitationCount(): number {

    return this.tenantInvitations.filter(
      invitation => invitation.status === 'PENDING'
    ).length;

  }


  // =====================================================
  // NAVIGATION
  // =====================================================

  backToTenantDirectory(): void {

    this.router.navigate(['/app/tenant/tenants']);

  }


  // =====================================================
  // FEEDBACK
  // =====================================================

  clearFeedback(): void {

    this.onboardingError = '';
    this.onboardingSuccess = '';

  }


  private showError(message: string): void {

    this.onboardingError = message;
    this.onboardingSuccess = '';

  }


  private showSuccess(message: string): void {

    this.onboardingSuccess = message;
    this.onboardingError = '';

  }


  private getErrorMessage(
    error: unknown,
    fallback: string
  ): string {

    if (error instanceof HttpErrorResponse) {

      const serverMessage =
        error.error?.message ||
        error.error?.error ||
        error.message;

      return serverMessage || fallback;

    }

    if (
      typeof error === 'object' &&
      error !== null &&
      'message' in error
    ) {

      return String((error as { message: unknown }).message);

    }

    return fallback;

  }


  // =====================================================
  // LOAD PENDING REGISTRATIONS
  // =====================================================

  loadPendingRegistrations(): void {

    if (this.loadingPendingRegistrations) {
      return;
    }

    this.loadingPendingRegistrations = true;

    this.onboardingService.getPendingRegistrations()
      .pipe(takeUntil(this.destroy$))
      .subscribe({

        next: (registrations: TenantResidentResponse[]) => {

          this.pendingRegistrations = Array.isArray(registrations)
            ? registrations
            : [];

          this.loadingPendingRegistrations = false;

        },

        error: (error: unknown) => {

          this.loadingPendingRegistrations = false;

          this.showError(
            this.getErrorMessage(
              error,
              'Unable to load pending tenant registrations.'
            )
          );

        }

      });

  }


  // =====================================================
  // LOAD INVITATION HISTORY
  // =====================================================

  loadTenantInvitations(): void {

    if (this.loadingInvitations) {
      return;
    }

    this.loadingInvitations = true;

    this.onboardingService.getInvitations()
      .pipe(takeUntil(this.destroy$))
      .subscribe({

        next: (invitations: TenantInvitationResponse[]) => {

          this.tenantInvitations = Array.isArray(invitations)
            ? [...invitations]
            : [];

          // Keep the initial history display compact.
          this.showAllInvitationHistory = false;

          this.loadingInvitations = false;

        },

        error: (error: unknown) => {

          this.loadingInvitations = false;

          this.showError(
            this.getErrorMessage(
              error,
              'Unable to load tenant invitation history.'
            )
          );

        }

      });

  }


  // =====================================================
  // INVITATION FORM
  // =====================================================

  openInvitationForm(): void {

    this.clearFeedback();

    this.showInvitationForm = true;
    this.showManualShare = false;

  }


  closeInvitationForm(): void {

    if (this.sendingInvitation) {
      return;
    }

    this.showInvitationForm = false;

  }


  onInvitationChannelChanged(
    channel: TenantInvitationChannel
  ): void {

    this.invitationForm.channel = channel;

  }


  setInvitationChannel(
    channel: TenantInvitationChannel
  ): void {

    this.onInvitationChannelChanged(channel);

  }


  private validateInvitationForm(): boolean {

    const tenantName = this.invitationForm.tenantName.trim();
    const email = this.invitationForm.email.trim();
    const phoneNumber = this.invitationForm.phoneNumber.trim();

    if (!tenantName) {

      this.showError('Please enter the tenant’s full name.');
      return false;

    }

    if (tenantName.length > 150) {

      this.showError('The tenant name cannot exceed 150 characters.');
      return false;

    }

    if (this.invitationForm.channel === 'SMS' && !phoneNumber) {

      this.showError(
        'A phone number is required for SMS invitations.'
      );

      return false;

    }

    if (this.invitationForm.channel === 'EMAIL' && !email) {

      this.showError(
        'An email address is required for email invitations.'
      );

      return false;

    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {

      this.showError('Please enter a valid email address.');
      return false;

    }

    if (phoneNumber && phoneNumber.length > 20) {

      this.showError('The phone number cannot exceed 20 characters.');
      return false;

    }

    return true;

  }


  // =====================================================
  // CREATE AND SEND INVITATION
  // =====================================================

  sendTenantInvitation(): void {

    if (this.sendingInvitation) {
      return;
    }

    this.clearFeedback();

    if (!this.validateInvitationForm()) {
      return;
    }

    const request: TenantInvitationRequest = {

      tenantName: this.invitationForm.tenantName.trim(),

      email: this.invitationForm.email.trim() || null,

      phoneNumber: this.invitationForm.phoneNumber.trim() || null,

      channel: this.invitationForm.channel

    };

    this.sendingInvitation = true;

    this.onboardingService.createInvitation(request)
      .pipe(takeUntil(this.destroy$))
      .subscribe({

        next: (response: TenantInvitationResponse) => {

          this.sendingInvitation = false;

          if (!response) {

            this.showError(
              'The invitation request completed without a valid response.'
            );

            return;

          }

          this.selectedInvitation = response;

          this.invitationLinkToShare =
            response.invitationUrl || '';

          this.tenantInvitations = [
            response,
            ...this.tenantInvitations.filter(
              item => item.id !== response.id
            )
          ];

          this.showAllInvitationHistory = false;

          const deliveryStatus =
            String(response.deliveryStatus || '').toUpperCase();

          const deliveryFailed =
            deliveryStatus === 'EMAIL_FAILED' ||
            deliveryStatus === 'SMS_FAILED' ||
            deliveryStatus === 'MANUAL_SHARE';

          this.showManualShare =
            deliveryFailed && !!this.invitationLinkToShare;

          this.showInvitationForm = false;

          if (deliveryFailed) {

            this.showSuccess(
              this.invitationLinkToShare
                ? 'The invitation was created, but automatic delivery was unsuccessful. You can share the link manually.'
                : 'The invitation was created, but automatic delivery was unsuccessful. No shareable link was returned.'
            );

          } else {

            this.showSuccess(
              'Tenant invitation created successfully.'
            );

          }

          this.resetInvitationForm();

        },

        error: (error: unknown) => {

          this.sendingInvitation = false;

          this.showError(
            this.getErrorMessage(
              error,
              'Unable to create the tenant invitation.'
            )
          );

        }

      });

  }


  private resetInvitationForm(): void {

    this.invitationForm = {

      tenantName: '',
      email: '',
      phoneNumber: '',
      channel: 'SMS'

    };

  }


  // =====================================================
  // INVITATION LINK COPYING
  // =====================================================

  async copyInvitationLink(
    invitation?: TenantInvitationResponse
  ): Promise<void> {

    const link = invitation?.invitationUrl ||
      this.invitationLinkToShare;

    if (!link) {

      this.showError('There is no invitation link available to copy.');
      return;

    }

    try {

      if (navigator.clipboard?.writeText) {

        await navigator.clipboard.writeText(link);

      } else {

        this.copyInvitationLinkFallback(link);

      }

      this.showSuccess('Invitation link copied successfully.');

    } catch {

      try {

        this.copyInvitationLinkFallback(link);
        this.showSuccess('Invitation link copied successfully.');

      } catch {

        this.showError(
          'Unable to copy the link automatically. Please select and copy it manually.'
        );

      }

    }

  }


  private copyInvitationLinkFallback(link: string): void {

    const textArea = document.createElement('textarea');

    textArea.value = link;
    textArea.setAttribute('readonly', 'true');

    textArea.style.position = 'fixed';
    textArea.style.opacity = '0';
    textArea.style.pointerEvents = 'none';

    document.body.appendChild(textArea);

    textArea.select();
    textArea.setSelectionRange(0, textArea.value.length);

    const copied = document.execCommand('copy');

    document.body.removeChild(textArea);

    if (!copied) {
      throw new Error('Clipboard copy failed.');
    }

  }


  // =====================================================
  // WHATSAPP SHARING
  // =====================================================

  shareInvitationViaWhatsApp(
    invitation?: TenantInvitationResponse
  ): void {

    const target = invitation || this.selectedInvitation;

    const link = target?.invitationUrl ||
      this.invitationLinkToShare;

    if (!link) {

      this.showError('There is no invitation link available to share.');
      return;

    }

    const tenantName =
      target?.tenantName || this.invitationForm.tenantName || 'there';

    const message =
      `Hello ${tenantName}, you have been invited to complete your tenant registration on CrediCore. Please use this secure registration link: ${link}`;

    const whatsappUrl =
      `https://wa.me/?text=${encodeURIComponent(message)}`;

    window.open(
      whatsappUrl,
      '_blank',
      'noopener,noreferrer'
    );

  }


  canShareInvitationManually(
    invitation?: TenantInvitationResponse
  ): boolean {

    return !!(
      invitation?.invitationUrl ||
      this.invitationLinkToShare
    );

  }


  // =====================================================
  // APPROVE TENANT REGISTRATION
  // =====================================================

  approveTenantRegistration(tenantId: number): void {

    if (this.processingTenantId !== null) {
      return;
    }

    if (!tenantId) {
      this.showError('Invalid tenant registration reference.');
      return;
    }

    const confirmed = window.confirm(
      'Approve this tenant registration?'
    );

    if (!confirmed) {
      return;
    }

    this.clearFeedback();

    this.processingTenantId = tenantId;

    this.onboardingService.approveTenant(tenantId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({

        next: () => {

          this.pendingRegistrations =
            this.pendingRegistrations.filter(
              tenant => tenant.id !== tenantId
            );

          delete this.pendingRejectionReasons[tenantId];

          this.processingTenantId = null;

          this.showSuccess(
            'Tenant registration approved successfully.'
          );

        },

        error: (error: unknown) => {

          this.processingTenantId = null;

          this.showError(
            this.getErrorMessage(
              error,
              'Unable to approve this tenant registration.'
            )
          );

        }

      });

  }


  // =====================================================
  // REJECT TENANT REGISTRATION
  // =====================================================

  rejectTenantRegistration(
    tenantId: number,
    rejectionReason?: string
  ): void {

    if (this.processingTenantId !== null) {
      return;
    }

    if (!tenantId) {
      this.showError('Invalid tenant registration reference.');
      return;
    }

    const reason = (rejectionReason || '').trim();

    if (!reason) {

      this.showError(
        'Please provide a rejection reason before rejecting this registration.'
      );

      return;

    }

    if (reason.length > 500) {

      this.showError(
        'The rejection reason cannot exceed 500 characters.'
      );

      return;

    }

    const confirmed = window.confirm(
      'Reject this tenant registration?'
    );

    if (!confirmed) {
      return;
    }

    this.clearFeedback();

    this.processingTenantId = tenantId;

    this.onboardingService.rejectTenant(tenantId, reason)
      .pipe(takeUntil(this.destroy$))
      .subscribe({

        next: () => {

          this.pendingRegistrations =
            this.pendingRegistrations.filter(
              tenant => tenant.id !== tenantId
            );

          delete this.pendingRejectionReasons[tenantId];

          this.processingTenantId = null;

          this.showSuccess(
            'Tenant registration rejected successfully.'
          );

        },

        error: (error: unknown) => {

          this.processingTenantId = null;

          this.showError(
            this.getErrorMessage(
              error,
              'Unable to reject this tenant registration.'
            )
          );

        }

      });

  }


  // =====================================================
  // INVITATION DELIVERY LABELS
  // =====================================================

  getInvitationDeliveryLabel(status?: string): string {

    const value = String(status || '').toUpperCase();

    const labels: Record<string, string> = {

      EMAIL_SENT: 'Email sent',
      SMS_SENT: 'SMS sent',
      EMAIL_FAILED: 'Email delivery failed',
      SMS_FAILED: 'SMS delivery failed',
      MANUAL_SHARE: 'Manual sharing required',
      PENDING: 'Delivery pending',
      SENT: 'Invitation sent'

    };

    return labels[value] || this.prettyLabel(value || 'Unknown');

  }


  getInvitationDeliveryClass(status?: string): string {

    const value = String(status || '').toUpperCase();

    if (
      value === 'EMAIL_SENT' ||
      value === 'SMS_SENT' ||
      value === 'SENT'
    ) {
      return 'delivery-success';
    }

    if (
      value === 'EMAIL_FAILED' ||
      value === 'SMS_FAILED' ||
      value === 'MANUAL_SHARE'
    ) {
      return 'delivery-failed';
    }

    return 'delivery-pending';

  }


  // =====================================================
  // INVITATION LINK STATE
  // =====================================================

  getInvitationLinkState(
    invitation: TenantInvitationResponse
  ): 'ACTIVE' | 'EXPIRING_SOON' | 'EXPIRED' | 'COMPLETED' | 'REVOKED' {

    const status = String(invitation.status || '').toUpperCase();

    if (status === 'COMPLETED' || status === 'ACCEPTED') {
      return 'COMPLETED';
    }

    if (status === 'REVOKED' || status === 'CANCELLED') {
      return 'REVOKED';
    }

    if (status === 'EXPIRED') {
      return 'EXPIRED';
    }

    if (!invitation.expiresAt) {
      return 'ACTIVE';
    }

    const expiryTime = new Date(invitation.expiresAt).getTime();

    if (!Number.isFinite(expiryTime)) {
      return 'ACTIVE';
    }

    if (expiryTime <= this.invitationClock) {
      return 'EXPIRED';
    }

    const remainingTime = expiryTime - this.invitationClock;

    if (remainingTime <= 24 * 60 * 60 * 1000) {
      return 'EXPIRING_SOON';
    }

    return 'ACTIVE';

  }


  getInvitationExpiryLabel(
    invitation: TenantInvitationResponse
  ): string {

    const state = this.getInvitationLinkState(invitation);

    const labels: Record<string, string> = {

      ACTIVE: 'Registration link active',
      EXPIRING_SOON: 'Registration link expiring soon',
      EXPIRED: 'Registration link expired',
      COMPLETED: 'Registration completed',
      REVOKED: 'Registration link revoked'

    };

    return labels[state];

  }


  getInvitationExpiryClass(
    invitation: TenantInvitationResponse
  ): string {

    const state = this.getInvitationLinkState(invitation);

    const classes: Record<string, string> = {

      ACTIVE: 'link-active',
      EXPIRING_SOON: 'link-expiring',
      EXPIRED: 'link-expired',
      COMPLETED: 'link-completed',
      REVOKED: 'link-revoked'

    };

    return classes[state];

  }


  // =====================================================
  // INVITATION STATUS
  // =====================================================

  getInvitationDisplayStatus(
    invitation: TenantInvitationResponse
  ): string {

    const status = String(invitation.status || '').toUpperCase();

    if (status === 'PENDING') {
      return 'Awaiting registration';
    }

    if (status === 'COMPLETED' || status === 'ACCEPTED') {
      return 'Registration completed';
    }

    if (status === 'REVOKED' || status === 'CANCELLED') {
      return 'Revoked';
    }

    if (status === 'EXPIRED') {
      return 'Expired';
    }

    return this.prettyLabel(status || 'Unknown');

  }


  getInvitationDisplayStatusClass(
    invitation: TenantInvitationResponse
  ): string {

    const state = this.getInvitationLinkState(invitation);

    const classes: Record<string, string> = {

      ACTIVE: 'status-success',
      EXPIRING_SOON: 'status-warning',
      EXPIRED: 'status-danger',
      COMPLETED: 'status-success',
      REVOKED: 'status-neutral'

    };

    return classes[state];

  }


  // =====================================================
  // RESEND / REGENERATE ELIGIBILITY
  // =====================================================

  canResendInvitation(
    invitation: TenantInvitationResponse
  ): boolean {

    return (
      invitation.status === 'PENDING' &&
      this.getInvitationLinkState(invitation) !== 'EXPIRED' &&
      this.getInvitationLinkState(invitation) !== 'REVOKED' &&
      this.getInvitationLinkState(invitation) !== 'COMPLETED'
    );

  }


  canRegenerateInvitation(
    invitation: TenantInvitationResponse
  ): boolean {

    const state = this.getInvitationLinkState(invitation);

    return (
      invitation.status === 'PENDING' &&
      (
        state === 'EXPIRED' ||
        !invitation.invitationUrl
      )
    );

  }


  // =====================================================
  // REVOKE INVITATION
  // =====================================================

  revokeTenantInvitation(invitationId: number): void {

    if (this.processingInvitationId !== null) {
      return;
    }

    if (!invitationId) {
      this.showError('Invalid invitation reference.');
      return;
    }

    const confirmed = window.confirm(
      'Revoke this invitation? The registration link will no longer be usable.'
    );

    if (!confirmed) {
      return;
    }

    this.clearFeedback();

    this.processingInvitationId = invitationId;

    this.onboardingService.revokeInvitation(invitationId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({

        next: () => {

          this.processingInvitationId = null;

          this.showSuccess(
            'Tenant invitation revoked successfully.'
          );

          this.loadTenantInvitations();

        },

        error: (error: unknown) => {

          this.processingInvitationId = null;

          this.showError(
            this.getErrorMessage(
              error,
              'Unable to revoke this invitation.'
            )
          );

        }

      });

  }


  // =====================================================
  // RESEND EXISTING INVITATION
  // =====================================================

  resendTenantInvitation(
    invitation: TenantInvitationResponse
  ): void {

    if (this.processingInvitationId !== null) {
      return;
    }

    if (!this.canResendInvitation(invitation)) {

      this.showError(
        'This invitation cannot be resent in its current state.'
      );

      return;

    }

    this.clearFeedback();

    this.processingInvitationId = invitation.id;

    this.onboardingService.resendInvitation(invitation.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({

        next: (response: TenantInvitationResponse) => {

          this.processingInvitationId = null;

          if (response) {
            this.updateInvitationInList(response);
          } else {
            this.loadTenantInvitations();
          }

          this.showSuccess(
            'Invitation resend request completed.'
          );

        },

        error: (error: unknown) => {

          this.processingInvitationId = null;

          this.showError(
            this.getErrorMessage(
              error,
              'Unable to resend this invitation.'
            )
          );

        }

      });

  }


  // =====================================================
  // REGENERATE INVITATION LINK
  // =====================================================

  regenerateTenantInvitation(
    invitation: TenantInvitationResponse
  ): void {

    if (this.processingInvitationId !== null) {
      return;
    }

    if (!this.canRegenerateInvitation(invitation)) {

      this.showError(
        'This invitation does not currently require a new registration link.'
      );

      return;

    }

    const confirmed = window.confirm(
      'Regenerate this invitation link? The previous registration link may become invalid.'
    );

    if (!confirmed) {
      return;
    }

    this.clearFeedback();

    this.processingInvitationId = invitation.id;

    this.onboardingService.regenerateInvitation(invitation.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({

        next: (response: TenantInvitationResponse) => {

          this.processingInvitationId = null;

          if (response) {

            this.updateInvitationInList(response);

            this.selectedInvitation = response;

            this.invitationLinkToShare =
              response.invitationUrl || '';

            this.showManualShare =
              !!this.invitationLinkToShare;

          } else {

            this.loadTenantInvitations();

          }

          this.showSuccess(
            'Invitation link regenerated successfully.'
          );

        },

        error: (error: unknown) => {

          this.processingInvitationId = null;

          this.showError(
            this.getErrorMessage(
              error,
              'Unable to regenerate this invitation link.'
            )
          );

        }

      });

  }


  // =====================================================
  // UPDATE INVITATION HISTORY RECORD
  // =====================================================

  updateInvitationInList(
    updatedInvitation: TenantInvitationResponse
  ): void {

    const index = this.tenantInvitations.findIndex(
      invitation => invitation.id === updatedInvitation.id
    );

    if (index >= 0) {

      this.tenantInvitations = this.tenantInvitations.map(
        invitation =>
          invitation.id === updatedInvitation.id
            ? updatedInvitation
            : invitation
      );

    } else {

      this.tenantInvitations = [
        updatedInvitation,
        ...this.tenantInvitations
      ];

    }

  }


  // =====================================================
  // SHARED LABEL FORMATTER
  // =====================================================

  prettyLabel(value?: string | null): string {

    if (!value) {
      return 'Not specified';
    }

    return String(value)
      .replace(/_/g, ' ')
      .toLowerCase()
      .replace(/\b\w/g, character => character.toUpperCase());

  }


}
