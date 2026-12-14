
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface TenantEmailRequest {
  subject: string;
  message: string;
}

@Injectable({
  providedIn: 'root'
})
export class TenantCommunicationService {

  private readonly residentsUrl =
    `${environment.apiUrl}/tenant/residents`;

  constructor(private readonly http: HttpClient) {}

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
}
