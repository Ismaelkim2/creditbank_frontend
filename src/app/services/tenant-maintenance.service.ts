
import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';

/* ============================================================
   MAINTENANCE ENUMS
   ============================================================ */

export type MaintenanceStatus =
  | 'REPORTED'
  | 'PENDING'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'ON_HOLD'
  | 'COMPLETED'
  | 'CANCELLED';

export type MaintenancePriority =
  | 'LOW'
  | 'MEDIUM'
  | 'HIGH'
  | 'EMERGENCY';

export type MaintenanceCategory =
  | 'PLUMBING'
  | 'ELECTRICAL'
  | 'STRUCTURAL'
  | 'SECURITY'
  | 'CLEANING'
  | 'APPLIANCE'
  | 'HVAC'
  | 'OTHER';

export type PreventiveMaintenanceStatus =
  | 'SCHEDULED'
  | 'DUE'
  | 'OVERDUE'
  | 'COMPLETED'
  | 'INACTIVE';

/* ============================================================
   MAINTENANCE REQUEST
   ============================================================ */

export interface TenantMaintenanceRequest {
  id: number;
  reference: string;
  title: string;
  description: string;

  propertyId: number;
  property: string;

  unitId: number | null;
  unit: string | null;

  tenantId: number | null;
  tenant: string | null;

  category: MaintenanceCategory;
  priority: MaintenancePriority;
  status: MaintenanceStatus;

  reportedDate: string;
  dueDate: string | null;

  assignedTo: string | null;

  estimatedCost: number;
  actualCost: number;

  notes: string;

  createdAt?: string;
  updatedAt?: string;
}

/* ============================================================
   CREATE / UPDATE REQUEST
   ============================================================ */

export interface TenantMaintenanceRequestPayload {
  title: string;
  description: string;

  propertyId: number;
  unitId: number | null;
  tenantId: number | null;

  category: MaintenanceCategory;
  priority: MaintenancePriority;

  status?: MaintenanceStatus;

  reportedDate: string;
  dueDate: string | null;

  assignedTo: string | null;

  estimatedCost: number;
  actualCost: number;

  notes: string;
}

/* ============================================================
   STATUS UPDATE
   ============================================================ */

export interface TenantMaintenanceStatusUpdate {
  status: MaintenanceStatus;
}

/* ============================================================
   MAINTENANCE STATISTICS
   ============================================================ */

export interface TenantMaintenanceStatistics {
  totalRequests: number;
  pendingRequests: number;
  assignedRequests: number;
  inProgressRequests: number;
  overdueRequests: number;
  completedRequests: number;
  cancelledRequests: number;
  estimatedCost: number;
  actualCost: number;
}

/* ============================================================
   PREVENTIVE MAINTENANCE
   ============================================================ */

export interface TenantPreventiveMaintenanceTask {
  id: number;
  title: string;
  description: string;

  propertyId: number;
  property: string;

  unitId: number | null;
  unit: string | null;

  category: MaintenanceCategory;

  frequency: string;
  nextDue: string;
  lastCompleted: string | null;

  assignedTo: string | null;

  status: PreventiveMaintenanceStatus;

  notes: string;

  createdAt?: string;
  updatedAt?: string;
}

/* ============================================================
   CREATE / UPDATE PREVENTIVE TASK
   ============================================================ */

export type TenantPreventiveMaintenancePayload = Omit<
  TenantPreventiveMaintenanceTask,
  | 'id'
  | 'property'
  | 'unit'
  | 'createdAt'
  | 'updatedAt'
>;

/* ============================================================
   OPTIONAL FILTERS
   ============================================================ */

export interface TenantMaintenanceFilters {
  status?: MaintenanceStatus;
  priority?: MaintenancePriority;
  category?: MaintenanceCategory;
  propertyId?: number;
  unitId?: number;
  tenantId?: number;
  search?: string;
}

/* ============================================================
   SERVICE
   ============================================================ */

@Injectable({
  providedIn: 'root'
})
export class TenantMaintenanceService {

  private readonly apiUrl =
    `${environment.apiUrl}/tenant/maintenance`;

  private readonly requestsUrl =
    `${this.apiUrl}/requests`;

  private readonly preventiveUrl =
    `${this.apiUrl}/preventive`;

  constructor(
    private readonly http: HttpClient
  ) {}

  /* ==========================================================
     MAINTENANCE REQUESTS
     ========================================================== */

  getRequests(
    filters?: TenantMaintenanceFilters
  ): Observable<TenantMaintenanceRequest[]> {

    let params = new HttpParams();

    if (filters) {
      Object.entries(filters).forEach(([key, value]) => {
        if (
          value !== undefined &&
          value !== null &&
          String(value).trim() !== ''
        ) {
          params = params.set(key, String(value));
        }
      });
    }

    return this.http.get<TenantMaintenanceRequest[]>(
      this.requestsUrl,
      { params }
    );
  }

  getRequest(
    id: number
  ): Observable<TenantMaintenanceRequest> {

    return this.http.get<TenantMaintenanceRequest>(
      `${this.requestsUrl}/${id}`
    );
  }

  createRequest(
    request: TenantMaintenanceRequestPayload
  ): Observable<TenantMaintenanceRequest> {

    return this.http.post<TenantMaintenanceRequest>(
      this.requestsUrl,
      request
    );
  }

  updateRequest(
    id: number,
    request: TenantMaintenanceRequestPayload
  ): Observable<TenantMaintenanceRequest> {

    return this.http.put<TenantMaintenanceRequest>(
      `${this.requestsUrl}/${id}`,
      request
    );
  }

  updateRequestStatus(
    id: number,
    status: MaintenanceStatus
  ): Observable<TenantMaintenanceRequest> {

    const payload: TenantMaintenanceStatusUpdate = {
      status
    };

    return this.http.patch<TenantMaintenanceRequest>(
      `${this.requestsUrl}/${id}/status`,
      payload
    );
  }

  deleteRequest(id: number): Observable<void> {

    return this.http.delete<void>(
      `${this.requestsUrl}/${id}`
    );
  }

  /* ==========================================================
     MAINTENANCE STATISTICS
     ========================================================== */

  getStatistics(): Observable<TenantMaintenanceStatistics> {

    return this.http.get<TenantMaintenanceStatistics>(
      `${this.apiUrl}/statistics`
    );
  }

  /* ==========================================================
     PREVENTIVE MAINTENANCE
     ========================================================== */

  getPreventiveTasks(): Observable<TenantPreventiveMaintenanceTask[]> {

    return this.http.get<TenantPreventiveMaintenanceTask[]>(
      this.preventiveUrl
    );
  }

  getPreventiveTask(
    id: number
  ): Observable<TenantPreventiveMaintenanceTask> {

    return this.http.get<TenantPreventiveMaintenanceTask>(
      `${this.preventiveUrl}/${id}`
    );
  }

  createPreventiveTask(
    task: TenantPreventiveMaintenancePayload
  ): Observable<TenantPreventiveMaintenanceTask> {

    return this.http.post<TenantPreventiveMaintenanceTask>(
      this.preventiveUrl,
      task
    );
  }

  updatePreventiveTask(
    id: number,
    task: TenantPreventiveMaintenancePayload
  ): Observable<TenantPreventiveMaintenanceTask> {

    return this.http.put<TenantPreventiveMaintenanceTask>(
      `${this.preventiveUrl}/${id}`,
      task
    );
  }

  deletePreventiveTask(id: number): Observable<void> {

    return this.http.delete<void>(
      `${this.preventiveUrl}/${id}`
    );
  }
}
