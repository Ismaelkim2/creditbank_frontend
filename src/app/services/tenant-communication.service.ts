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

  private readonly baseUrl =
    `${environment.apiUrl}/tenant/communications`;

  constructor(private readonly http: HttpClient) {}

  sendTenantEmail(
    tenantId: number,
    request: TenantEmailRequest
  ): Observable<TenantEmailResponse> {

    return this.http.post<TenantEmailResponse>(
      `${this.baseUrl}/email/${tenantId}`,
      request
    );
  }
}