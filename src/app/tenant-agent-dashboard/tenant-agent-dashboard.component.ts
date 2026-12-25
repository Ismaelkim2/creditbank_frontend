
import {
  Component,
  HostListener,
  OnDestroy,
  OnInit,
  ChangeDetectionStrategy
} from '@angular/core';

import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';

import {
  Subject,
  finalize,
  takeUntil,
  Subscription,
  map,
  catchError,
  of,
  Observable,
  forkJoin
} from 'rxjs';

import {
  TenantDashboardService,
  TenantDashboardResponse
} from '../services/tenant-dashboard.service';

import { TenantAccountService } from '../services/tenant-account.service';

import {
  TenantReminder,
  TenantRemindersService
} from '../services/tenant-reminders.service';

import {
  TenantAccountSummary,
  TenantRentStatement
} from '../../models/tenant-account.model';

import { environment } from '../../environments/environment';
import { TenantLeaseResponse, TenantLeaseService } from '../services/tenant-lease.service';
import { TenantCommunicationService } from '../services/tenant-communication.service';

// =========================================================
// INTERFACES AND TYPES
// =========================================================

interface DashboardCalendarDay {
  date: Date;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
}

interface DashboardStat {
  title: string;
  value: number;
  icon: string;
  color: string;
  description: string;
  route: string;
  actionLabel: string;
}

interface TenantQuickAction {
  title: string;
  description: string;
  route: string;
  icon: string;
  color: string;
}

interface TenantAccountTotals {
  charged: number;
  payments: number;
  outstanding: number;
  arrears: number;
  credit: number;
}

type TenantEditableField =
  | 'tenantPhoneNumber'
  | 'tenantEmail'
  | 'tenantAddress'
  | 'tenantEmergencyContactName'
  | 'tenantEmergencyContactPhone'
  | 'tenantIdentificationNumber'
  | 'tenantIdentificationType'
  | 'tenantOccupation';

type TenantCommunicationChannel = 'EMAIL' | 'SMS' | 'BOTH';

interface TenantCommunicationResult {
  channel: 'EMAIL' | 'SMS';
  success: boolean;
  message: string;
}

// =========================================================
// COMPONENT
// =========================================================

