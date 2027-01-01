
import {
  Component,
  OnInit,
  OnDestroy,
  ChangeDetectionStrategy
} from '@angular/core';

import { HttpErrorResponse } from '@angular/common/http';

import {
  Subject,
  forkJoin,
  of,
  Observable,
  interval
} from 'rxjs';

import {
  catchError,
  finalize,
  takeUntil
} from 'rxjs/operators';

import {
  TenantRemindersService,
  TenantReminder,
  ReminderChannel,
  ReminderStatus,
  ReminderType,
  RentReminderCategory,
  RentReminderCandidate,
  SpringPage,
  CreateTenantReminderPayload,
  BulkTenantReminderPayload,
  TenantReminderDeliveryReport,
  TenantReminderDeliveryReportSummary,
  TenantReminderDeliveryReportFilters,
  ReceiptNotificationStatus,
  TenantPaymentReceiptHistory,
  TenantPaymentReceiptHistoryPage
} from '../services/tenant-reminders.service';

type ReminderRecord =
  | TenantReminder
  | TenantReminderDeliveryReport;

@Component({
  selector: 'app-tenant-reminders',
  templateUrl: './tenant-reminders.component.html',
  styleUrls: ['./tenant-reminders.component.css'],
  changeDetection: ChangeDetectionStrategy.Default,
  standalone: false
})
export class TenantRemindersComponent implements OnInit, OnDestroy {

  readonly Math = Math;

  private readonly destroy$ = new Subject<void>();

  private destroyed = false;

  /**
   * Request versions prevent stale HTTP responses from
   * overwriting newer data.
   */
  private dashboardRequestVersion = 0;
  private previewRequestVersion = 0;
  private reportRequestVersion = 0;

  /**
   * Automatic delivery report refresh interval.
   */
  private readonly reportAutoRefreshIntervalMs = 10000;

  /**
   * Prevent overlapping automatic refresh requests.
   */
  private reportRequestInFlight = false;

  // =====================================================
  // REMINDER DATA
  // =====================================================

  reminders: TenantReminder[] = [];

  candidates: RentReminderCandidate[] = [];

  loading = false;
  previewLoading = false;
  generating = false;

  actionId: number | null = null;

  errorMessage = '';
  successMessage = '';


  showAutomationPreview = false;

  // =====================================================
  // REMINDER GENERATION SETTINGS
  // =====================================================

  category: RentReminderCategory = 'ALL';

  daysAhead = 7;

  channel: ReminderChannel = 'IN_APP';

  // =====================================================
  // REMINDER TABLE FILTERS
  // =====================================================

  searchTerm = '';

  statusFilter: ReminderStatus | 'ALL' = 'ALL';

  page = 0;

  pageSize = 10;

  totalElements = 0;

  totalPages = 0;

  eligibleCount = 0;

  // =====================================================
  // DELIVERY REPORT DATA
  // =====================================================

  reports: TenantReminderDeliveryReport[] = [];

  reportSummary: TenantReminderDeliveryReportSummary = {
    total: 0,
    pending: 0,
    scheduled: 0,
    processing: 0,
    sent: 0,
    delivered: 0,
    failed: 0,
    cancelled: 0,
    followedUp: 0
  };

  reportLoading = false;

  reportRefreshing = false;

  reportPage = 0;

  reportPageSize = 20;

  reportTotalElements = 0;

  reportTotalPages = 0;

  reportStatus: ReminderStatus | '' = '';

  reportChannel: ReminderChannel | '' = '';

  reportType: ReminderType | '' = '';

  reportTenantId: number | null = null;

  reportFrom = '';

  reportTo = '';


    // =====================================================
  // RENT RECEIPT EMAIL HISTORY
  // =====================================================

  receiptHistory: TenantPaymentReceiptHistory[] = [];

  receiptLoading = false;

  receiptRefreshing = false;

  receiptRequestInFlight = false;

  private receiptRequestVersion = 0;

  receiptPage = 0;

  receiptPageSize = 10;

  receiptTotalElements = 0;

  receiptTotalPages = 0;

  receiptStatus: ReceiptNotificationStatus | '' = '';

