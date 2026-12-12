
import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { TenantResidentRequest, TenantResidentResponse } from './tenant-resident-request.service';


// ============================================================
// ENUMS
// ============================================================

export type TenantInvitationChannel = 'EMAIL' | 'SMS';

export type TenantInvitationStatus =
  | 'PENDING'
  | 'COMPLETED'
  | 'EXPIRED'
  | 'REVOKED';

export type TenantInvitationDeliveryStatus =
  | 'EMAIL_PENDING'
  | 'SMS_PENDING'
  | 'EMAIL_SENT'
  | 'EMAIL_FAILED'
  | 'SMS_SENT'
  | 'SMS_FAILED'
  | 'MANUAL_SHARE';

// ============================================================
// REQUEST DTOs
// ============================================================

export interface TenantInvitationRequest {
  tenantName: string;
  email?: string | null;
  phoneNumber?: string | null;
  channel: TenantInvitationChannel;
}

export interface TenantRegistrationRejectionRequest {
  reason: string;
}

// ============================================================
// RESPONSE DTOs
// ============================================================

export interface TenantInvitationResponse {
  id: number;
  tenantName: string;
  email: string | null;
  phoneNumber: string | null;
  channel: TenantInvitationChannel;
  deliveryStatus: TenantInvitationDeliveryStatus;
  status: TenantInvitationStatus;
  invitationUrl: string | null;
  expiresAt: string;
  createdAt: string;
  deliveryError?: string | null;
}

export interface TenantInvitationValidationResponse {
  valid: boolean;
  tenantName: string | null;
  expiresAt: string | null;
  message: string;
}

// ============================================================
// SERVICE
// ============================================================

@Injectable({
  providedIn: 'root'
})
export class TenantOnboardingService {

  private readonly endpoint =
    `${environment.apiUrl}/tenant/onboarding`;

  constructor(
    private readonly http: HttpClient
  ) {}

  // ==========================================================
  // AGENT: CREATE INVITATION
  // ==========================================================

  createInvitation(
    request: TenantInvitationRequest
  ): Observable<TenantInvitationResponse> {

    return this.http.post<TenantInvitationResponse>(
      `${this.endpoint}/invitations`,
      request
    ).pipe(
      catchError(this.handleError)
    );
  }

  // ==========================================================
  // AGENT: GET INVITATIONS
  // ==========================================================

  getInvitations(): Observable<TenantInvitationResponse[]> {

    return this.http.get<TenantInvitationResponse[]>(
      `${this.endpoint}/invitations`
    ).pipe(
      catchError(this.handleError)
    );
  }

  // ==========================================================
// AGENT: RESEND EXISTING INVITATION
// Reuses the same valid registration token and URL.
// ==========================================================

resendInvitation(
  invitationId: number
): Observable<TenantInvitationResponse> {

  return this.http.post<TenantInvitationResponse>(
    `${this.endpoint}/invitations/${invitationId}/resend`,
    {}
  ).pipe(
    catchError(this.handleError)
  );
}

// ==========================================================
// AGENT: REGENERATE INVITATION LINK
// Rotates the token and expiry for the same tenant.
// ==========================================================

regenerateInvitation(
  invitationId: number
): Observable<TenantInvitationResponse> {

  return this.http.post<TenantInvitationResponse>(
    `${this.endpoint}/invitations/${invitationId}/regenerate`,
    {}
  ).pipe(
    catchError(this.handleError)
  );
}

  // ==========================================================
  // PUBLIC: VALIDATE INVITATION
  // ==========================================================

  validateInvitation(
    token: string
  ): Observable<TenantInvitationValidationResponse> {

    return this.http.get<TenantInvitationValidationResponse>(
      `${this.endpoint}/invitations/validate`,
      {
        params: { token }
      }
    ).pipe(
      catchError(this.handleError)
    );
  }

  // ==========================================================
  // PUBLIC: REGISTER TENANT
  // ==========================================================

  
  // ==========================================================
  // PUBLIC: REGISTER TENANT WITH OPTIONAL PROFILE PHOTOGRAPH
  // ==========================================================