@Component({
    selector: 'app-tenant-agent-dashboard',
    templateUrl: './tenant-agent-dashboard.component.html',
    styleUrls: ['./tenant-agent-dashboard.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class TenantAgentDashboardComponent
  implements OnInit, OnDestroy {

  // =======================================================
  // GENERAL DASHBOARD STATE
  // =======================================================

  today = new Date();

  dashboard: TenantDashboardResponse | null = null;

  loading = false;
  refreshing = false;
  errorMessage = '';

  lastUpdated: Date | null = null;

  quickActionsExpanded = false;

  private readonly destroy$ = new Subject<void>();

  stats: DashboardStat[] = [];

  // =======================================================
  // CUSTOM DASHBOARD CALENDAR
  // =======================================================

  readonly calendarWeekdays = [
    'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'
  ];

  calendarViewDate = new Date();
  selectedCalendarDate = new Date();

  calendarDays: DashboardCalendarDay[] = [];

  // =======================================================
  // DASHBOARD DATE FILTER
  // =======================================================

  dashboardDateFrom = this.getMonthStartDate();
  dashboardDateTo = this.getTodayDate();

  appliedDashboardDateFrom = this.dashboardDateFrom;
  appliedDashboardDateTo = this.dashboardDateTo;

  dateRangeError = '';

  // =======================================================
  // TENANT ACCOUNTS
  // =======================================================

  accounts: TenantAccountSummary[] = [];

  accountLoading = false;
  accountError = '';
  accountSearch = '';

  tenantAccountImageErrors: Record<number, boolean> = {};

  // =======================================================
  // TENANT DETAILS MODAL
  // =======================================================

  selectedTenantDetails: TenantAccountSummary | null = null;

  tenantDetailsModalOpen = false;

  // =======================================================
// TENANT COMMUNICATION MODAL
// =======================================================

selectedCommunicationTenant: TenantAccountSummary | null = null;

communicationModalOpen = false;

communicationChannel: TenantCommunicationChannel = 'BOTH';

communicationSubject = '';
communicationMessage = '';

communicationLoading = false;

communicationError = '';
communicationSuccess = '';

communicationResults: TenantCommunicationResult[] = [];

  // =======================================================
  // TENANT STATEMENTS
  // =======================================================

  selectedAccount: TenantAccountSummary | null = null;

  selectedStatement: TenantRentStatement | null = null;

  statementLoading = false;
  statementError = '';

  expandedStatementLeaseId: number | null = null;

  private statementRequest?: Subscription;

  statementFrom = this.toLocalDateString(
    new Date(
      new Date().getFullYear(),
      new Date().getMonth(),
      1
    )
  );

  statementTo = this.toLocalDateString(new Date());

  printingStatement = false;

  // =======================================================
  // TODAY'S EVENTS
  // =======================================================

  todayEvents: TenantReminder[] = [];

  todayEventsLoading = false;
  todayEventsError = '';

  // =======================================================
  // QUICK ACTIONS
  // =======================================================

  readonly quickActions: TenantQuickAction[] = [
    {
      title: 'Register Property',
      description: 'Add and configure a rental property.',
      route: '/app/tenant/properties/register',
      icon: 'fa-solid fa-building',
      color: 'primary'
    },
    {
      title: 'Manage Units',
      description: 'Create units and monitor availability.',
      route: '/app/tenant/units',
      icon: 'fa-solid fa-door-open',
      color: 'info'
    },
    {
      title: 'Register Tenant',
      description: 'Create a tenant profile.',
      route: '/app/tenant/register',
      icon: 'fa-solid fa-user-plus',
      color: 'success'
    },
    {
      title: 'Lease Management',
      description: 'Assign vacant units and manage tenancy agreements.',
      route: '/app/tenant/leases',
      icon: 'fa-solid fa-file-contract',
      color: 'primary'
    },
    {
      title: 'Manage Rent',
      description: 'Review rent charges, payments and arrears.',
      route: '/app/tenant/rent',
      icon: 'fa-solid fa-wallet',
      color: 'warning'
    }
  ];

  // =======================================================
  // CONSTRUCTOR
  // =======================================================

  constructor(
    private readonly dashboardService: TenantDashboardService,
    private readonly accountService: TenantAccountService,
    private readonly remindersService: TenantRemindersService,
     private readonly leaseService: TenantLeaseService,
      private readonly communicationService: TenantCommunicationService,
    private readonly router: Router
  ) {}

  // =======================================================
  // LIFECYCLE
  // =======================================================

  ngOnInit(): void {
    this.buildCalendarDays();
    this.loadDashboard();
    this.loadTenantAccounts();
    this.loadTodayEvents();
  }

ngOnDestroy(): void {
  this.statementRequest?.unsubscribe();

  this.destroy$.next();
  this.destroy$.complete();

  this.closeTenantDetails();

  document.body.classList.remove(
    'tenant-communication-modal-open'
  );
}

  @HostListener('window:afterprint')
  handleAfterPrint(): void {
    this.printingStatement = false;
  }

  // =======================================================
  // CALENDAR BEHAVIOUR
  // =======================================================

  get calendarMonthLabel(): string {
    return this.calendarViewDate.toLocaleDateString('en-GB', {
      month: 'long',
      year: 'numeric'
    });
  }

  changeCalendarMonth(offset: number): void {
    this.calendarViewDate = new Date(
      this.calendarViewDate.getFullYear(),
      this.calendarViewDate.getMonth() + offset,
      1
    );

    this.buildCalendarDays();
  }

  goToCalendarToday(): void {
    const today = new Date();

    this.selectedCalendarDate = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate()
    );

    this.calendarViewDate = new Date(
      today.getFullYear(),
      today.getMonth(),
      1
    );

    this.buildCalendarDays();
  }

  selectCalendarDate(date: Date): void {
    this.selectedCalendarDate = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate()
    );

    this.calendarViewDate = new Date(
      date.getFullYear(),
      date.getMonth(),
      1
    );

    this.buildCalendarDays();
  }

  private buildCalendarDays(): void {
    const year = this.calendarViewDate.getFullYear();
    const month = this.calendarViewDate.getMonth();

    const firstOfMonth = new Date(year, month, 1);

    const mondayBasedOffset =
      (firstOfMonth.getDay() + 6) % 7;

    const gridStart = new Date(
      year,
      month,
      1 - mondayBasedOffset
    );

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const selected = new Date(
      this.selectedCalendarDate.getFullYear(),
      this.selectedCalendarDate.getMonth(),
      this.selectedCalendarDate.getDate()
    );

    this.calendarDays = Array.from(
      { length: 42 },
      (_, index) => {
        const date = new Date(
          gridStart.getFullYear(),
          gridStart.getMonth(),
          gridStart.getDate() + index
        );

        date.setHours(0, 0, 0, 0);

        return {
          date,
          dayNumber: date.getDate(),
          inCurrentMonth: date.getMonth() === month,
          isToday: date.getTime() === today.getTime(),
          isSelected: date.getTime() === selected.getTime()
        };
      }
    );
  }

  trackByCalendarDate(
    index: number,
    day: DashboardCalendarDay
  ): number {
    return day.date.getTime();
  }

  // =======================================================
  // DATE UTILITIES
  // =======================================================

  private getTodayDate(): string {
    const date = new Date();

    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0')
    ].join('-');
  }

  private getMonthStartDate(): string {
    const date = new Date();

    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      '01'
    ].join('-');
  }

  private toLocalDateString(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  // =======================================================
  // DASHBOARD DATE RANGE
  // =======================================================

  applyDashboardDateRange(): void {
    this.dateRangeError = '';

    if (!this.dashboardDateFrom || !this.dashboardDateTo) {
      this.dateRangeError =
        'Please select both start and end dates.';
      return;
    }

    if (this.dashboardDateFrom > this.dashboardDateTo) {
      this.dateRangeError =
        'The start date cannot be after the end date.';
      return;
    }

    if (this.dashboardDateTo > this.getTodayDate()) {
      this.dateRangeError =
        'The end date cannot be in the future.';
      return;
    }

    this.appliedDashboardDateFrom = this.dashboardDateFrom;
    this.appliedDashboardDateTo = this.dashboardDateTo;

    this.loadDashboard();
  }

  // =======================================================
  // DASHBOARD
  // =======================================================

  loadDashboard(isRefresh = false): void {
    if (this.loading) {
      return;
    }

    this.loading = true;
    this.refreshing = isRefresh;
    this.errorMessage = '';

    this.dashboardService.getDashboard(
      this.appliedDashboardDateFrom,
      this.appliedDashboardDateTo
    )
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          this.loading = false;
          this.refreshing = false;
        })
      )
      .subscribe({
        next: (response: TenantDashboardResponse) => {
          this.dashboard = response;
          this.lastUpdated = new Date();

          this.buildStats(response);
        },

        error: (error: HttpErrorResponse) => {
          console.error(
            'Tenant dashboard loading failed:',
            error
          );

          if (error.status === 401) {
            this.errorMessage =
              'Your session may have expired. Please sign in again.';
          } else if (error.status === 403) {
            this.errorMessage =
              'You do not have permission to view this dashboard.';
          } else if (error.status === 0) {
            this.errorMessage =
              'Unable to connect to the server. Check your connection and try again.';
          } else {
            this.errorMessage =
              error.error?.message ??
              'We could not load your dashboard. Please try again.';
          }
        }
      });
  }

  private buildStats(data: TenantDashboardResponse): void {
    this.stats = [
      {
        title: 'Properties',
        value: data.totalProperties ?? 0,
        icon: 'fa-solid fa-building',
        color: 'primary',
        description: 'Registered rental properties',
        route: '/app/tenant/properties',
        actionLabel: 'View Properties'
      },
      {
        title: 'Total Units',
        value: data.totalUnits ?? 0,
        icon: 'fa-solid fa-table-cells-large',
        color: 'info',
        description: 'Units across your properties',
        route: '/app/tenant/units/directory',
        actionLabel: 'View Units'
      },
      {
        title: 'Active Tenants',
        value: data.activeTenants ?? 0,
        icon: 'fa-solid fa-users',
        color: 'success',
        description: 'Currently active tenants',
        route: '/app/tenant/tenants',
        actionLabel: 'View Tenants'
      },
      {
        title: 'Vacant Units',
        value: data.vacantUnits ?? 0,
        icon: 'fa-solid fa-house',
        color: 'warning',
        description: 'Available rental units',
        route: '/app/tenant/units/directory',
        actionLabel: 'Check Availability'
      }
    ];
  }

  // =======================================================
  // NAVIGATION
  // =======================================================

  openRoute(route: string): void {
    if (!route || !route.startsWith('/app/')) {
      console.error('Invalid tenant navigation route:', route);
      return;
    }

    this.router.navigateByUrl(route)
      .then((navigated: boolean) => {
        if (!navigated) {
          console.warn('Angular could not navigate to:', route);
        }
      })
      .catch((error: unknown) => {
        console.error('Tenant navigation failed:', route, error);
      });
  }

  trackByTitle(index: number, item: DashboardStat): string {
    return item.title;
  }

  trackByAction(index: number, action: TenantQuickAction): string {
    return action.title;
  }

  trackByAccount(index: number, account: TenantAccountSummary): number {
    return account.leaseId;
  }

  // =======================================================
  // TENANT ACCOUNT SUMMARIES
  // =======================================================

  loadTenantAccounts(): void {
    if (this.accountLoading) {
      return;
    }

    this.accountLoading = true;
    this.accountError = '';

    this.accountService.getAccounts()
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          this.accountLoading = false;
        })
      )
      .subscribe({
        next: (accounts: TenantAccountSummary[] | null) => {
          this.accounts = Array.isArray(accounts) ? accounts : [];
        },

        error: (error: HttpErrorResponse) => {
          console.error('Tenant accounts loading failed:', error);

          if (error.status === 401) {
            this.accountError =
              'Your session may have expired. Please sign in again.';
          } else if (error.status === 403) {
            this.accountError =
              'You are not authorized to view these accounts.';
          } else if (error.status === 0) {
            this.accountError =
              'Unable to connect to the server. Please try again.';
          } else {
            this.accountError =
              error.error?.message ??
              'Unable to load tenant accounts.';
          }
        }
      });
  }

  get filteredAccounts(): TenantAccountSummary[] {
    const query = this.accountSearch.trim().toLowerCase();

    if (!query) {
      return this.accounts;
    }

    return this.accounts.filter(account =>
      (account.tenantName ?? '').toLowerCase().includes(query) ||
      String(account.leaseId ?? '').includes(query) ||
      (account.leaseReference ?? '').toLowerCase().includes(query)
    );
  }

  get accountTotals(): TenantAccountTotals {
    return this.accounts.reduce<TenantAccountTotals>(
      (totals, account) => {
        const totalOutstanding = Math.max(
          0,
          this.toNumber(account.totalOutstanding)
        );

        const overdueArrears = Math.max(
          0,
          this.toNumber(account.overdueArrears)
        );

        return {
          charged: totals.charged +
            this.toNumber(account.totalRentCharged),

          payments: totals.payments +
            this.toNumber(account.totalValidPayments),

          outstanding: totals.outstanding +
            Math.max(0, totalOutstanding - overdueArrears),

          arrears: totals.arrears + overdueArrears,

          credit: totals.credit +
            this.toNumber(account.availableCredit)
        };
      },
      {
        charged: 0,
        payments: 0,
        outstanding: 0,
        arrears: 0,
        credit: 0
      }
    );
  }

  get dashboardMonthLabel(): string {
    const fromValue = this.appliedDashboardDateFrom;
    const toValue = this.appliedDashboardDateTo;

    if (!fromValue || !toValue) {
      return 'Selected Period';
    }

    const [fromYear, fromMonth, fromDay] =
      fromValue.split('-').map(Number);

    const [toYear, toMonth, toDay] =
      toValue.split('-').map(Number);

    if (
      !fromYear || !fromMonth || !fromDay ||
      !toYear || !toMonth || !toDay
    ) {
      return 'Selected Period';
    }

    const fromDate = new Date(fromYear, fromMonth - 1, fromDay);
    const toDate = new Date(toYear, toMonth - 1, toDay);

    const monthFormatter = new Intl.DateTimeFormat('en-GB', {
      month: 'long',
      year: 'numeric'
    });

    const dateFormatter = new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });

    if (fromYear === toYear && fromMonth === toMonth) {
      return monthFormatter.format(fromDate);
    }

    return `${dateFormatter.format(fromDate)} – ${dateFormatter.format(toDate)}`;
  }

  // =======================================================
  // TENANT STATEMENTS
  // =======================================================

  isStatementOpen(account: TenantAccountSummary): boolean {
    return Number(this.expandedStatementLeaseId) ===
      Number(account.leaseId);
  }

  openTenantStatement(account: TenantAccountSummary): void {
    if (!account || !Number.isFinite(Number(account.leaseId))) {
      this.statementError =
        'A valid lease is required to generate a statement.';
      return;
    }

    const leaseId = Number(account.leaseId);

    if (this.expandedStatementLeaseId === leaseId) {
      this.closeTenantStatement();
      return;
    }

    this.statementRequest?.unsubscribe();

    this.expandedStatementLeaseId = leaseId;
    this.selectedAccount = account;
    this.selectedStatement = null;
    this.statementError = '';
    this.printingStatement = false;
    this.statementLoading = false;

    this.loadTenantStatement();
  }

  loadTenantStatement(): void {
    if (!this.selectedAccount) {
      return;
    }

    if (
      !this.statementFrom ||
      !this.statementTo ||
      this.statementFrom > this.statementTo
    ) {
      this.statementError =
        'Please select a valid statement date range.';
      return;
    }

    const leaseId = Number(this.selectedAccount.leaseId);

    if (!Number.isFinite(leaseId) || leaseId <= 0) {
      this.statementError = 'The selected lease ID is invalid.';
      return;
    }

    this.statementRequest?.unsubscribe();

    this.statementLoading = true;
    this.statementError = '';
    this.selectedStatement = null;

    this.statementRequest = this.accountService.getStatement(
      leaseId,
      this.statementFrom,
      this.statementTo
    )
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          this.statementLoading = false;
        })
      )
      .subscribe({
        next: (statement: TenantRentStatement) => {
          if (this.expandedStatementLeaseId !== leaseId) {
            return;
          }

          this.selectedStatement = statement;
        },

        error: (error: HttpErrorResponse) => {
          if (this.expandedStatementLeaseId !== leaseId) {
            return;
          }

          console.error('Tenant statement loading failed:', error);

          if (error.status === 401) {
            this.statementError =
              'Your session may have expired. Please sign in again.';
          } else if (error.status === 403) {
            this.statementError =
              'You are not authorized to view this lease statement.';
          } else if (error.status === 404) {
            this.statementError =
              'The lease or statement could not be found.';
          } else if (error.status === 0) {
            this.statementError =
              'Unable to connect to the server. Please try again.';
          } else {
            this.statementError =
              error.error?.message ??
              'Unable to generate this statement. Please try again.';
          }
        }
      });
  }

  closeTenantStatement(): void {
    this.statementRequest?.unsubscribe();
    this.statementRequest = undefined;

    this.expandedStatementLeaseId = null;
    this.selectedAccount = null;
    this.selectedStatement = null;

    this.statementError = '';
    this.statementLoading = false;
    this.printingStatement = false;
  }

  printTenantStatement(): void {
    if (!this.selectedStatement || this.statementLoading) {
      return;
    }

    this.printingStatement = true;

    setTimeout(() => {
      if (this.printingStatement) {
        window.print();
      }
    }, 0);
  }

  // =======================================================
  // GENERAL UTILITIES
  // =======================================================

  formatKes(
    value: number | string | null | undefined
  ): string {
    const amount = this.toNumber(value);

    return new Intl.NumberFormat('en-KE', {
      style: 'currency',
      currency: 'KES',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount);
  }

  private toNumber(
    value: number | string | null | undefined
  ): number {
    const amount = Number(value ?? 0);

    return Number.isFinite(amount) ? amount : 0;
  }

  clampPercent(
    value: number | string | null | undefined
  ): number {
    const percentage = Number(value);

    if (!Number.isFinite(percentage)) {
      return 0;
    }

    return Math.min(100, Math.max(0, percentage));
  }

  // =======================================================
  // TENANT ACCOUNT IMAGE HANDLING
  // =======================================================

  getTenantAccountImageUrl(
    imageUrl: string | null | undefined
  ): string {
    if (!imageUrl?.trim()) {
      return '';
    }

    const cleanedUrl = imageUrl.trim();

    try {
      const backendOrigin = new URL(environment.apiUrl).origin;

      if (/^https?:\/\//i.test(cleanedUrl)) {
        const parsedUrl = new URL(cleanedUrl);

        if (
          parsedUrl.hostname === 'localhost' ||
          parsedUrl.hostname === '127.0.0.1'
        ) {
          return `${backendOrigin}${parsedUrl.pathname}${parsedUrl.search}${parsedUrl.hash}`;
        }

        return cleanedUrl;
      }

      return new URL(
        cleanedUrl.replace(/^\/+/, ''),
        `${backendOrigin}/`
      ).toString();

    } catch (error) {
      console.error(
        'Unable to resolve tenant image URL:',
        cleanedUrl,
        error
      );

      return '';
    }
  }

  onTenantAccountImageError(leaseId: number): void {
    this.tenantAccountImageErrors[leaseId] = true;

    console.warn(
      'Tenant photograph could not be loaded for lease:',
      leaseId
    );
  }

  // =======================================================
  // TODAY'S REMINDERS / CALENDAR EVENTS
  // =======================================================

  loadTodayEvents(): void {
    this.todayEventsLoading = true;
    this.todayEventsError = '';

    const todayDate = this.getTodayDate();

    this.remindersService.getCalendarEvents(
      todayDate,
      todayDate
    )
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          this.todayEventsLoading = false;
        })
      )
      .subscribe({
        next: (events: TenantReminder[] | null) => {
          this.todayEvents = (
            Array.isArray(events) ? events : []
          )
            .filter(event =>
              event.dueDate === todayDate &&
              event.status !== 'CANCELLED'
            )
            .sort((a, b) => {
              const first = a.scheduledAt ?? '';
              const second = b.scheduledAt ?? '';

              return first.localeCompare(second);
            });
        },

        error: (error: HttpErrorResponse) => {
          console.error(
            'Unable to load today\'s calendar events:',
            error
          );

          this.todayEventsError =
            'Unable to load today\'s events.';

          this.todayEvents = [];
        }
      });
  }

  openTenantCalendar(): void {
    this.openRoute('/app/tenant/calendar');
  }

  // =======================================================
  // RENT COLLECTION FINANCIAL CHART
  // =======================================================

  getRentCollectionGradient(): string {
    const collected = Math.max(
      0,
      this.toNumber(this.dashboard?.rentCollectedThisMonth)
    );

    const outstanding = Math.max(
      0,
      this.toNumber(this.dashboard?.outstandingRent)
    );

    const total = collected + outstanding;

    if (total <= 0) {
      return 'conic-gradient(#e8eef5 0deg 360deg)';
    }

    const collectedAngle = (collected / total) * 360;

    return `conic-gradient(
      #16a34a 0deg ${collectedAngle}deg,
      #f59e0b ${collectedAngle}deg 360deg
    )`;
  }

  getRentCollectionRate(): number {
    const charged = this.toNumber(
      this.dashboard?.rentChargedThisMonth
    );

    const collected = this.toNumber(
      this.dashboard?.rentCollectedThisMonth
    );

    if (charged <= 0) {
      return 0;
    }

    return (collected / charged) * 100;
  }

  formatCompactCurrency(
    value: number | null | undefined
  ): string {
    const amount = Number(value ?? 0);

    if (!Number.isFinite(amount)) {
      return 'KSh 0';
    }

    if (amount >= 1_000_000) {
      return `KSh ${(amount / 1_000_000).toFixed(2)}M`;
    }

    if (amount >= 1_000) {
      return `KSh ${(amount / 1_000).toFixed(1)}K`;
    }

    return `KSh ${Math.round(amount).toLocaleString('en-KE')}`;
  }

  // =======================================================
  // TENANT INVITATION
  // =======================================================

  openTenantInvitation(): void {
    this.router.navigate([
      '/app/tenant/onboarding-centre'
    ]);
  }

  // =======================================================
  // TENANT DETAILS MODAL
  // =======================================================

  openTenantDetails(account: TenantAccountSummary): void {
    if (!account || !Number.isFinite(Number(account.leaseId))) {
      console.error(
        'Cannot open tenant details: invalid account.',
        account
      );

      return;
    }

    this.selectedTenantDetails = account;
    this.tenantDetailsModalOpen = true;

    document.body.classList.add('tenant-details-modal-open');
  }

  closeTenantDetails(): void {
    this.tenantDetailsModalOpen = false;
    this.selectedTenantDetails = null;

    document.body.classList.remove('tenant-details-modal-open');
  }

  getTenantAccountStatus(
    account: TenantAccountSummary
  ): string {
    if (this.toNumber(account.overdueArrears) > 0) {
      return 'OVERDUE';
    }

    if (this.toNumber(account.totalOutstanding) > 0) {
      return 'BALANCE DUE';
    }

    if (this.toNumber(account.availableCredit) > 0) {
      return 'IN CREDIT';
    }

    return 'SETTLED';
  }


  // =======================================================
