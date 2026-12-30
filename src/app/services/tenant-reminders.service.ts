
import { Injectable } from '@angular/core';
import {
  HttpClient,
  HttpErrorResponse,
  HttpParams
} from '@angular/common/http';

import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { environment } from '../../environments/environment.prod';

// =========================================================
// REMINDER TYPES
// =========================================================

export type RentReminderCategory =
  | 'ALL'
  | 'DUE_SOON'
  | 'DUE_TODAY'
  | 'OVERDUE';

export type ReminderType =
  | 'RENT_DUE'
  | 'RENT_OVERDUE'
  | 'LEASE_EXPIRY'
  | 'MAINTENANCE'
  | 'DOCUMENT'
  | 'FOLLOW_UP'
  | 'CALENDAR';

export type ReminderStatus =
  | 'PENDING'
  | 'SCHEDULED'
  | 'PROCESSING'
  | 'SENT'
  | 'DELIVERED'
  | 'FAILED'
  | 'CANCELLED'
  | 'FOLLOWED_UP';

export type ReminderChannel =
  | 'IN_APP'
  | 'SMS'
  | 'EMAIL';

// =========================================================
// RENT REMINDER MODELS
// =========================================================

export interface RentReminderCandidate {
  tenantId: number;
  tenantName: string;
  phoneNumber?: string | null;
  email?: string | null;
  leaseId: number;
  chargeId: number;
  dueDate: string;
  outstandingAmount: number;
  category: string;
}


export type ReceiptNotificationStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'SENT'
  | 'FAILED'
  | 'CANCELLED';

export interface TenantPaymentReceiptHistory {
  notificationId: number;
  paymentId: number;
  paymentReference: string;
  tenantName: string;
  recipientEmail: string;
  propertyName: string;
  unitNumber: string;
  amount: number;
  paymentMethod: 'MPESA' | 'BANK_TRANSFER' | 'CASH' | 'OTHER';
  paymentStatus: 'POSTED' | 'REVERSED';
  receiptStatus: ReceiptNotificationStatus;
  attemptCount: number;
  createdAt: string;
  lastAttemptAt: string | null;
  sentAt: string | null;
  nextAttemptAt: string | null;
  lastError: string | null;
}

export interface TenantPaymentReceiptHistoryPage {
  content: TenantPaymentReceiptHistory[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  first: boolean;
  last: boolean;
  empty: boolean;
}

export interface AutoGenerateReminderResult {
  created: number;
}

export interface EligibleTenantCount {
  count: number;
}

// =========================================================
// TENANT RECIPIENT
// =========================================================

export interface TenantRecipient {
  id: number;
  name: string;
  phoneNumber?: string | null;
  email?: string | null;
  propertyId?: number | null;
  propertyName?: string | null;
  unitId?: number | null;
  unitNumber?: string | null;
}

// =========================================================
// TENANT REMINDER RESPONSE
// =========================================================

export interface TenantReminder {
  id: number;

  maintenanceTaskId?: number | null;

  title: string;
  message: string;

  type: ReminderType;
  status: ReminderStatus;
  channel: ReminderChannel;

  tenantId?: number | null;
  tenantName?: string | null;
  tenantPhone?: string | null;
  tenantImageUrl?: string | null;

  propertyId?: number | null;
  propertyName?: string | null;

  unitId?: number | null;
  unitNumber?: string | null;

  amount?: number | null;
  dueDate: string;
  scheduledAt?: string | null;

  createdAt?: string;
  updatedAt?: string;

  lastAttemptAt?: string | null;
  attemptCount?: number;
  attempts?: number;

  assignedTo?: string | null;
  createdBy?: string | null;

  nextAttemptAt?: string | null;
  lastError?: string | null;
}

// =========================================================
// CREATE / UPDATE REMINDER PAYLOAD
// =========================================================

export interface CreateTenantReminderPayload {
  tenantId?: number | null;
  propertyId?: number | null;
  unitId?: number | null;

  maintenanceTaskId?: number | null;

  title: string;
  message: string;

  type: ReminderType;
  channel?: ReminderChannel;

  dueDate: string;
  scheduledAt?: string | null;