  registerTenant(
    token: string,
    request: TenantResidentRequest,
    image: File | null = null
  ): Observable<TenantResidentResponse> {

    // Preserve the existing JSON registration when no image
    // has been selected.
    if (!image) {

      return this.http.post<TenantResidentResponse>(
        `${this.endpoint}/register`,
        request,
        {
          params: { token }
        }
      ).pipe(
        catchError(this.handleError)
      );
    }

    // Multipart registration when a photograph is selected.
    const formData = new FormData();

    formData.append(
      'request',
      new Blob(
        [JSON.stringify(request)],
        { type: 'application/json' }
      )
    );

    formData.append(
      'image',
      image,
      image.name
    );

    return this.http.post<TenantResidentResponse>(
      `${this.endpoint}/register`,
      formData,
      {
        params: { token }
      }
    ).pipe(
      catchError(this.handleError)
    );
  }


  // ==========================================================
  // AGENT: GET PENDING REGISTRATIONS
  // ==========================================================

  getPendingRegistrations(): Observable<TenantResidentResponse[]> {

    return this.http.get<TenantResidentResponse[]>(
      `${this.endpoint}/pending`
    ).pipe(
      catchError(this.handleError)
    );
  }

  // ==========================================================
  // AGENT: APPROVE TENANT
  // ==========================================================

  approveTenant(
    tenantId: number
  ): Observable<TenantResidentResponse> {

    return this.http.patch<TenantResidentResponse>(
      `${this.endpoint}/${tenantId}/approve`,
      {}
    ).pipe(
      catchError(this.handleError)
    );
  }

  // ==========================================================
  // AGENT: REJECT TENANT
  // ==========================================================

  rejectTenant(
    tenantId: number,
    reason: string
  ): Observable<TenantResidentResponse> {

    const request: TenantRegistrationRejectionRequest = {
      reason: reason.trim()
    };

    return this.http.patch<TenantResidentResponse>(
      `${this.endpoint}/${tenantId}/reject`,
      request
    ).pipe(
      catchError(this.handleError)
    );
  }

  // ==========================================================
  // AGENT: REVOKE INVITATION
  // ==========================================================

  revokeInvitation(
    invitationId: number
  ): Observable<void> {

    return this.http.patch<void>(
      `${this.endpoint}/invitations/${invitationId}/revoke`,
      {}
    ).pipe(
      catchError(this.handleError)
    );
  }

  // ==========================================================
  // ERROR HANDLING
  // ==========================================================

  private handleError = (error: HttpErrorResponse) => {

    let message =
      'Something went wrong. Please try again.';

    if (error.status === 0) {

      message =
        'Cannot connect to the server. Check your connection and try again.';

    } else if (error.status === 400) {

      message =
        this.extractMessage(error) ||
        'Some information is invalid. Review the details and try again.';

    } else if (error.status === 401) {

      message =
        'Your session may have expired. Sign in again.';

    } else if (error.status === 403) {

      message =
        'You are not authorised to perform this action.';

    } else if (error.status === 404) {

      message =
        this.extractMessage(error) ||
        'The requested invitation or tenant record was not found.';

    } else if (error.status === 409) {

      message =
        this.extractMessage(error) ||
        'This tenant or invitation already exists or has already been used.';

    } else if (error.status === 410) {

      message =
        'This invitation has expired. Request a new invitation from the property management team.';

    } else if (error.status >= 500) {

      message =
        'The server encountered an error. Please try again later.';
    }

    return throwError(() => new Error(message));
  };

  private extractMessage(
    error: HttpErrorResponse
  ): string | null {

    const body = error.error;

    if (typeof body === 'string' && body.trim()) {
      return body;
    }

    if (!body || typeof body !== 'object') {
      return null;
    }

    if (
      typeof body.message === 'string' &&
      body.message.trim()
    ) {
      return body.message;
    }

    if (
      typeof body.detail === 'string' &&
      body.detail.trim()
    ) {
      return body.detail;
    }

    return null;
  }
}