// TENANCY ACTIVATION / TERMINATION MODAL
// =======================================================

selectedLeaseAction: TenantAccountSummary | null = null;

leaseActionModalOpen = false;
leaseActionConfirmation = false;

leaseActionLoading = false;
leaseActionError = '';
leaseActionSuccess = '';

leaseActionType: 'ACTIVATE' | 'TERMINATE' | null = null;

openLeaseActionModal(account: TenantAccountSummary): void {
  if (!account || !account.leaseId) {
    return;
  }

  // Only supported lifecycle actions should proceed.
  if (
    account.leaseStatus !== 'DRAFT' &&
    account.leaseStatus !== 'ACTIVE'
  ) {
    return;
  }

  // Preserve the selected account before closing the profile modal.
  this.selectedLeaseAction = account;

  // Determine the action from the current lease status.
  this.leaseActionType =
    account.leaseStatus === 'DRAFT'
      ? 'ACTIVATE'
      : 'TERMINATE';

  // Close the Tenant Account Details modal first.
  this.tenantDetailsModalOpen = false;

  // Remove the body styling applied by the details modal.
  document.body.classList.remove('tenant-details-modal-open');

  // Open the separate tenancy management modal.
  this.leaseActionModalOpen = true;

  // Apply the body styling used by the lease management modal.
  document.body.classList.add('lease-action-modal-open');
}