  amount?: number | null;
  idempotencyKey?: string;
}

export interface CreateMaintenanceReminderPayload {
  maintenanceTaskId: number;
  propertyId: number;
  unitId?: number | null;
  tenantId?: number | null;

  title: string;
  message: string;

  type: 'MAINTENANCE';
  channel: ReminderChannel;

  dueDate: string;
  scheduledAt?: string | null;
}

// =========================================================
// PREVENTIVE MAINTENANCE REMINDER PAYLOAD
// =========================================================

export type MaintenanceTaskReminderPayload = Omit<
  CreateTenantReminderPayload,
  'maintenanceTaskId' | 'type'
>;

// =========================================================
// CALENDAR EVENT PAYLOAD
// =========================================================

export interface CalendarEventPayload {
  tenantId?: number | null;
  propertyId?: number | null;
  unitId?: number | null;

  title: string;
  message: string;

  type: 'CALENDAR';
  channel: 'IN_APP';

  dueDate: string;
  scheduledAt?: string | null;

  amount?: number | null;
}

// =========================================================
// BULK REMINDER PAYLOAD
// =========================================================

export interface BulkTenantReminderPayload {
  tenantIds: number[];
  reminder: Omit<CreateTenantReminderPayload, 'tenantId'>;
}

// =========================================================
// SPRING PAGE RESPONSE
// =========================================================

export interface SpringPage<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  first: boolean;
  last: boolean;
  numberOfElements: number;
  empty: boolean;
}

// =========================================================
// DELIVERY REPORT FILTERS
// =========================================================

export interface TenantReminderDeliveryReportFilters {
  status?: ReminderStatus | null;
  channel?: ReminderChannel | null;
  type?: ReminderType | null;
  tenantId?: number | null;
  from?: string | null;
  to?: string | null;
  page?: number;
  size?: number;
}

// =========================================================
// DELIVERY REPORT RESPONSE
// Matches TenantReminderDeliveryReportResponse.java
// =========================================================

export interface TenantReminderDeliveryReport {
  id: number;

  tenantId?: number | null;
  tenantName?: string | null;

  // Tenant profile image URL returned by the backend.
  tenantImageUrl?: string | null;

  recipientEmail?: string | null;
  recipientPhone?: string | null;

  propertyId?: number | null;
  unitId?: number | null;

  title: string;
  message: string;

  type: ReminderType;
  status: ReminderStatus;
  channel: ReminderChannel;

  dueDate: string;
  amount?: number | null;

  scheduledAt?: string | null;

  attemptCount: number;
  lastAttemptAt?: string | null;
  nextAttemptAt?: string | null;

  lastError?: string | null;

  createdBy?: string | null;
  assignedTo?: string | null;

  createdAt?: string;
  updatedAt?: string;
}

// =========================================================
// DELIVERY REPORT SUMMARY
// Matches DeliveryReportSummary record in Java
// =========================================================

export interface TenantReminderDeliveryReportSummary {
  total: number;
  pending: number;
  scheduled: number;
  processing: number;
  sent: number;
  delivered: number;
  failed: number;
  cancelled: number;
  followedUp: number;
}

// =========================================================
// TENANT REMINDERS SERVICE
// =========================================================

@Injectable({
  providedIn: 'root'
})
export class TenantRemindersService {

  private readonly apiUrl =
    `${environment.apiUrl}/tenant/reminders`;

  private readonly residentsApiUrl =
    `${environment.apiUrl}/tenant/residents`;

  constructor(
    private readonly http: HttpClient
  ) {}

  // =======================================================
  // LIST REMINDERS
  // =======================================================

  list(
    page = 0,
    size = 10
  ): Observable<SpringPage<TenantReminder>> {

    const params = new HttpParams()
      .set('page', String(Math.max(0, page)))
      .set('size', String(Math.min(100, Math.max(1, size))));

    return this.http
      .get<SpringPage<TenantReminder>>(this.apiUrl, { params })
      .pipe(catchError(error => this.handleError(error)));
  }

  // =======================================================
  // GET ONE REMINDER
  // =======================================================

