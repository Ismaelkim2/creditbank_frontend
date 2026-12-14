
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface TenantEmailRequest {
  subject: string;
  message: string;
}

export interface TenantEmailResponse {
  success: boolean;
  message: string;
}

@Injectable({
  providedIn: 'root'
})
export class TenantCommunicationService {

  private readonly residentsUrl =
    `${environment.apiUrl}/tenant/residents`;

  constructor(
    private readonly http: HttpClient
  ) {}

  /**
   * Send an email directly to a tenant through CrediCore.
   *
   * Backend endpoint:
   * POST /api/tenant/residents/{tenantId}/email
   *
   * The backend retrieves the recipient email from the
   * authenticated owner's tenant record.
   */
  sendTenantEmail(
    tenantId: number,
    request: TenantEmailRequest
  ): Observable<void> {

    if (!tenantId || tenantId <= 0) {
      throw new Error('A valid tenant ID is required.');
    }

    return this.http.post<void>(
      `${this.residentsUrl}/${tenantId}/email`,
      {
        subject: request.subject.trim(),
        message: request.message.trim()
      }
    );
  }
}