closeLeaseActionModal(): void {
  if (this.leaseActionLoading) {
    return;
  }

  this.leaseActionModalOpen = false;
  this.leaseActionConfirmation = false;
  this.selectedLeaseAction = null;
  this.leaseActionType = null;
  this.leaseActionError = '';
  this.leaseActionSuccess = '';

  document.body.classList.remove('lease-action-modal-open');
}

/**
 * Opens the second confirmation stage.
 * No backend operation happens at this point.
 */
requestLeaseStatusChange(): void {
  if (
    !this.selectedLeaseAction ||
    this.leaseActionLoading ||
    !this.leaseActionType
  ) {
    return;
  }

  const currentStatus = String(
    this.selectedLeaseAction.leaseStatus ?? ''
  ).toUpperCase();

  if (
    (this.leaseActionType === 'ACTIVATE' && currentStatus !== 'DRAFT') ||
    (this.leaseActionType === 'TERMINATE' && currentStatus !== 'ACTIVE')
  ) {
    this.leaseActionError =
      'The tenancy status has changed. Refresh the account register and try again.';

    return;
  }

  this.leaseActionConfirmation = true;
  this.leaseActionError = '';
}

/**
 * Performs the operation only after explicit confirmation.
 */
confirmLeaseStatusChange(): void {
  const account = this.selectedLeaseAction;
  const action = this.leaseActionType;

  if (
    !account ||
    !action ||
    !this.leaseActionConfirmation ||
    this.leaseActionLoading
  ) {
    return;
  }

  const leaseId = Number(account.leaseId);

  if (!Number.isFinite(leaseId) || leaseId <= 0) {
    this.leaseActionError = 'Invalid lease reference.';
    return;
  }

  const expectedStatus = action === 'ACTIVATE'
    ? 'DRAFT'
    : 'ACTIVE';

  if (
    String(account.leaseStatus ?? '').toUpperCase() !== expectedStatus
  ) {
    this.leaseActionError =
      'This tenancy is no longer eligible for the selected operation. Refresh the account register.';

    return;
  }

  this.leaseActionLoading = true;
  this.leaseActionError = '';

  const request$ = action === 'ACTIVATE'
    ? this.leaseService.activateLease(leaseId)
    : this.leaseService.terminateLease(leaseId);

  request$
    .pipe(
      takeUntil(this.destroy$),
      finalize(() => {
        this.leaseActionLoading = false;
      })
    )
    .subscribe({
      next: (response: TenantLeaseResponse) => {
        const newStatus = response.status;

        // Update the displayed account immediately.
        this.accounts = this.accounts.map(existing =>
          existing.leaseId === leaseId
            ? {
                ...existing,
                leaseStatus: newStatus
              }
            : existing
        );

        if (this.selectedTenantDetails?.leaseId === leaseId) {
          this.selectedTenantDetails = {
            ...this.selectedTenantDetails,
            leaseStatus: newStatus
          };
        }

        this.leaseActionSuccess = action === 'ACTIVATE'
          ? 'The tenancy has been successfully activated.'
          : 'The tenancy has been successfully terminated.';

        this.leaseActionConfirmation = false;

        // Refresh authoritative account information.
        this.loadTenantAccounts();
        this.loadDashboard(true);

        // Close the modal after a successful backend response.
        this.closeLeaseActionModal();
      },

      error: (error: Error | HttpErrorResponse) => {
        console.error(
          `Tenant lease ${action.toLowerCase()} failed:`,
          error
        );

        const message = error instanceof HttpErrorResponse
          ? error.error?.message
          : error.message;

        this.leaseActionError =
          message ||
          `Unable to ${action.toLowerCase()} this tenancy. Please try again.`;
      }
    });
}