  get(id: number): Observable<TenantReminder> {

    return this.http
      .get<TenantReminder>(`${this.apiUrl}/${id}`)
      .pipe(catchError(error => this.handleError(error)));
  }

  // =======================================================
  // CREATE GENERAL REMINDER
  // =======================================================

  create(
    payload: CreateTenantReminderPayload
  ): Observable<TenantReminder> {

    return this.http
      .post<TenantReminder>(this.apiUrl, payload)
      .pipe(catchError(error => this.handleError(error)));
  }

  // =======================================================
  // CREATE REMINDER LINKED TO PREVENTIVE MAINTENANCE
  // =======================================================

  createMaintenanceReminder(
    payload: CreateMaintenanceReminderPayload
  ): Observable<TenantReminder> {

    const request: CreateTenantReminderPayload = {
      maintenanceTaskId: payload.maintenanceTaskId,
      propertyId: payload.propertyId,
      unitId: payload.unitId ?? null,
      tenantId: payload.tenantId ?? null,

      title: payload.title.trim(),
      message: payload.message.trim(),

      type: 'MAINTENANCE',
      channel: payload.channel,

      dueDate: payload.dueDate,
      scheduledAt: payload.scheduledAt || null
    };

    return this.create(request);
  }

  // =======================================================
  // SCHEDULE PREVENTIVE MAINTENANCE REMINDER
  // =======================================================

  scheduleMaintenanceTaskReminder(
    maintenanceTaskId: number,
    payload: MaintenanceTaskReminderPayload
  ): Observable<TenantReminder> {

    if (
      !Number.isInteger(maintenanceTaskId) ||
      maintenanceTaskId <= 0
    ) {
      return throwError(
        () => new Error(
          'A valid preventive maintenance task ID is required.'
        )
      );
    }

    const reminderPayload: CreateTenantReminderPayload = {
      ...payload,
      maintenanceTaskId,
      type: 'MAINTENANCE'
    };

    return this.create(reminderPayload);
  }

  // =======================================================
  // SEARCH TENANT RECIPIENTS
  // =======================================================

  searchRecipients(
    query: string
  ): Observable<TenantRecipient[]> {

    const params = new HttpParams()
      .set('q', query.trim());

    return this.http
      .get<TenantRecipient[]>(
        `${this.residentsApiUrl}/eligible`,
        { params }
      )
      .pipe(catchError(error => this.handleError(error)));
  }

  // =======================================================
  // CREATE BULK REMINDERS
  // =======================================================

  createBulk(
    payload: BulkTenantReminderPayload
  ): Observable<TenantReminder[]> {

    if (
      !payload.tenantIds ||
      payload.tenantIds.length === 0
    ) {
      return throwError(
        () => new Error('Select at least one tenant.')
      );
    }

    if (payload.tenantIds.length > 500) {
      return throwError(
        () => new Error(
          'You cannot create more than 500 reminders in one request.'
        )
      );
    }

    const uniqueTenantIds = [...new Set(payload.tenantIds)];

    const request: BulkTenantReminderPayload = {
      tenantIds: uniqueTenantIds,
      reminder: payload.reminder
    };

    return this.http
      .post<TenantReminder[]>(
        `${this.apiUrl}/bulk`,
        request
      )
      .pipe(catchError(error => this.handleError(error)));
  }

  // =======================================================
  // ELIGIBLE RENT RECIPIENTS
  // =======================================================

  getEligibleRentRecipients(
    category: RentReminderCategory = 'ALL',
    daysAhead = 7
  ): Observable<RentReminderCandidate[]> {

    const params = new HttpParams()
      .set('category', category)
      .set('daysAhead', String(daysAhead));

    return this.http
      .get<RentReminderCandidate[]>(
        `${this.apiUrl}/eligible`,
        { params }
      )
      .pipe(catchError(error => this.handleError(error)));
  }

  // =======================================================
  // ELIGIBLE RENT RECIPIENT COUNT
  // =======================================================

  getEligibleRentRecipientCount(
    category: RentReminderCategory = 'ALL',
    daysAhead = 7
  ): Observable<EligibleTenantCount> {

    const params = new HttpParams()
      .set('category', category)
      .set('daysAhead', String(daysAhead));

    return this.http
      .get<EligibleTenantCount>(
        `${this.apiUrl}/eligible-count`,
        { params }
      )
      .pipe(catchError(error => this.handleError(error)));
  }