  receiptTenantId: number | null = null;

  receiptPaymentReference = '';

  receiptFrom = '';

  receiptTo = '';

  readonly receiptStatuses: ReceiptNotificationStatus[] = [
    'PENDING',
    'PROCESSING',
    'SENT',
    'FAILED',
    'CANCELLED'
  ];

  // =====================================================
  // REMINDER DETAILS
  // =====================================================

  selectedReminder: TenantReminder | null = null;

  activeCommunicationTab: 'records' | 'receipts' = 'records';

  // =====================================================
  // CATEGORIES
  // =====================================================

  readonly categories: {
    value: RentReminderCategory;
    label: string;
    description: string;
  }[] = [
    {
      value: 'ALL',
      label: 'All eligible rent',
      description: 'All qualifying rent charges in the selected window.'
    },
    {
      value: 'DUE_SOON',
      label: 'Due soon',
      description: 'Upcoming rent due dates.'
    },
    {
      value: 'DUE_TODAY',
      label: 'Due today',
      description: 'Rent charges due today.'
    },
    {
      value: 'OVERDUE',
      label: 'Overdue',
      description: 'Outstanding rent past its due date.'
    }
  ];

  readonly channels: {
    value: ReminderChannel;
    label: string;
  }[] = [
    {
      value: 'IN_APP',
      label: 'In-app notification'
    },
    {
      value: 'EMAIL',
      label: 'Email'
    },
    {
      value: 'SMS',
      label: 'SMS'
    }
  ];

  readonly reminderStatuses: ReminderStatus[] = [
    'PENDING',
    'SCHEDULED',
    'PROCESSING',
    'SENT',
    'DELIVERED',
    'FAILED',
    'CANCELLED',
    'FOLLOWED_UP'
  ];

  readonly reminderTypes: ReminderType[] = [
    'RENT_DUE',
    'RENT_OVERDUE',
    'LEASE_EXPIRY',
    'MAINTENANCE',
    'DOCUMENT',
    'FOLLOW_UP',
    'CALENDAR'
  ];

  constructor(
    private readonly remindersService: TenantRemindersService
  ) {}

  // =====================================================
  // LIFECYCLE
  // =====================================================

ngOnInit(): void {

  this.loadDashboard();

  this.loadDeliveryReports();

   this.loadReceiptHistory();

  this.startAutomaticReportRefresh();
}

  ngOnDestroy(): void {

    this.destroyed = true;

    this.destroy$.next();

    this.destroy$.complete();
  }

  // =====================================================
  // AUTOMATIC DELIVERY REPORT REFRESH
  // =====================================================

  private startAutomaticReportRefresh(): void {

    interval(this.reportAutoRefreshIntervalMs)
      .pipe(
        takeUntil(this.destroy$)
      )
.subscribe(() => {

  if (this.destroyed) {
    return;
  }

  if (!this.reportRequestInFlight) {
    this.loadDeliveryReports(true);
  }

  if (!this.receiptRequestInFlight) {
    this.loadReceiptHistory(true);
  }

});
  }

  // =====================================================
  // REFRESH AFTER REMINDER ACTION
  // =====================================================

  private refreshAfterReminderAction(): void {

    this.page = 0;

    this.reportPage = 0;

    this.loadDashboard();

    this.loadDeliveryReports();
  }

  // =====================================================
  // FILTERED REMINDERS
  // =====================================================