/**
 * Human-readable action labels.
 */
get leaseActionTitle(): string {
  return this.leaseActionType === 'ACTIVATE'
    ? 'Activate Tenancy'
    : 'Terminate Tenancy';
}

get leaseActionConfirmationMessage(): string {
  return this.leaseActionType === 'ACTIVATE'
    ? 'Are you sure you want to activate this tenancy? The lease will become active.'
    : 'Are you sure you want to terminate this tenancy? This action will change the lease status to TERMINATED.';
}

get canManageSelectedLease(): boolean {
  const status = String(
    this.selectedLeaseAction?.leaseStatus ?? ''
  ).toUpperCase();

  return status === 'DRAFT' || status === 'ACTIVE';
}

  // =======================================================
  // TENANT PROFILE FIELD EDITING
  // =======================================================

  editTenantField(
    tenant: TenantAccountSummary,
    field: TenantEditableField
  ): void {
    if (!tenant) {
      return;
    }

    const fieldLabels: Record<TenantEditableField, string> = {
      tenantPhoneNumber: 'Phone Number',
      tenantEmail: 'Email Address',
      tenantAddress: 'Residential Address',
      tenantEmergencyContactName: 'Emergency Contact Name',
      tenantEmergencyContactPhone: 'Emergency Contact Phone',
      tenantIdentificationNumber: 'Identification Number',
      tenantIdentificationType: 'Identification Type',
      tenantOccupation: 'Occupation'
    };

    const currentValue = tenant[field] ?? '';

    const updatedValue = window.prompt(
      `Enter ${fieldLabels[field]} for ${tenant.tenantName}:`,
      String(currentValue)
    );

    if (updatedValue === null) {
      return;
    }

    const value = updatedValue.trim();

    if (!value) {
      return;
    }

    // Client-side update only. This does not persist to the database.
    (tenant as unknown as Record<string, unknown>)[field] = value;

    this.accounts = this.accounts.map(account =>
      account.leaseId === tenant.leaseId
        ? { ...account, [field]: value }
        : account
    );

    if (
      this.selectedTenantDetails?.leaseId === tenant.leaseId
    ) {
      this.selectedTenantDetails = {
        ...this.selectedTenantDetails,
        [field]: value
      };
    }
  }