  // =======================================================
  // GENERATE RENT REMINDERS AUTOMATICALLY
  // =======================================================

  generateRentReminders(
    category: RentReminderCategory = 'ALL',
    daysAhead = 7,
    channel: ReminderChannel = 'IN_APP'
  ): Observable<AutoGenerateReminderResult> {

    const params = new HttpParams()
      .set('category', category)
      .set('daysAhead', String(daysAhead))
      .set('channel', channel);

    return this.http
      .post<AutoGenerateReminderResult>(
        `${this.apiUrl}/auto-generate`,
        {},
        { params }
      )
      .pipe(catchError(error => this.handleError(error)));
  }

  // =======================================================
  // DELIVERY REPORTS
  // =======================================================

  getDeliveryReports(
    filters: TenantReminderDeliveryReportFilters = {}
  ): Observable<SpringPage<TenantReminderDeliveryReport>> {

    let params = new HttpParams()
      .set('page', String(Math.max(0, filters.page ?? 0)))
      .set('size', String(
        Math.min(100, Math.max(1, filters.size ?? 20))
      ));

    if (filters.status) {
      params = params.set('status', filters.status);
    }

    if (filters.channel) {
      params = params.set('channel', filters.channel);
    }

    if (filters.type) {
      params = params.set('type', filters.type);
    }

    if (filters.tenantId != null) {
      params = params.set('tenantId', String(filters.tenantId));
    }

    if (filters.from) {
      params = params.set('from', filters.from);
    }

    if (filters.to) {
      params = params.set('to', filters.to);
    }

    return this.http
      .get<SpringPage<TenantReminderDeliveryReport>>(
        `${this.apiUrl}/delivery-reports`,
        { params }
      )
      .pipe(catchError(error => this.handleError(error)));
  }

  // =======================================================
  // DELIVERY REPORT SUMMARY
  // =======================================================

  getDeliveryReportSummary(
    filters: Pick<
      TenantReminderDeliveryReportFilters,
      'tenantId' | 'from' | 'to'
    > = {}
  ): Observable<TenantReminderDeliveryReportSummary> {

    let params = new HttpParams();

    if (filters.tenantId != null) {
      params = params.set('tenantId', String(filters.tenantId));
    }

    if (filters.from) {
      params = params.set('from', filters.from);
    }

    if (filters.to) {
      params = params.set('to', filters.to);
    }

    return this.http
      .get<TenantReminderDeliveryReportSummary>(
        `${this.apiUrl}/delivery-reports/summary`,
        { params }
      )
      .pipe(catchError(error => this.handleError(error)));
  }

  // =======================================================
  // CANCEL REMINDER
  // =======================================================

  cancel(id: number): Observable<TenantReminder> {

    return this.http
      .post<TenantReminder>(
        `${this.apiUrl}/${id}/cancel`,
        {}
      )
      .pipe(catchError(error => this.handleError(error)));
  }

  // =======================================================
  // MARK REMINDER AS FOLLOWED UP
  // =======================================================

  markFollowedUp(id: number): Observable<TenantReminder> {

    return this.http
      .post<TenantReminder>(
        `${this.apiUrl}/${id}/follow-up`,
        {}
      )
      .pipe(catchError(error => this.handleError(error)));
  }

  // =======================================================
  // RETRY FAILED REMINDER
  // =======================================================

  retry(id: number): Observable<TenantReminder> {

    return this.http
      .post<TenantReminder>(
        `${this.apiUrl}/${id}/retry`,
        {}
      )
      .pipe(catchError(error => this.handleError(error)));
  }

  // =======================================================
  // LOAD CALENDAR EVENTS
  // =======================================================

  getCalendarEvents(
    from: string,
    to: string
  ): Observable<TenantReminder[]> {

    const params = new HttpParams()
      .set('from', from)
      .set('to', to);

    return this.http
      .get<TenantReminder[]>(
        `${this.apiUrl}/calendar`,
        { params }
      )
      .pipe(catchError(error => this.handleError(error)));
  }