  get filteredReminders(): TenantReminder[] {

    const term = this.searchTerm.trim().toLowerCase();

    return this.reminders.filter(reminder => {

      const matchesStatus =
        this.statusFilter === 'ALL' ||
        reminder.status === this.statusFilter;

      const searchable = [
        reminder.title,
        reminder.message,
        reminder.tenantName,
        reminder.tenantPhone,
        reminder.type,
        reminder.channel,
        reminder.status
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return matchesStatus &&
        (!term || searchable.includes(term));

    });
  }

  // =====================================================
  // DASHBOARD COUNTS
  // =====================================================

  get pendingCount(): number {

    return this.reminders.filter(reminder =>
      reminder.status === 'PENDING' ||
      reminder.status === 'SCHEDULED'
    ).length;
  }

  get processingCount(): number {

    return this.reminders.filter(reminder =>
      reminder.status === 'PROCESSING'
    ).length;
  }

  get sentCount(): number {

    return this.reminders.filter(reminder =>
      reminder.status === 'SENT' ||
      reminder.status === 'DELIVERED'
    ).length;
  }

  get failedCount(): number {

    return this.reminders.filter(reminder =>
      reminder.status === 'FAILED'
    ).length;
  }

  get overdueCandidatesCount(): number {

    return this.candidates.filter(candidate =>
      candidate.category === 'OVERDUE'
    ).length;
  }

  get candidateOutstandingTotal(): number {

    return this.candidates.reduce(
      (sum, candidate) =>
        sum + Number(candidate.outstandingAmount || 0),
      0
    );
  }

  get deliverySuccessRate(): number {

    const completed =
      this.reportSummary.sent +
      this.reportSummary.delivered;

    const total =
      completed +
      this.reportSummary.failed;

    if (total === 0) {
      return 0;
    }

    return Math.round((completed / total) * 100);
  }

  // =====================================================
  // LOAD MAIN DASHBOARD
  // =====================================================

  loadDashboard(): void {

    const requestVersion =
      ++this.dashboardRequestVersion;

    this.loading = true;

    forkJoin({

      reminders: this.remindersService.list(
        this.page,
        this.pageSize
      ),

      count: this.remindersService
        .getEligibleRentRecipientCount(
          this.category,
          this.daysAhead
        )
        .pipe(
          catchError(() => of({ count: 0 }))
        )

    })
      .pipe(

        takeUntil(this.destroy$),

        finalize(() => {

          if (
            requestVersion === this.dashboardRequestVersion
          ) {
            this.loading = false;
          }

        })

      )
      .subscribe({

        next: ({ reminders, count }) => {

          if (
            requestVersion !== this.dashboardRequestVersion
          ) {
            return;
          }

          this.applyPage(reminders);

          this.eligibleCount = count?.count ?? 0;

        },

        error: error => {

          if (
            requestVersion !== this.dashboardRequestVersion
          ) {
            return;
          }

          this.errorMessage = this.messageOf(
            error,
            'Unable to load reminder records. Please try again.'
          );

        }

      });
  }

refresh(): void {

  this.errorMessage = '';
  this.successMessage = '';

  this.loadDashboard();

  this.loadDeliveryReports();

    this.loadReceiptHistory();


  // Refresh candidates only when the preview modal is open.
  if (this.showAutomationPreview) {
    this.previewEligible();
  }
}
  // =====================================================
  // LOAD ELIGIBLE TENANTS
  // =====================================================

  previewEligible(): void {

    const requestVersion =
      ++this.previewRequestVersion;

    this.previewLoading = true;

    this.remindersService
      .getEligibleRentRecipients(
        this.category,
        this.daysAhead
      )
      .pipe(

        takeUntil(this.destroy$),

        finalize(() => {

          if (
            requestVersion === this.previewRequestVersion
          ) {
            this.previewLoading = false;
          }

        })

      )
      .subscribe({

        next: candidates => {

          if (
            requestVersion !== this.previewRequestVersion
          ) {
            return;
          }

          this.candidates = candidates ?? [];

          this.eligibleCount = new Set(
            this.candidates.map(candidate => candidate.tenantId)
          ).size;

        },

        error: error => {

          if (
            requestVersion !== this.previewRequestVersion
          ) {
            return;
          }

          this.errorMessage = this.messageOf(
            error,
            'Unable to load eligible tenants.'
          );

        }

      });
  }


  // =====================================================
// OPEN AUTOMATION PREVIEW MODAL
// =====================================================

openAutomationPreview(): void {

  if (this.generating) {
    return;
  }

  this.showAutomationPreview = true;

  this.errorMessage = '';
  this.successMessage = '';

  // Load eligible rent charges only when Preview is clicked.
  this.previewEligible();
}

// =====================================================
// CLOSE AUTOMATION PREVIEW MODAL
// =====================================================

closeAutomationPreview(): void {

  // Prevent closing while reminders are being generated.
  if (this.generating) {
    return;
  }

  this.showAutomationPreview = false;
}

  // =====================================================
  // CHANGE REMINDER GENERATION CRITERIA
  // =====================================================

  onCriteriaChange(): void {

    this.daysAhead = Math.min(
      365,
      Math.max(0, Number(this.daysAhead) || 0)
    );

    this.page = 0;

    this.successMessage = '';

    this.errorMessage = '';

    this.previewEligible();

    this.loadDashboard();
  }

  // =====================================================
  // GENERATE AUTOMATIC RENT REMINDERS
  // =====================================================

  generateAutomatically(): void {

    if (this.generating) {
      return;
    }

    this.errorMessage = '';

    this.successMessage = '';

    this.generating = true;

    this.remindersService
      .generateRentReminders(
        this.category,
        this.daysAhead,
        this.channel
      )
      .pipe(

        takeUntil(this.destroy$),

        finalize(() => {
          this.generating = false;
        })

      )
      .subscribe({

        next: result => {

          const created = Number(result?.created ?? 0);

          this.successMessage =
            created === 0
              ? 'No new reminders were created. Eligible reminders may already exist.'
              : `${created} rent reminder${created === 1 ? '' : 's'} created successfully. Delivery will be handled by the configured background worker.`;

          this.page = 0;

          this.reportPage = 0;

          this.previewEligible();

          this.loadDashboard();

          this.loadDeliveryReports();

        },

        error: error => {

          this.errorMessage = this.messageOf(
            error,
            'Automatic reminder generation failed.'
          );

        }

      });
  }

  // =====================================================
  // CREATE INDIVIDUAL REMINDER
  // =====================================================

  createReminder(
    payload: CreateTenantReminderPayload
  ): void {

    if (this.generating) {
      return;
    }

    this.generating = true;

    this.errorMessage = '';

    this.successMessage = '';

    this.remindersService
      .create(payload)
      .pipe(

        takeUntil(this.destroy$),

        finalize(() => {
          this.generating = false;
        })

      )
      .subscribe({

        next: () => {

          this.successMessage =
            'Reminder created successfully. It will be processed according to its delivery schedule.';

          this.page = 0;

          this.refreshAfterReminderAction();

        },

        error: error => {

          this.errorMessage = this.messageOf(
            error,
            'Unable to create the reminder.'
          );

        }

      });
  }

  // =====================================================
  // CREATE BULK REMINDERS
  // =====================================================

  createBulkReminders(
    payload: BulkTenantReminderPayload
  ): void {

    if (this.generating) {
      return;
    }

    this.generating = true;

    this.errorMessage = '';

    this.successMessage = '';

    this.remindersService
      .createBulk(payload)
      .pipe(

        takeUntil(this.destroy$),

        finalize(() => {
          this.generating = false;
        })

      )
      .subscribe({

        next: reminders => {

          const created = reminders?.length ?? 0;

          this.successMessage =
            `${created} individual tenant reminder${created === 1 ? '' : 's'} created successfully.`;

          this.page = 0;

          this.refreshAfterReminderAction();

        },

        error: error => {

          this.errorMessage = this.messageOf(
            error,
            'Bulk reminder creation failed.'
          );

        }

      });
  }

  // =====================================================
  // CANCEL REMINDER
  // Accepts normal reminders and delivery reports.
  // =====================================================

  cancelReminder(reminder: ReminderRecord): void {

    if (this.actionId !== null) {
      return;
    }

    if (
      !confirm(`Cancel reminder "${reminder.title}"?`)
    ) {
      return;
    }

    this.runAction(
      reminder.id,
      () => this.remindersService.cancel(reminder.id),
      'Reminder cancelled successfully.'
    );
  }

  // =====================================================
  // MARK REMINDER AS FOLLOWED UP
  // =====================================================

  markFollowedUp(reminder: ReminderRecord): void {

    if (this.actionId !== null) {
      return;
    }

    this.runAction(
      reminder.id,
      () => this.remindersService.markFollowedUp(reminder.id),
      'Reminder marked as followed up.'
    );
  }

  // =====================================================
  // RETRY FAILED REMINDER
  // =====================================================

  retryReminder(reminder: ReminderRecord): void {

    if (this.actionId !== null) {
      return;
    }

    if (reminder.status !== 'FAILED') {

      this.errorMessage =
        'Only failed reminders can be manually retried.';

      return;
    }

    if (
      !confirm(
        `Request another delivery attempt for "${reminder.title}"?`
      )
    ) {
      return;
    }

    this.runAction(
      reminder.id,
      () => this.remindersService.retry(reminder.id),
      'Reminder retry requested successfully.'
    );
  }

  // =====================================================
  // LOAD DELIVERY REPORTS
  // =====================================================

  loadDeliveryReports(autoRefresh = false): void {

    if (this.destroyed) {
      return;
    }

    /**
     * Do not start another automatic request while one
     * is already running.
     */
    if (
      autoRefresh &&
      this.reportRequestInFlight
    ) {
      return;
    }

    const requestVersion =
      ++this.reportRequestVersion;

    this.reportRequestInFlight = true;

    /**
     * Never hide existing records during background refresh.
     */
    this.reportLoading =
      this.reports.length === 0 && !autoRefresh;

    this.reportRefreshing = autoRefresh;

    const filters: TenantReminderDeliveryReportFilters = {

      status: this.reportStatus || null,

      channel: this.reportChannel || null,

      type: this.reportType || null,

      tenantId: this.reportTenantId,

      from: this.reportFrom || null,

      to: this.reportTo || null,

      page: this.reportPage,

      size: this.reportPageSize

    };

    forkJoin({

      reports: this.remindersService.getDeliveryReports(filters),

      summary: this.remindersService.getDeliveryReportSummary({

        tenantId: this.reportTenantId,

        from: this.reportFrom || null,

        to: this.reportTo || null

      })

    })
      .pipe(

        takeUntil(this.destroy$),

        finalize(() => {

          if (
            requestVersion === this.reportRequestVersion
          ) {

            this.reportRequestInFlight = false;

            this.reportLoading = false;

            this.reportRefreshing = false;

          }

        })

      )
      .subscribe({

        next: ({ reports, summary }) => {

          if (
            requestVersion !== this.reportRequestVersion
          ) {
            return;
          }

          const incomingReports =
            reports?.content ?? [];

          if (autoRefresh) {

            /**
             * Preserve existing records while updating
             * matching records with the newest server data.
             */
            const existingById = new Map<
              number,
              TenantReminderDeliveryReport
            >(
              this.reports.map(report => [
                report.id,
                report
              ])
            );

            const updatedReports = incomingReports.map(report => ({
              ...existingById.get(report.id),
              ...report
            }));

            const incomingIds = new Set(
              incomingReports.map(report => report.id)
            );

            const recordsNotReturned = this.reports.filter(
              report => !incomingIds.has(report.id)
            );

            /**
             * Keep the newest response records first,
             * followed by previously displayed records.
             */
            this.reports = [
              ...updatedReports,
              ...recordsNotReturned
            ].slice(0, this.reportPageSize);

          } else {

            /**
             * Manual refresh, filters and pagination use
             * the server response as the authoritative page.
             */
            this.reports = incomingReports;

          }

          this.reportTotalElements =
            reports?.totalElements ?? 0;

          this.reportTotalPages =
            reports?.totalPages ?? 0;

          if (summary) {
            this.reportSummary = summary;
          }

        },

        error: error => {

          if (
            requestVersion !== this.reportRequestVersion
          ) {
            return;
          }

          /**
           * Do not clear existing reports on an error.
           * Also avoid showing repeated error messages
           * for silent background refresh failures.
           */
          if (!autoRefresh) {

            this.errorMessage = this.messageOf(
              error,
              'Unable to load delivery reports. Existing records are still displayed.'
            );

          }

        }

      });
  }


  // PAYMENT STATUS STYLING
// =====================================================

paymentStatusClass(status: 'POSTED' | 'REVERSED'): string {

  return status === 'POSTED'
    ? 'status-success'
    : 'status-danger';
}


    // =====================================================
  // LOAD RENT RECEIPT EMAIL HISTORY
  // =====================================================

  loadReceiptHistory(autoRefresh = false): void {

    if (this.destroyed) {
      return;
    }

    if (
      autoRefresh &&
      this.receiptRequestInFlight
    ) {
      return;
    }

    const requestVersion =
      ++this.receiptRequestVersion;

    this.receiptRequestInFlight = true;

    this.receiptLoading =
      this.receiptHistory.length === 0 && !autoRefresh;

    this.receiptRefreshing = autoRefresh;

    this.remindersService.getReceiptHistory({

      status: this.receiptStatus,

      tenantId: this.receiptTenantId,

      paymentReference: this.receiptPaymentReference,

      from: this.receiptFrom,

      to: this.receiptTo,

      page: this.receiptPage,

      size: this.receiptPageSize

    })
      .pipe(

        takeUntil(this.destroy$),

        finalize(() => {

          if (
            requestVersion === this.receiptRequestVersion
          ) {

            this.receiptRequestInFlight = false;

            this.receiptLoading = false;

            this.receiptRefreshing = false;

          }

        })

      )
      .subscribe({

        next: (response: TenantPaymentReceiptHistoryPage) => {

          if (
            requestVersion !== this.receiptRequestVersion
          ) {
            return;
          }

          this.receiptHistory =
            response?.content ?? [];

          this.receiptTotalElements =
            response?.totalElements ?? 0;

          this.receiptTotalPages =
            response?.totalPages ?? 0;

        },

        error: error => {

          if (
            requestVersion !== this.receiptRequestVersion
          ) {
            return;
          }

          if (!autoRefresh) {

            this.errorMessage = this.messageOf(
              error,
              'Unable to load rent receipt email history.'
            );

          }

        }

      });
  }


  // =====================================================
  // APPLY RECEIPT HISTORY FILTERS
  // =====================================================

  onReceiptFiltersChange(): void {

    if (
      this.receiptFrom &&
      this.receiptTo &&
      this.receiptFrom > this.receiptTo
    ) {

      this.errorMessage =
        'Receipt start date cannot be after the end date.';

      return;
    }

    if (
      this.receiptTenantId !== null &&
      (
        !Number.isInteger(this.receiptTenantId) ||
        this.receiptTenantId <= 0
      )
    ) {

      this.errorMessage =
        'Enter a valid tenant ID.';

      return;
    }

    this.errorMessage = '';

    this.receiptPage = 0;

    this.loadReceiptHistory();
  }

  // =====================================================
  // CLEAR RECEIPT HISTORY FILTERS
  // =====================================================

  clearReceiptFilters(): void {

    this.receiptStatus = '';

    this.receiptTenantId = null;

    this.receiptPaymentReference = '';

    this.receiptFrom = '';

    this.receiptTo = '';

    this.receiptPage = 0;

    this.errorMessage = '';

    this.loadReceiptHistory();
  }

  // =====================================================
  // RECEIPT HISTORY PAGINATION
  // =====================================================

  changeReceiptPage(nextPage: number): void {

    if (
      nextPage < 0 ||
      (
        this.receiptTotalPages > 0 &&
        nextPage >= this.receiptTotalPages
      )
    ) {
      return;
    }

    this.receiptPage = nextPage;

    this.loadReceiptHistory();
  }

  changeReceiptPageSize(size: number): void {

    this.receiptPageSize = Math.min(
      100,
      Math.max(1, Number(size) || 10)
    );

    this.receiptPage = 0;

    this.loadReceiptHistory();
  }

    // =====================================================
  // RECEIPT STATUS STYLING
  // =====================================================

  receiptStatusClass(status: ReceiptNotificationStatus): string {

    switch (status) {

      case 'SENT':
        return 'status-success';

      case 'FAILED':
        return 'status-danger';

      case 'PROCESSING':
        return 'status-info';

      case 'CANCELLED':
        return 'status-muted';

      case 'PENDING':
      default:
        return 'status-warning';

    }
  }

    // =====================================================
  // TRACK RECEIPT HISTORY
  // =====================================================

  trackByReceiptId(
    index: number,
    receipt: TenantPaymentReceiptHistory
  ): number {

    return receipt.notificationId;
  }


  // =====================================================
  // APPLY DELIVERY REPORT FILTERS
  // =====================================================

  onReportFiltersChange(): void {

    if (
      this.reportFrom &&
      this.reportTo &&
      this.reportFrom > this.reportTo
    ) {

      this.errorMessage =
        'Report start date cannot be after the end date.';

      return;
    }

    if (
      this.reportTenantId !== null &&
      (
        !Number.isInteger(this.reportTenantId) ||
        this.reportTenantId <= 0
      )
    ) {

      this.errorMessage =
        'Enter a valid tenant ID.';

      return;
    }

    this.errorMessage = '';

    this.reportPage = 0;

    this.loadDeliveryReports();
  }

  // =====================================================
  // CLEAR DELIVERY REPORT FILTERS
  // =====================================================

  clearReportFilters(): void {

    this.reportStatus = '';

    this.reportChannel = '';

    this.reportType = '';

    this.reportTenantId = null;

    this.reportFrom = '';

    this.reportTo = '';

    this.reportPage = 0;

    this.errorMessage = '';

    this.loadDeliveryReports();
  }

  // =====================================================
  // DELIVERY REPORT PAGINATION
  // =====================================================

  changeReportPage(nextPage: number): void {

    if (
      nextPage < 0 ||
      (
        this.reportTotalPages > 0 &&
        nextPage >= this.reportTotalPages
      )
    ) {
      return;
    }

    this.reportPage = nextPage;

    this.loadDeliveryReports();
  }

  changeReportPageSize(size: number): void {

    this.reportPageSize = Math.min(
      100,
      Math.max(1, Number(size) || 20)
    );

    this.reportPage = 0;

    this.loadDeliveryReports();
  }

  // =====================================================
  // RETRY FROM DELIVERY REPORT
  // =====================================================

  retryFailedReport(
    report: TenantReminderDeliveryReport
  ): void {

    if (report.status !== 'FAILED') {
      return;
    }

    if (this.actionId !== null) {
      return;
    }

    if (
      !confirm(
        `Retry delivery of "${report.title}" to ${report.tenantName || 'this tenant'}?`
      )
    ) {
      return;
    }

    this.runAction(
      report.id,
      () => this.remindersService.retry(report.id),
      'Delivery retry requested successfully.'
    );
  }

  // =====================================================
  // MAIN REMINDER PAGINATION
  // =====================================================

  changePage(nextPage: number): void {

    if (
      nextPage < 0 ||
      (
        this.totalPages > 0 &&
        nextPage >= this.totalPages
      )
    ) {
      return;
    }

    this.page = nextPage;

    this.loadDashboard();
  }

  changePageSize(size: number): void {

    this.pageSize = Math.min(
      100,
      Math.max(1, Number(size) || 10)
    );

    this.page = 0;

    this.loadDashboard();
  }

  // =====================================================
  // REMINDER STATUS STYLING
  // =====================================================

  statusClass(status: ReminderStatus): string {

    switch (status) {

      case 'DELIVERED':
      case 'SENT':
        return 'status-success';

      case 'FAILED':
        return 'status-danger';

      case 'PROCESSING':
        return 'status-info';

      case 'SCHEDULED':
        return 'status-primary';

      case 'CANCELLED':
        return 'status-muted';

      case 'FOLLOWED_UP':
        return 'status-purple';

      default:
        return 'status-warning';

    }
  }

  // =====================================================
  // CHANNEL STYLING
  // =====================================================

  channelClass(channel: ReminderChannel): string {

    switch (channel) {

      case 'EMAIL':
        return 'channel-email';

      case 'SMS':
        return 'channel-sms';

      case 'IN_APP':
        return 'channel-in-app';

      default:
        return '';

    }
  }

  // =====================================================
  // CURRENCY FORMATTING
  // =====================================================

  formatMoney(value?: number | null): string {

    return new Intl.NumberFormat('en-KE', {
      style: 'currency',
      currency: 'KES',
      maximumFractionDigits: 2
    }).format(Number(value || 0));
  }

  // =====================================================
  // DATE FORMATTING
  // =====================================================

  formatDate(value?: string | null): string {

    if (!value) {
      return '—';
    }

    let date: Date;

    const dateOnlyMatch =
      /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

    if (dateOnlyMatch) {

      date = new Date(
        Number(dateOnlyMatch[1]),
        Number(dateOnlyMatch[2]) - 1,
        Number(dateOnlyMatch[3])
      );

    } else {

      date = new Date(value);

    }

    if (Number.isNaN(date.getTime())) {
      return value;
    }

    return new Intl.DateTimeFormat('en-KE', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }).format(date);
  }