// =======================================================
// TENANT COMMUNICATION
// =======================================================

openTenantCommunication(account: TenantAccountSummary): void {
  if (!account) {
    return;
  }

  const tenantId = Number(account.tenantId);

  if (!Number.isInteger(tenantId) || tenantId <= 0) {
    console.error(
      'Cannot open tenant communication: missing tenant resident ID.',
      account
    );
    return;
  }

  this.selectedCommunicationTenant = account;

  this.communicationModalOpen = true;
  this.communicationChannel = 'BOTH';

  this.communicationSubject = '';
  this.communicationMessage = '';

  this.communicationError = '';
  this.communicationSuccess = '';
  this.communicationResults = [];

  document.body.classList.add('tenant-communication-modal-open');
}

closeTenantCommunication(): void {
  if (this.communicationLoading) {
    return;
  }

  this.communicationModalOpen = false;
  this.selectedCommunicationTenant = null;

  this.communicationSubject = '';
  this.communicationMessage = '';

  this.communicationError = '';
  this.communicationSuccess = '';
  this.communicationResults = [];

  document.body.classList.remove('tenant-communication-modal-open');
}

/**
 * Indicates whether email is selected.
 */
get communicationEmailSelected(): boolean {
  return (
    this.communicationChannel === 'EMAIL' ||
    this.communicationChannel === 'BOTH'
  );
}

