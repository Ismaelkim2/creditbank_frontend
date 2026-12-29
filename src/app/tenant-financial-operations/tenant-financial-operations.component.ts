
import { Component, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { forkJoin, of, Subject } from 'rxjs';
import { catchError, finalize, takeUntil } from 'rxjs/operators';

import {
  TenantRentService,
  TenantRentChargeResponse,
  TenantRentPaymentResponse,
  TenantRentLeaseOption,
  TenantRentPaymentRequest,
  RentPaymentMethod
} from '../services/tenant-rent.service';

import {
  TenantLeaseService,
  TenantLeaseResponse
} from '../services/tenant-lease.service';

import {
  TenantMaintenanceService,
  TenantMaintenanceRequest,
  TenantMaintenanceStatistics
} from '../services/tenant-maintenance.service';

type FinancialTab =
  | 'overview'
  | 'payments'
  | 'deposits'
  | 'expenses'
  | 'arrears'
  | 'due-dates'
  | 'reports';

type PaymentFilter = 'ALL' | 'POSTED' | 'REVERSED';

type ChargeFilter =
  | 'ALL'
  | 'OPEN'
  | 'PARTIALLY_PAID'
  | 'OVERDUE'
  | 'PAID';

interface DueDateRecord {
  id: string;
  title: string;
  description: string;
  date: string;
  category: 'RENT' | 'LEASE' | 'MAINTENANCE';
  propertyName: string;
  tenantName: string;
  amount: number;
  status: 'UPCOMING' | 'DUE' | 'OVERDUE';
}

@Component({
    selector: 'app-tenant-financial-operations',
    templateUrl: './tenant-financial-operations.component.html',
    styleUrls: ['./tenant-financial-operations.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class TenantFinancialOperationsComponent
  implements OnInit, OnDestroy {

  private readonly destroy$ = new Subject<void>();

  // =========================================================
  // NAVIGATION
  // =========================================================

  activeTab: FinancialTab = 'overview';

  showMoreMenu = false;

  // =========================================================
  // WORKSPACE STATE
  // =========================================================

  loading = false;
  refreshing = false;

  errorMessage = '';
  successMessage = '';

  lastUpdated: Date | null = null;

  // =========================================================
  // FILTERS
  // =========================================================

  searchTerm = '';
  selectedProperty = 'ALL';
  selectedPeriod = 'ALL';

  paymentFilter: PaymentFilter = 'ALL';
  chargeFilter: ChargeFilter = 'ALL';

  // =========================================================
  // PAYMENT MODAL STATE
  // =========================================================

  showPaymentModal = false;
  paymentSubmitting = false;

  paymentForm: TenantRentPaymentRequest = {
    leaseId: 0,
    paymentReference: '',
    amount: 0,
    paymentMethod: 'MPESA',
    notes: null
  };

  readonly paymentMethods: RentPaymentMethod[] = [
    'MPESA',
    'BANK_TRANSFER',
    'CASH',
    'OTHER'
  ];

  // =========================================================
  // PAYMENT REVERSAL STATE
  // =========================================================

  showReverseModal = false;
  reversalSubmitting = false;

  selectedPayment: TenantRentPaymentResponse | null = null;

  reverseReason = '';

  // =========================================================
  // TRANSACTION ACTION MENU
  // =========================================================

  activeTransactionMenu: string | null = null;

  // =========================================================
  // TRANSACTION DETAIL MODALS
  // =========================================================

  paymentReceiptModalOpen = false;
  transactionDetailsModalOpen = false;
  reversalDetailsModalOpen = false;

  // =========================================================
  // DATA COLLECTIONS
  // =========================================================

  charges: TenantRentChargeResponse[] = [];

  payments: TenantRentPaymentResponse[] = [];

  leases: TenantRentLeaseOption[] = [];

  detailedLeases: TenantLeaseResponse[] = [];

  maintenanceRequests: TenantMaintenanceRequest[] = [];

  maintenanceStatistics: TenantMaintenanceStatistics | null = null;

  constructor(
    private readonly rentService: TenantRentService,
    private readonly leaseService: TenantLeaseService,
    private readonly maintenanceService: TenantMaintenanceService
  ) {}

  // =========================================================
  // LIFECYCLE
  // =========================================================

  ngOnInit(): void {
    this.loadWorkspace();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // =========================================================
  // WORKSPACE LOADING
  // =========================================================

  loadWorkspace(isRefresh = false): void {

    if (this.loading) {
      return;
    }

    this.loading = true;
    this.refreshing = isRefresh;

    this.errorMessage = '';

    forkJoin({
      charges: this.rentService.getCharges().pipe(
        catchError(() => of([] as TenantRentChargeResponse[]))
      ),

      payments: this.rentService.getPayments().pipe(
        catchError(() => of([] as TenantRentPaymentResponse[]))
      ),

      leases: this.rentService.getLeases().pipe(
        catchError(() => of([] as TenantRentLeaseOption[]))
      ),

      detailedLeases: this.leaseService.getLeases().pipe(
        catchError(() => of([] as TenantLeaseResponse[]))
      ),

      maintenance: this.maintenanceService.getRequests().pipe(
        catchError(() => of([] as TenantMaintenanceRequest[]))
      ),

      maintenanceStatistics: this.maintenanceService.getStatistics().pipe(
        catchError(() => of(null))
      )
    })
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          this.loading = false;
          this.refreshing = false;
        })
      )
      .subscribe({
        next: result => {

          this.charges = result.charges ?? [];
          this.payments = result.payments ?? [];
          this.leases = result.leases ?? [];
          this.detailedLeases = result.detailedLeases ?? [];

          this.maintenanceRequests = result.maintenance ?? [];

          this.maintenanceStatistics =
            result.maintenanceStatistics;

          this.lastUpdated = new Date();

          this.successMessage = '';
        },

        error: error => {
          this.errorMessage =
            error?.error?.message ||
            'Unable to load the financial workspace. Please try again.';
        }
      });
  }

  refreshWorkspace(): void {
    this.loadWorkspace(true);
  }

  /**
   * Reloads detailed lease information independently.
   * Used by the contractual deposits section.
   */
  loadDetailedLeases(): void {

    this.leaseService.getLeases()
      .pipe(
        takeUntil(this.destroy$),
        catchError(error => {
          this.errorMessage =
            error?.error?.message ||
            'Unable to load detailed lease information.';

          return of([] as TenantLeaseResponse[]);
        })
      )
      .subscribe(leases => {
        this.detailedLeases = leases ?? [];
      });
  }

  // =========================================================
  // NAVIGATION
  // =========================================================

  setTab(tab: FinancialTab): void {

    this.activeTab = tab;

    this.showMoreMenu = false;
    this.activeTransactionMenu = null;

    this.errorMessage = '';
    this.successMessage = '';
  }

  toggleMoreMenu(): void {
    this.showMoreMenu = !this.showMoreMenu;
  }

  closeMoreMenu(): void {
    this.showMoreMenu = false;
  }

  getTabLabel(tab: FinancialTab): string {

    const labels: Record<FinancialTab, string> = {
      overview: 'Overview',
      payments: 'Payments',
      deposits: 'Deposits',
      expenses: 'Expenses',
      arrears: 'Arrears',
      'due-dates': 'Due Dates',
      reports: 'Reports'
    };

    return labels[tab];
  }

  // =========================================================
  // PROPERTY OPTIONS
  // =========================================================

  get propertyOptions(): string[] {

    const names = [
      ...this.charges.map(item => item.propertyName),
      ...this.leases.map(item => item.propertyName),
      ...this.maintenanceRequests.map(item => item.property)
    ];

    return Array.from(
      new Set(
        names
          .filter((name): name is string =>
            typeof name === 'string' && name.trim().length > 0
          )
          .map(name => name.trim())
      )
    ).sort((a, b) => a.localeCompare(b));
  }

  // =========================================================
  // SEARCH HELPERS
  // =========================================================

  private get normalizedSearchTerm(): string {
    return this.searchTerm.trim().toLowerCase();
  }

  private matchesSearch(values: unknown[]): boolean {

    const search = this.normalizedSearchTerm;

    if (!search) {
      return true;
    }

    return values.some(value =>
      String(value ?? '').toLowerCase().includes(search)
    );
  }

  private matchesProperty(
    propertyName: string | null | undefined
  ): boolean {

    return this.selectedProperty === 'ALL' ||
      propertyName === this.selectedProperty;
  }

  // =========================================================
  // FILTERED FINANCIAL RECORDS
  // =========================================================

  get filteredCharges(): TenantRentChargeResponse[] {

    return this.charges.filter(charge => {

      const matchesSearch = this.matchesSearch([
        charge.tenantName,
        charge.propertyName,
        charge.unitNumber,
        charge.leaseCode
      ]);

      const matchesProperty =
        this.matchesProperty(charge.propertyName);

      const matchesStatus =
        this.chargeFilter === 'ALL' ||
        charge.status === this.chargeFilter;

      return matchesSearch &&
        matchesProperty &&
        matchesStatus;
    });
  }

  get filteredPayments(): TenantRentPaymentResponse[] {

    return this.payments.filter(payment => {

      const relatedLease = this.leases.find(
        lease => lease.id === payment.leaseId
      );

      const matchesSearch = this.matchesSearch([
        payment.tenantName,
        payment.paymentReference,
        payment.leaseCode,
        payment.paymentMethod,
        relatedLease?.propertyName,
       relatedLease?.unitNumber
      ]);

      const matchesProperty =
        this.selectedProperty === 'ALL' ||
        relatedLease?.propertyName === this.selectedProperty;

      const matchesStatus =
        this.paymentFilter === 'ALL' ||
        payment.status === this.paymentFilter;

      return matchesSearch &&
        matchesProperty &&
        matchesStatus;
    });
  }

  get filteredLeases(): TenantRentLeaseOption[] {

    return this.leases.filter(lease => {

      const matchesSearch = this.matchesSearch([
        lease.tenantName,
        lease.propertyName,
        lease.unitNumber,
        lease.leaseCode
      ]);

      return matchesSearch &&
        this.matchesProperty(lease.propertyName);
    });
  }

  get filteredMaintenance(): TenantMaintenanceRequest[] {

    return this.maintenanceRequests.filter(request => {

      const matchesSearch = this.matchesSearch([
        request.title,
        request.reference,
        request.property,
        request.unit,
        request.tenant,
        request.category
      ]);

      return matchesSearch &&
        this.matchesProperty(request.property);
    });
  }

  // =========================================================
  // FINANCIAL SUMMARY
  // =========================================================

  get totalRentCharged(): number {

    return this.charges.reduce(
      (total, item) =>
        total + this.toNumber(item.amount),
      0
    );
  }

  get totalPostedPayments(): number {

    return this.payments
      .filter(payment => payment.status === 'POSTED')
      .reduce(
        (total, payment) =>
          total + this.toNumber(payment.amount),
        0
      );
  }

  get totalReversedPayments(): number {

    return this.payments
      .filter(payment => payment.status === 'REVERSED')
      .reduce(
        (total, payment) =>
          total + this.toNumber(payment.amount),
        0
      );
  }

  get totalOutstanding(): number {

    return this.charges.reduce(
      (total, charge) =>
        total + Math.max(0, this.toNumber(charge.balance)),
      0
    );
  }

  get totalOverdue(): number {

    return this.charges
      .filter(charge => charge.status === 'OVERDUE')
      .reduce(
        (total, charge) =>
          total + Math.max(0, this.toNumber(charge.balance)),
        0
      );
  }

  get totalAvailableCredit(): number {

    return this.charges.reduce(
      (total, charge) => {

        const credit =
          this.toNumber(charge.paidAmount) -
          this.toNumber(charge.amount);

        return total + Math.max(0, credit);
      },
      0
    );
  }

  get collectionRate(): number {

    if (this.totalRentCharged <= 0) {
      return 0;
    }

    return Math.min(
      100,
      Math.max(
        0,
        (this.totalPostedPayments / this.totalRentCharged) * 100
      )
    );
  }

  get activeLeaseCount(): number {

    return this.leases.filter(
      lease => lease.status === 'ACTIVE'
    ).length;
  }

  get overdueChargeCount(): number {

    return this.charges.filter(charge =>
      charge.status === 'OVERDUE' &&
      this.toNumber(charge.balance) > 0
    ).length;
  }

  get openChargeCount(): number {

    return this.charges.filter(charge =>
      charge.status === 'OPEN' ||
      charge.status === 'PARTIALLY_PAID'
    ).length;
  }

  // =========================================================
  // CONTRACTUAL DEPOSITS
  // =========================================================

  getLeaseDeposit(leaseId: number): number {

    const detailedLease = this.detailedLeases.find(
      lease => lease.id === leaseId
    );

    return detailedLease
      ? this.toNumber(detailedLease.depositAmount)
      : 0;
  }

  get contractualDeposits(): number {
    return this.totalContractualDeposits;
  }

  get totalContractualDeposits(): number {

    return this.detailedLeases.reduce(
      (total, lease) =>
        total + Math.max(
          0,
          this.toNumber(lease.depositAmount)
        ),
      0
    );
  }

  get depositLeaseCount(): number {

    return this.detailedLeases.filter(
      lease => this.toNumber(lease.depositAmount) > 0
    ).length;
  }

  // =========================================================
  // MAINTENANCE COSTS
  // =========================================================

  get maintenanceActualCost(): number {

    return this.maintenanceRequests
      .filter(request => request.status !== 'CANCELLED')
      .reduce(
        (total, request) =>
          total + this.toNumber(request.actualCost),
        0
      );
  }

  get maintenanceEstimatedCost(): number {

    return this.maintenanceRequests
      .filter(request => request.status !== 'CANCELLED')
      .reduce(
        (total, request) =>
          total + this.toNumber(request.estimatedCost),
        0
      );
  }

  get filteredMaintenanceEstimatedTotal(): number {

    return this.filteredMaintenance
      .filter(request => request.status !== 'CANCELLED')
      .reduce(
        (total, item) =>
          total + this.toNumber(item.estimatedCost),
        0
      );
  }

  get filteredMaintenanceActualTotal(): number {

    return this.filteredMaintenance
      .filter(request => request.status !== 'CANCELLED')
      .reduce(
        (total, item) =>
          total + this.toNumber(item.actualCost),
        0
      );
  }

  // =========================================================
  // DUE DATE MANAGEMENT
  // =========================================================

  get upcomingDueDates(): DueDateRecord[] {

    const today = this.startOfToday();

    const records: DueDateRecord[] = [];

    // RENT DUE DATES
    this.charges.forEach(charge => {

      if (
        !charge.dueDate ||
        charge.status === 'PAID' ||
        this.toNumber(charge.balance) <= 0
      ) {
        return;
      }

      if (!this.matchesProperty(charge.propertyName)) {
        return;
      }

      if (!this.matchesSearch([
        charge.tenantName,
        charge.propertyName,
        charge.unitNumber,
        charge.leaseCode
      ])) {
        return;
      }

      const due = this.parseDate(charge.dueDate);

      if (!due) {
        return;
      }

      records.push({
        id: `rent-${charge.id}`,
        title: 'Rent payment due',
        description: `${charge.unitNumber} · ${charge.leaseCode}`,
        date: charge.dueDate,
        category: 'RENT',
        propertyName: charge.propertyName,
        tenantName: charge.tenantName,
        amount: this.toNumber(charge.balance),
        status: this.getDueStatus(due, today)
      });
    });

    // LEASE EXPIRATION DATES
    this.leases.forEach(lease => {

      if (
        !lease.endDate ||
        lease.status !== 'ACTIVE'
      ) {
        return;
      }

      if (!this.matchesProperty(lease.propertyName)) {
        return;
      }

      if (!this.matchesSearch([
        lease.tenantName,
        lease.propertyName,
        lease.unitNumber,
        lease.leaseCode
      ])) {
        return;
      }

      const due = this.parseDate(lease.endDate);

      if (!due) {
        return;
      }

      records.push({
        id: `lease-${lease.id}`,
        title: 'Lease expiration',
        description: `${lease.unitNumber} · ${lease.leaseCode}`,
        date: lease.endDate,
        category: 'LEASE',
        propertyName: lease.propertyName,
        tenantName: lease.tenantName,
        amount: 0,
        status: this.getDueStatus(due, today)
      });
    });

    // MAINTENANCE DEADLINES
    this.maintenanceRequests.forEach(request => {

      if (
        !request.dueDate ||
        ['COMPLETED', 'CANCELLED'].includes(request.status)
      ) {
        return;
      }

      if (!this.matchesProperty(request.property)) {
        return;
      }

      if (!this.matchesSearch([
        request.title,
        request.reference,
        request.property,
        request.unit,
        request.tenant,
        request.category
      ])) {
        return;
      }

      const due = this.parseDate(request.dueDate);

      if (!due) {
        return;
      }

      records.push({
        id: `maintenance-${request.id}`,
        title: 'Maintenance deadline',
        description: request.title,
        date: request.dueDate,
        category: 'MAINTENANCE',
        propertyName: request.property,
        tenantName: request.tenant || 'Not assigned',
        amount: this.toNumber(request.estimatedCost),
        status: this.getDueStatus(due, today)
      });
    });

    return records.sort(
      (a, b) =>
        (this.parseDate(a.date)?.getTime() ?? 0) -
        (this.parseDate(b.date)?.getTime() ?? 0)
    );
  }

  private getDueStatus(
    dueDate: Date,
    today: Date
  ): DueDateRecord['status'] {

    const dueTime = dueDate.getTime();
    const todayTime = today.getTime();

    if (dueTime < todayTime) {
      return 'OVERDUE';
    }

    if (dueTime === todayTime) {
      return 'DUE';
    }

    return 'UPCOMING';
  }

  get overdueDueDateCount(): number {

    return this.upcomingDueDates.filter(
      item => item.status === 'OVERDUE'
    ).length;
  }

  get upcomingDueDateCount(): number {

    return this.upcomingDueDates.filter(
      item =>
        item.status === 'UPCOMING' ||
        item.status === 'DUE'
    ).length;
  }

  // =========================================================
  // FINANCIAL REPORTS
  // =========================================================

  get reportPayments(): TenantRentPaymentResponse[] {

    return this.filteredPayments.filter(payment =>
      payment.status === 'POSTED' &&
      this.isWithinSelectedPeriod(payment.receivedAt)
    );
  }

  get reportCharges(): TenantRentChargeResponse[] {

    return this.filteredCharges.filter(charge =>
      this.isWithinSelectedPeriod(charge.periodStart)
    );
  }

  get reportIncome(): number {

    return this.reportPayments.reduce(
      (total, payment) =>
        total + this.toNumber(payment.amount),
      0
    );
  }

  get reportRentCharged(): number {

    return this.reportCharges.reduce(
      (total, charge) =>
        total + this.toNumber(charge.amount),
      0
    );
  }

  get reportMaintenanceCost(): number {

    return this.filteredMaintenance
      .filter(request =>
        this.isWithinSelectedPeriod(request.reportedDate) &&
        request.status !== 'CANCELLED'
      )
      .reduce(
        (total, request) =>
          total + this.toNumber(request.actualCost),
        0
      );
  }

  get reportNetAfterMaintenance(): number {

    return this.reportIncome -
      this.reportMaintenanceCost;
  }

  get recentPayments(): TenantRentPaymentResponse[] {

    return [...this.filteredPayments]
      .sort((a, b) =>
        this.getTimestamp(b.receivedAt) -
        this.getTimestamp(a.receivedAt)
      )
      .slice(0, 6);
  }

  // =========================================================
  // PAYMENT MODAL
  // =========================================================

  openPaymentModal(leaseId?: number): void {

    this.paymentForm = {
      leaseId: leaseId ?? 0,
      paymentReference: '',
      amount: 0,
      paymentMethod: 'MPESA',
      notes: null
    };

    this.errorMessage = '';
    this.successMessage = '';

    this.showPaymentModal = true;
  }

  closePaymentModal(): void {

    if (this.paymentSubmitting) {
      return;
    }

    this.showPaymentModal = false;
    this.errorMessage = '';
  }

  submitPayment(): void {

    if (this.paymentSubmitting) {
      return;
    }

    const reference =
      this.paymentForm.paymentReference?.trim() ?? '';

    const amount = this.toNumber(this.paymentForm.amount);

    if (!this.paymentForm.leaseId) {
      this.errorMessage =
        'Please select a lease before recording the payment.';
      return;
    }

    if (!reference) {
      this.errorMessage =
        'Enter the payment reference.';
      return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      this.errorMessage =
        'Enter a valid payment amount greater than zero.';
      return;
    }

    this.paymentSubmitting = true;
    this.errorMessage = '';

    const request: TenantRentPaymentRequest = {
      ...this.paymentForm,
      paymentReference: reference,
      amount,
      notes: this.paymentForm.notes?.trim() || null
    };

    this.rentService.recordPayment(request)
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          this.paymentSubmitting = false;
        })
      )
      .subscribe({

        next: () => {

          this.showPaymentModal = false;

          this.successMessage =
            'Payment successfully recorded.';

          this.loadWorkspace(true);
        },

        error: error => {

          this.errorMessage =
            error?.error?.message ||
            error?.message ||
            'Unable to record the payment. Please try again.';
        }
      });
  }

  // =========================================================
  // PAYMENT REVERSAL
  // =========================================================

  openReverseModal(
    payment: TenantRentPaymentResponse
  ): void {

    if (payment.status !== 'POSTED') {
      return;
    }

    this.selectedPayment = payment;
    this.reverseReason = '';

    this.errorMessage = '';
    this.successMessage = '';

    this.showReverseModal = true;
    this.closeTransactionMenu();
  }

  closeReverseModal(): void {

    if (this.reversalSubmitting) {
      return;
    }

    this.showReverseModal = false;

    this.selectedPayment = null;
    this.reverseReason = '';

    this.errorMessage = '';
  }

  confirmReversePayment(): void {

    if (this.reversalSubmitting) {
      return;
    }

    if (!this.selectedPayment) {
      this.errorMessage =
        'No payment has been selected for reversal.';
      return;
    }

    const reason = this.reverseReason.trim();

    if (!reason) {
      this.errorMessage =
        'Enter a reason for reversing this payment.';
      return;
    }

    this.reversalSubmitting = true;
    this.errorMessage = '';

    const paymentId = this.selectedPayment.id;

    this.rentService.reversePayment(
      paymentId,
      reason
    )
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          this.reversalSubmitting = false;
        })
      )
      .subscribe({

        next: () => {

          this.showReverseModal = false;

          this.selectedPayment = null;
          this.reverseReason = '';

          this.successMessage =
            'Payment reversal completed successfully.';

          this.loadWorkspace(true);
        },

        error: error => {

          this.errorMessage =
            error?.error?.message ||
            error?.message ||
            'Unable to reverse this payment. Please try again.';
        }
      });
  }

  // =========================================================
  // TRANSACTION ACTION MENU
  // =========================================================

  toggleTransactionMenu(reference: string): void {

    if (!reference) {
      return;
    }

    this.activeTransactionMenu =
      this.activeTransactionMenu === reference
        ? null
        : reference;
  }

  closeTransactionMenu(): void {
    this.activeTransactionMenu = null;
  }

  // =========================================================
  // COPY PAYMENT REFERENCE
  // =========================================================

  copyPaymentReference(reference: string): void {

    if (!reference) {
      this.errorMessage = 'No transaction reference is available.';
      return;
    }

    if (!navigator.clipboard?.writeText) {
      this.errorMessage =
        'Clipboard access is unavailable in this browser.';
      return;
    }

    navigator.clipboard.writeText(reference)
      .then(() => {
        this.successMessage =
          'Transaction reference copied successfully.';
        this.errorMessage = '';
      })
      .catch(() => {
        this.errorMessage =
          'Unable to copy transaction reference.';
      });
  }

  // =========================================================
  // PAYMENT RECEIPT MODAL
  // =========================================================

  viewPaymentReceipt(
    payment: TenantRentPaymentResponse
  ): void {

    this.selectedPayment = payment;

    this.paymentReceiptModalOpen = true;

    this.closeTransactionMenu();
  }

  closePaymentReceiptModal(): void {

    this.paymentReceiptModalOpen = false;
  }

  // =========================================================
  // PRINT PAYMENT RECEIPT
  // =========================================================

  printPaymentReceipt(
    payment: TenantRentPaymentResponse
  ): void {

    this.selectedPayment = payment;

    this.paymentReceiptModalOpen = true;

    this.closeTransactionMenu();

    // Allow Angular to render the receipt before printing.
    setTimeout(() => {
      window.print();
    }, 300);
  }

  // =========================================================
  // TRANSACTION DETAILS MODAL
  // =========================================================

  viewTransactionDetails(
    payment: TenantRentPaymentResponse
  ): void {

    this.selectedPayment = payment;

    this.transactionDetailsModalOpen = true;

    this.closeTransactionMenu();
  }

  closeTransactionDetailsModal(): void {

    this.transactionDetailsModalOpen = false;
  }

  // =========================================================
  // REVERSAL DETAILS MODAL
  // =========================================================

  viewReversalDetails(
    payment: TenantRentPaymentResponse
  ): void {

    if (payment.status !== 'REVERSED') {
      return;
    }

    this.selectedPayment = payment;

    this.reversalDetailsModalOpen = true;

    this.closeTransactionMenu();
  }

  closeReversalDetailsModal(): void {

    this.reversalDetailsModalOpen = false;
  }

  // =========================================================
  // PRINT REVERSAL ADVICE
  // =========================================================

  printReversalAdvice(
    payment: TenantRentPaymentResponse
  ): void {

    if (payment.status !== 'REVERSED') {
      return;
    }

    this.selectedPayment = payment;

    this.reversalDetailsModalOpen = true;

    this.closeTransactionMenu();

    // Allow Angular to render the reversal advice before printing.
    setTimeout(() => {
      window.print();
    }, 300);
  }

  // =========================================================
  // FILTER MANAGEMENT
  // =========================================================

  clearFilters(): void {

    this.searchTerm = '';

    this.selectedProperty = 'ALL';

    this.paymentFilter = 'ALL';

    this.chargeFilter = 'ALL';

    this.selectedPeriod = 'ALL';
  }

  // =========================================================
  // CSV EXPORT
  // =========================================================

  exportPaymentsCsv(): void {

    const rows = this.filteredPayments;

    const headers = [
      'Payment Reference',
      'Tenant',
      'Lease',
      'Amount',
      'Method',
      'Status',
      'Received At'
    ];

    const data = rows.map(payment => [
      payment.paymentReference,
      payment.tenantName,
      payment.leaseCode,
      payment.amount,
      payment.paymentMethod,
      payment.status,
      payment.receivedAt
    ]);

    this.downloadCsv(
      'credicore-payments.csv',
      headers,
      data
    );
  }

  exportChargesCsv(): void {

    const headers = [
      'Tenant',
      'Property',
      'Unit',
      'Lease',
      'Period Start',
      'Due Date',
      'Charged',
      'Paid',
      'Balance',
      'Status'
    ];

    const data = this.filteredCharges.map(charge => [
      charge.tenantName,
      charge.propertyName,
      charge.unitNumber,
      charge.leaseCode,
      charge.periodStart,
      charge.dueDate,
      charge.amount,
      charge.paidAmount,
      charge.balance,
      charge.status
    ]);

    this.downloadCsv(
      'credicore-rent-charges.csv',
      headers,
      data
    );
  }

  downloadCsv(
    filename: string,
    headers: string[],
    rows: unknown[][]
  ): void {

    const escapeCsvValue = (value: unknown): string => {

      const text = String(value ?? '');

      return `"${text.replace(/"/g, '""')}"`;
    };

    const content = [
      headers.map(escapeCsvValue).join(','),

      ...rows.map(row =>
        row.map(escapeCsvValue).join(',')
      )
    ].join('\r\n');

    const blob = new Blob(
      ['\uFEFF' + content],
      {
        type: 'text/csv;charset=utf-8;'
      }
    );

    const url = URL.createObjectURL(blob);

    const anchor = document.createElement('a');

    anchor.href = url;
    anchor.download = filename;

    document.body.appendChild(anchor);

    anchor.click();

    anchor.remove();

    URL.revokeObjectURL(url);
  }

  // =========================================================
  // REPORT PRINTING
  // =========================================================

  printReport(): void {
    window.print();
  }

  // =========================================================
  // PERIOD FILTERING
  // =========================================================

  isWithinSelectedPeriod(
    value: string | null | undefined
  ): boolean {

    if (!value || this.selectedPeriod === 'ALL') {
      return true;
    }

    const date = this.parseDate(value);

    if (!date) {
      return false;
    }

    const now = new Date();

    if (this.selectedPeriod === 'MONTH') {

      return date.getFullYear() === now.getFullYear() &&
        date.getMonth() === now.getMonth();
    }

    if (this.selectedPeriod === 'QUARTER') {

      const currentQuarter =
        Math.floor(now.getMonth() / 3);

      const recordQuarter =
        Math.floor(date.getMonth() / 3);

      return date.getFullYear() === now.getFullYear() &&
        recordQuarter === currentQuarter;
    }

    if (this.selectedPeriod === 'YEAR') {

      return date.getFullYear() === now.getFullYear();
    }

    return true;
  }

  // =========================================================
  // DATE HELPERS
  // =========================================================

  private startOfToday(): Date {

    const today = new Date();

    today.setHours(0, 0, 0, 0);

    return today;
  }

  private parseDate(
    value: string | null | undefined
  ): Date | null {

    if (!value) {
      return null;
    }

    const normalizedValue = value.substring(0, 10);

    const date = new Date(
      `${normalizedValue}T00:00:00`
    );

    return Number.isNaN(date.getTime())
      ? null
      : date;
  }

  private getTimestamp(
    value: string | null | undefined
  ): number {

    if (!value) {
      return 0;
    }

    const timestamp = new Date(value).getTime();

    return Number.isNaN(timestamp)
      ? 0
      : timestamp;
  }

  // =========================================================
  // NUMBER AND CURRENCY HELPERS
  // =========================================================

  private toNumber(value: unknown): number {

    const number = Number(value);

    return Number.isFinite(number)
      ? number
      : 0;
  }

  formatCurrency(
    value: number | null | undefined
  ): string {

    return new Intl.NumberFormat('en-KE', {
      style: 'currency',
      currency: 'KES',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(this.toNumber(value));
  }

  formatDate(
    value: string | null | undefined
  ): string {

    if (!value) {
      return '—';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return '—';
    }

    return new Intl.DateTimeFormat('en-KE', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }).format(date);
  }

  // =========================================================
  // STATUS PRESENTATION
  // =========================================================

  getStatusClass(status: string): string {

    switch (status) {

      case 'PAID':
      case 'POSTED':
      case 'COMPLETED':
      case 'ACTIVE':
        return 'status-success';

      case 'OVERDUE':
      case 'REVERSED':
      case 'CANCELLED':
      case 'TERMINATED':
      case 'EXPIRED':
        return 'status-danger';

      case 'PARTIALLY_PAID':
      case 'IN_PROGRESS':
      case 'ASSIGNED':
        return 'status-warning';

      default:
        return 'status-neutral';
    }
  }

  // =========================================================
  // TRACKING
  // =========================================================

  trackById(
    index: number,
    item: { id: number | string }
  ): number | string {

    return item.id;
  }

  getPaymentPropertyName(payment: TenantRentPaymentResponse): string {
  const lease = this.leases.find(item => item.id === payment.leaseId);
  return lease?.propertyName || 'Not assigned';
}

getPaymentUnitName(payment: TenantRentPaymentResponse): string {
  const lease = this.leases.find(item => item.id === payment.leaseId);
  return lease?.unitNumber || 'Not assigned';
}

}