  // =======================================================
  // CREATE CALENDAR EVENT
  // =======================================================

  createCalendarEvent(
    payload: CalendarEventPayload
  ): Observable<TenantReminder> {

    const eventPayload: CalendarEventPayload = {
      ...payload,
      type: 'CALENDAR',
      channel: 'IN_APP'
    };

    return this.http
      .post<TenantReminder>(
        this.apiUrl,
        eventPayload
      )
      .pipe(catchError(error => this.handleError(error)));
  }

  // =======================================================
  // UPDATE CALENDAR EVENT
  // =======================================================

  updateCalendarEvent(
    id: number,
    payload: CalendarEventPayload
  ): Observable<TenantReminder> {

    const eventPayload: CalendarEventPayload = {
      ...payload,
      type: 'CALENDAR',
      channel: 'IN_APP'
    };

    return this.http
      .put<TenantReminder>(
        `${this.apiUrl}/${id}`,
        eventPayload
      )
      .pipe(catchError(error => this.handleError(error)));
  }

  // =======================================================
  // CENTRAL ERROR HANDLER
  // =======================================================

  private handleError(
    error: HttpErrorResponse
  ): Observable<never> {

    let message =
      'The reminder request failed. Please try again.';

    const body = error?.error;

    if (error.status === 0) {

      message =
        'Cannot reach the server. Check that the backend is running and the API URL is correct.';

    } else if (error.status === 401) {

      message =
        'Your session has expired. Please sign in again.';

    } else if (error.status === 403) {

      message =
        'You do not have permission to perform this action.';

    } else if (error.status === 404) {

      message =
        body?.message ||
        body?.detail ||
        (typeof body === 'string' ? body : '') ||
        'The requested API endpoint or record was not found.';

    } else if (error.status === 400) {

      if (typeof body === 'string') {

        message = body;

      } else if (
        body?.errors &&
        Array.isArray(body.errors)
      ) {

        message = body.errors
          .map((item: any) => {

            if (typeof item === 'string') {
              return item;
            }

            const field = item.field || item.property || '';

            const detail =
              item.defaultMessage ||
              item.message ||
              item.error ||
              '';

            return field
              ? `${field}: ${detail}`
              : detail;
          })
          .filter(Boolean)
          .join('; ');

      } else {

        message =
          body?.message ||
          body?.detail ||
          body?.title ||
          body?.error ||
          'The backend rejected the submitted data.';

        if (
          body?.fieldErrors &&
          typeof body.fieldErrors === 'object'
        ) {

          const details = Object.entries(body.fieldErrors)
            .map(([field, detail]) => `${field}: ${detail}`)
            .join('; ');

          if (details) {
            message += ` (${details})`;
          }
        }
      }

    } else if (error.status === 409) {

      message =
        body?.message ||
        'This action conflicts with an existing record.';

    } else if (error.status >= 500) {

      message =
        body?.message ||
        body?.detail ||
        'The server encountered an error while processing the request.';

    } else if (body?.message) {

      message = body.message;
    }

    return throwError(() => new Error(message));
  }



  getReceiptHistory(filters: {
  status?: ReceiptNotificationStatus | '';
  tenantId?: number | null;
  paymentReference?: string;
  from?: string;
  to?: string;
  page?: number;
  size?: number;
} = {}): Observable<TenantPaymentReceiptHistoryPage> {

  let params = new HttpParams()
    .set('page', String(filters.page ?? 0))
    .set('size', String(filters.size ?? 10));

  if (filters.status) {
    params = params.set('status', filters.status);
  }

  if (filters.tenantId != null) {
    params = params.set('tenantId', String(filters.tenantId));
  }

  if (filters.paymentReference?.trim()) {
    params = params.set('paymentReference', filters.paymentReference.trim());
  }

  if (filters.from) {
    params = params.set('from', filters.from);
  }

  if (filters.to) {
    params = params.set('to', filters.to);
  }

  return this.http.get<TenantPaymentReceiptHistoryPage>(
    `${environment.apiUrl}/tenant/rent/receipt-history`,
    { params }
  ).pipe(
    catchError(this.handleError)
  );
}

}