  // =====================================================
  // DATE AND TIME FORMATTING
  // =====================================================

  formatDateTime(value?: string | null): string {

    if (!value) {
      return '—';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return value;
    }

    return new Intl.DateTimeFormat('en-KE', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  }

  // =====================================================
  // TRACK REMINDERS
  // =====================================================

  trackByReminderId(
    index: number,
    reminder: TenantReminder
  ): number {

    return reminder.id;
  }

  // =====================================================
  // TRACK DELIVERY REPORTS
  // =====================================================

  trackByReportId(
    index: number,
    report: TenantReminderDeliveryReport
  ): number {

    return report.id;
  }

  // =====================================================
  // VIEW REMINDER DETAILS
  // Supports both normal reminders and report rows.
  // =====================================================

  viewReminderDetails(reminder: ReminderRecord): void {

    if ('recipientPhone' in reminder) {

      this.selectedReminder = {

        id: reminder.id,

        title: reminder.title,

        message: reminder.message,

        type: reminder.type,

        status: reminder.status,

        channel: reminder.channel,

        tenantId: reminder.tenantId,

        tenantName: reminder.tenantName,

        tenantPhone: reminder.recipientPhone,

        tenantImageUrl: reminder.tenantImageUrl,

        propertyId: reminder.propertyId,

        unitId: reminder.unitId,

        amount: reminder.amount,

        dueDate: reminder.dueDate,

        scheduledAt: reminder.scheduledAt,

        attemptCount: reminder.attemptCount,

        lastAttemptAt: reminder.lastAttemptAt,

        nextAttemptAt: reminder.nextAttemptAt,

        lastError: reminder.lastError,

        createdBy: reminder.createdBy,

        assignedTo: reminder.assignedTo,

        createdAt: reminder.createdAt,

        updatedAt: reminder.updatedAt

      };

      return;
    }

    this.selectedReminder = reminder;
  }

  // =====================================================
  // CLOSE REMINDER DETAILS
  // =====================================================

  closeReminderDetails(): void {

    this.selectedReminder = null;
  }

  // =====================================================
  // APPLY PAGINATION RESPONSE
  // =====================================================

  private applyPage(
    response: SpringPage<TenantReminder>
  ): void {

    this.reminders = response?.content ?? [];

    this.totalElements =
      response?.totalElements ?? 0;

    this.totalPages =
      response?.totalPages ?? 0;
  }

  // =====================================================
  // EXECUTE REMINDER ACTION
  // =====================================================

  private runAction(
    id: number,
    action: () => Observable<TenantReminder>,
    success: string
  ): void {

    if (this.actionId !== null) {
      return;
    }

    this.actionId = id;

    this.errorMessage = '';

    this.successMessage = '';

    action()
      .pipe(

        takeUntil(this.destroy$),

        finalize(() => {
          this.actionId = null;
        })

      )
      .subscribe({

        next: () => {

          this.successMessage = success;

          this.refreshAfterReminderAction();

        },

        error: error => {

          this.errorMessage = this.messageOf(
            error,
            'The reminder action failed.'
          );

        }

      });
  }

  // =====================================================
  // CENTRAL ERROR MESSAGE HANDLING
  // =====================================================

  private messageOf(
    error: unknown,
    fallback: string
  ): string {

    if (error instanceof HttpErrorResponse) {

      return (
        error.error?.message ||
        error.error?.detail ||
        error.error?.error ||
        fallback
      );
    }

    if (
      error instanceof Error &&
      error.message
    ) {
      return error.message;
    }

    return fallback;
  }
}