/**
 * Indicates whether SMS is selected.
 */
get communicationSmsSelected(): boolean {
  return (
    this.communicationChannel === 'SMS' ||
    this.communicationChannel === 'BOTH'
  );
}

/**
 * Submit the selected communication channel(s).
 *
 * Each channel is handled independently so that a failed
 * SMS does not hide a successful email, or vice versa.
 */
sendTenantCommunication(): void {
  if (
    !this.selectedCommunicationTenant ||
    this.communicationLoading
  ) {
    return;
  }

  const tenant = this.selectedCommunicationTenant;

  const tenantId = Number(tenant.tenantId);

  const message = this.communicationMessage.trim();
  const subject = this.communicationSubject.trim();

  this.communicationError = '';
  this.communicationSuccess = '';
  this.communicationResults = [];

  // Validate tenant resident ID.
  if (!Number.isInteger(tenantId) || tenantId <= 0) {
    this.communicationError =
      'The tenant record is missing a valid resident ID. Refresh the account register and try again.';
    return;
  }

  // Validate message.
  if (!message) {
    this.communicationError =
      'Please enter a message before sending.';
    return;
  }

  // Validate email recipient and subject.
  if (this.communicationEmailSelected) {
    if (!tenant.tenantEmail?.trim()) {
      this.communicationError =
        'This tenant does not have a registered email address.';
      return;
    }

    if (!subject) {
      this.communicationError =
        'Please enter an email subject.';
      return;
    }

    if (subject.length > 180) {
      this.communicationError =
        'The email subject cannot exceed 180 characters.';
      return;
    }

    if (message.length > 5000) {
      this.communicationError =
        'The email message cannot exceed 5,000 characters.';
      return;
    }
  }

  // Validate SMS recipient and message length.
  if (this.communicationSmsSelected) {
    if (!tenant.tenantPhoneNumber?.trim()) {
      this.communicationError =
        'This tenant does not have a registered phone number.';
      return;
    }

    if (message.length > 1600) {
      this.communicationError =
        'The SMS message cannot exceed 1,600 characters.';
      return;
    }
  }

  const requests: Observable<TenantCommunicationResult>[] = [];

  // -------------------------------------------------------
  // EMAIL REQUEST
  // -------------------------------------------------------

  if (this.communicationEmailSelected) {
    const emailRequest$ = this.communicationService
      .sendTenantEmail(tenantId, {
        subject,
        message
      })
      .pipe(
        map((): TenantCommunicationResult => ({
          channel: 'EMAIL',
          success: true,
          message: 'Email accepted successfully by the server.'
        })),

        catchError((error: unknown) =>
          of<TenantCommunicationResult>({
            channel: 'EMAIL',
            success: false,
            message: this.getCommunicationErrorMessage(
              error,
              'Email could not be sent.'
            )
          })
        )
      );

    requests.push(emailRequest$);
  }

  // -------------------------------------------------------
  // SMS REQUEST
  // -------------------------------------------------------

  if (this.communicationSmsSelected) {
    const smsRequest$ = this.communicationService
      .sendTenantSms(tenantId, {
        message
      })
      .pipe(
        map((): TenantCommunicationResult => ({
          channel: 'SMS',
          success: true,
          message: 'SMS accepted by Twilio for processing.'
        })),

        catchError((error: unknown) =>
          of<TenantCommunicationResult>({
            channel: 'SMS',
            success: false,
            message: this.getCommunicationErrorMessage(
              error,
              'SMS could not be sent.'
            )
          })
        )
      );

    requests.push(smsRequest$);
  }

  if (requests.length === 0) {
    this.communicationError =
      'Please select at least one communication channel.';
    return;
  }

  this.communicationLoading = true;

  forkJoin(requests)
    .pipe(
      takeUntil(this.destroy$),
      finalize(() => {
        this.communicationLoading = false;
      })
    )
    .subscribe({
      next: (results: TenantCommunicationResult[]) => {
        this.communicationResults = results;

        const successful = results.filter(
          result => result.success
        );

        const failed = results.filter(
          result => !result.success
        );

        if (successful.length === results.length) {
          this.communicationSuccess =
            successful.length === 2
              ? 'Email and SMS have both been submitted successfully.'
              : `${successful[0].channel} communication has been submitted successfully.`;

          return;
        }

        if (successful.length > 0) {
          this.communicationSuccess =
            `${successful.map(result => result.channel).join(' and ')} submitted successfully.`;

          this.communicationError =
            failed
              .map(result => `${result.channel}: ${result.message}`)
              .join(' ');

          return;
        }

        this.communicationError =
          failed
            .map(result => `${result.channel}: ${result.message}`)
            .join(' ');
      },

      error: (error: unknown) => {
        console.error(
          'Tenant communication request failed:',
          error
        );

        this.communicationError =
          this.getCommunicationErrorMessage(
            error,
            'Unable to process the communication request. Please try again.'
          );
      }
    });
}

/**
 * Extracts a safe, readable error message from HTTP errors.
 */
private getCommunicationErrorMessage(
  error: unknown,
  fallback: string
): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return 'Unable to connect to the server. Check your connection.';
    }

    if (error.status === 401) {
      return 'Your session may have expired. Please sign in again.';
    }

    if (error.status === 403) {
      return 'You are not authorized to contact this tenant.';
    }

    if (error.status === 404) {
      return 'The tenant record or contact details could not be found.';
    }

    if (error.status === 400) {
      return error.error?.message ??
        'Please check the communication details and try again.';
    }

    if (error.status >= 500) {
      return error.error?.message ??
        'The communication provider could not process this request.';
    }

    return error.error?.message ?? fallback;
  }

  if (error instanceof Error) {
    return error.message || fallback;
  }

  return fallback;
}

}
