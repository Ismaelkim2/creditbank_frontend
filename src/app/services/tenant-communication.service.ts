import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface TenantEmailRequest {
  subject: string;
  message: string;
}

export interface TenantSmsRequest {
  message: string;
}

export interface TenantSmsResponse {
  status: string;
  messageSid: string;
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

  // =========================================================
  // SEND TENANT EMAIL
  // =========================================================

  sendTenantEmail(
    tenantId: number,
    request: TenantEmailRequest
  ): Observable<void> {

    if (!Number.isInteger(tenantId) || tenantId <= 0) {
      throw new Error('A valid tenant ID is required.');
    }

    const payload: TenantEmailRequest = {
      subject: request.subject.trim(),
      message: request.message.trim()
    };

    return this.http.post<void>(
      `${this.residentsUrl}/${tenantId}/email`,
      payload
    );
  }

  // =========================================================
  // SEND TENANT SMS
  // =========================================================

  sendTenantSms(
    tenantId: number,
    request: TenantSmsRequest
  ): Observable<TenantSmsResponse> {

    if (!Number.isInteger(tenantId) || tenantId <= 0) {
      throw new Error('A valid tenant ID is required.');
    }

    const payload: TenantSmsRequest = {
      message: request.message.trim()
    };

    return this.http.post<TenantSmsResponse>(
      `${this.residentsUrl}/${tenantId}/sms`,
      payload
    );
  }
}