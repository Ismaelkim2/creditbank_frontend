import {
  Component,
  OnDestroy,
  OnInit,
  ChangeDetectionStrategy
} from '@angular/core';

import { forkJoin, of, Subject } from 'rxjs';
import { catchError, finalize, takeUntil } from 'rxjs/operators';

import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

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
import { Router } from '@angular/router';


type DocumentFormat = 'PDF' | 'EXCEL';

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
  changeDetection: ChangeDetectionStrategy.Default,
  standalone: false
})
export class TenantFinancialOperationsComponent
  implements OnInit, OnDestroy {

  private readonly destroy$ = new Subject<void>();

  // =========================================================
  // NAVIGATION
  // =========================================================

  activeTab: FinancialTab = 'payments';

  showMoreMenu = false;

  // =========================================================
  // DOCUMENT EXPORT PREFERENCES
  // =========================================================

  documentFormat: DocumentFormat = 'PDF';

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
  chargeFilter: ChargeFilter = 'OVERDUE';

  // =========================================================
  // PAYMENT MODAL
  // =========================================================

  showPaymentModal = false;
  paymentSubmitting = false;

  paymentForm: TenantRentPaymentRequest = {
    leaseId: 0,
    paymentReference: '',
    amount: 0,
    paymentMethod: 'CASH',
    notes: null
  };

  readonly paymentMethods: RentPaymentMethod[] = [
    'MPESA',
    'BANK_TRANSFER',
    'CASH',
    'OTHER'
  ];

  // =========================================================
  // PAYMENT REVERSAL
  // =========================================================

  showReverseModal = false;
  reversalSubmitting = false;

  selectedPayment: TenantRentPaymentResponse | null = null;

  reverseReason = '';

  // =========================================================
  // TRANSACTION MENU
  // =========================================================

  activeTransactionMenu: string | null = null;

  // =========================================================
  // TRANSACTION MODALS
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
    private readonly maintenanceService: TenantMaintenanceService,
    private router: Router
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

  const paymentSearch = this.paymentSearchTerm
    .trim()
    .toLowerCase();

  return this.payments.filter(payment => {

    const relatedLease = this.leases.find(
      lease => lease.id === payment.leaseId
    );

    const matchesGlobalSearch = this.matchesSearch([

      payment.tenantName,
      payment.paymentReference,
      payment.leaseCode,
      payment.paymentMethod,
      relatedLease?.propertyName,
      relatedLease?.unitNumber

    ]);

    const matchesPaymentSearch =
      !paymentSearch ||
      [

        payment.tenantName,
        payment.paymentReference,
        payment.leaseCode,
        payment.paymentMethod,
        payment.status,
        relatedLease?.propertyName,
        relatedLease?.unitNumber

      ].some(value =>
        String(value ?? '')
          .toLowerCase()
          .includes(paymentSearch)
      );

    const matchesProperty =
      this.selectedProperty === 'ALL' ||
      relatedLease?.propertyName === this.selectedProperty;

    const matchesStatus =
      this.paymentFilter === 'ALL' ||
      payment.status === this.paymentFilter;

    return matchesGlobalSearch &&
      matchesPaymentSearch &&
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
      (total, item) => total + this.toNumber(item.amount),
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


    this.leases.forEach(lease => {

      if (!lease.endDate || lease.status !== 'ACTIVE') {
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
      paymentMethod: 'CASH',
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

copiedPaymentReference: string | null = null;

private copyResetTimeout?: ReturnType<typeof setTimeout>;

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

      this.copiedPaymentReference = reference;

      this.successMessage =
        'Transaction reference copied successfully.';

      this.errorMessage = '';

      if (this.copyResetTimeout) {
        clearTimeout(this.copyResetTimeout);
      }

      this.copyResetTimeout = setTimeout(() => {
        this.copiedPaymentReference = null;
        this.copyResetTimeout = undefined;
      }, 5000);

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
  // PREMIUM PAYMENT RECEIPT PDF
  // =========================================================

  downloadPaymentReceipt(
    payment: TenantRentPaymentResponse
  ): void {

    const doc = this.createPaymentReceiptPdf(payment);

    const reference = this.safeFileName(
      payment.paymentReference || `PAYMENT-${payment.id}`
    );

    doc.save(`CrediCore-Receipt-${reference}.pdf`);

    this.successMessage =
      'Premium payment receipt downloaded successfully.';

    this.errorMessage = '';
  }


  printPaymentReceipt(
    payment: TenantRentPaymentResponse
  ): void {

    const doc = this.createPaymentReceiptPdf(payment);

    const pdfBlob = doc.output('blob');

    const pdfUrl = URL.createObjectURL(pdfBlob);

    const printWindow = window.open(pdfUrl, '_blank');

    if (!printWindow) {

      URL.revokeObjectURL(pdfUrl);

      this.errorMessage =
        'Your browser blocked the receipt window. Please allow pop-ups and try again.';

      return;
    }

    this.successMessage = 'Receipt opened for printing.';

    window.setTimeout(() => {
      URL.revokeObjectURL(pdfUrl);
    }, 60000);
  }




private createPaymentReceiptPdf(
  payment: TenantRentPaymentResponse
): jsPDF {

  // ---------------------------------------------------------
  // DOCUMENT CONFIGURATION
  // ---------------------------------------------------------

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a5'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  const margin = 12;
  const contentWidth = pageWidth - margin * 2;
  const rightEdge = pageWidth - margin;

  // CrediCore brand palette.
  const navy: [number, number, number] = [15, 38, 75];
  const blue: [number, number, number] = [37, 99, 190];
  const gold: [number, number, number] = [190, 151, 73];
  const text: [number, number, number] = [45, 58, 78];
  const muted: [number, number, number] = [111, 124, 143];
  const border: [number, number, number] = [225, 231, 239];
  const pale: [number, number, number] = [246, 249, 253];
  const green: [number, number, number] = [22, 128, 79];
  const red: [number, number, number] = [185, 55, 55];

  // ---------------------------------------------------------
  // PAYMENT INFORMATION
  // ---------------------------------------------------------

  const status = String(payment.status || 'UNKNOWN')
    .trim()
    .toUpperCase();

  const isPosted = status === 'POSTED';

  const reference = String(
    payment.paymentReference || `PAYMENT-${payment.id}`
  );

  const tenant = String(payment.tenantName || 'Not provided');

  const lease = String(payment.leaseCode || 'Not provided');

  const property = String(
    this.getPaymentPropertyName(payment) || 'Not provided'
  );

  const unit = String(
    this.getPaymentUnitName(payment) || 'Not provided'
  );

  const method = String(payment.paymentMethod || 'Not provided')
    .replace(/_/g, ' ');

  const amount = this.formatCurrency(payment.amount);

  const receivedDate = this.formatDateTime(payment.receivedAt);

  // ---------------------------------------------------------
  // PAGE BACKGROUND
  // ---------------------------------------------------------

  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  // ---------------------------------------------------------
  // PREMIUM BRAND HEADER
  // ---------------------------------------------------------

  doc.setFillColor(
    navy[0],
    navy[1],
    navy[2]
  );

  doc.rect(0, 0, pageWidth, 31, 'F');

  // Gold accent.
  doc.setFillColor(
    gold[0],
    gold[1],
    gold[2]
  );

  doc.rect(0, 0, 3, 31, 'F');

  // Brand name.
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(21);
  doc.setTextColor(255, 255, 255);

  doc.text('CrediCore', margin, 15);

  // Brand tagline.
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(213, 224, 240);

  doc.text(
    'INTELLIGENT MANAGEMENT PLATFORM',
    margin + 0.3,
    21
  );

  // Document title.
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);

  doc.text(
    'PAYMENT RECEIPT',
    rightEdge,
    13,
    { align: 'right' }
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(213, 224, 240);

  doc.text(
    'OFFICIAL ACKNOWLEDGEMENT',
    rightEdge,
    19,
    { align: 'right' }
  );

  // Gold divider.
  doc.setFillColor(
    gold[0],
    gold[1],
    gold[2]
  );

  doc.rect(margin, 35, contentWidth, 0.7, 'F');

  // ---------------------------------------------------------
  // RECEIPT TITLE AND REFERENCE
  // ---------------------------------------------------------

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(
    navy[0],
    navy[1],
    navy[2]
  );

  doc.text(
    'RENT PAYMENT RECEIPT',
    margin,
    45
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(
    muted[0],
    muted[1],
    muted[2]
  );

  doc.text(
    'Payment reference',
    margin,
    52
  );

  // Reference is kept clear of the status badge.
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(
    text[0],
    text[1],
    text[2]
  );

  const statusLabel = status;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);

  const pillWidth = Math.max(
    22,
    doc.getTextWidth(statusLabel) + 9
  );

  const pillX = rightEdge - pillWidth;
  const pillY = 48;

  const referenceAreaWidth = Math.max(
    35,
    pillX - margin - 5
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);

  const referenceLines = doc.splitTextToSize(
    reference,
    referenceAreaWidth
  );

  doc.text(
    referenceLines.slice(0, 2),
    margin,
    57
  );

  // ---------------------------------------------------------
  // PAYMENT STATUS BADGE
  // ---------------------------------------------------------

  if (isPosted) {
    doc.setFillColor(232, 247, 239);
  } else {
    doc.setFillColor(253, 240, 240);
  }

  doc.roundedRect(
    pillX,
    pillY,
    pillWidth,
    9,
    2,
    2,
    'F'
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);

  if (isPosted) {
    doc.setTextColor(
      green[0],
      green[1],
      green[2]
    );
  } else {
    doc.setTextColor(
      red[0],
      red[1],
      red[2]
    );
  }

  doc.text(
    statusLabel,
    pillX + pillWidth / 2,
    pillY + 5.8,
    { align: 'center' }
  );

  // ---------------------------------------------------------
  // AMOUNT RECEIVED PANEL
  // ---------------------------------------------------------

  const amountY = 68;
  const amountHeight = 30;

  doc.setFillColor(
    pale[0],
    pale[1],
    pale[2]
  );

  doc.roundedRect(
    margin,
    amountY,
    contentWidth,
    amountHeight,
    2.5,
    2.5,
    'F'
  );

  // Blue accent strip.
  doc.setFillColor(
    blue[0],
    blue[1],
    blue[2]
  );

  doc.roundedRect(
    margin,
    amountY,
    2,
    amountHeight,
    1,
    1,
    'F'
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(
    muted[0],
    muted[1],
    muted[2]
  );

  doc.text(
    'AMOUNT RECEIVED',
    margin + 7,
    amountY + 9
  );

  // Dynamically size the amount.
  let amountFontSize = 19;

  const amountWidth = contentWidth - 14;

  doc.setFont('helvetica', 'bold');

  while (amountFontSize > 11) {
    doc.setFontSize(amountFontSize);

    if (doc.getTextWidth(amount) <= amountWidth) {
      break;
    }

    amountFontSize--;
  }

  doc.setTextColor(
    navy[0],
    navy[1],
    navy[2]
  );

  doc.text(
    amount,
    margin + 7,
    amountY + 23
  );

  // ---------------------------------------------------------
  // DETAIL ROW HELPER
  // ---------------------------------------------------------

  const drawDetailRow = (
    label: string,
    value: string,
    y: number
  ): number => {

    const labelX = margin + 2;
    const valueX = margin + 43;
    const valueWidth = rightEdge - valueX;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(
      muted[0],
      muted[1],
      muted[2]
    );

    doc.text(
      label,
      labelX,
      y
    );

    const safeValue = String(
      value || 'Not provided'
    );

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(
      text[0],
      text[1],
      text[2]
    );

    const lines = doc.splitTextToSize(
      safeValue,
      valueWidth
    );

    const visibleLines = lines.slice(0, 2);

    doc.text(
      visibleLines,
      valueX,
      y
    );

    // Return the actual vertical space consumed.
    return Math.max(
      4,
      visibleLines.length * 3.5
    );
  };

  // ---------------------------------------------------------
  // SECTION HEADING HELPER
  // ---------------------------------------------------------

  const drawSectionHeading = (
    heading: string,
    y: number
  ): number => {

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(
      blue[0],
      blue[1],
      blue[2]
    );

    doc.text(
      heading,
      margin,
      y
    );

    doc.setDrawColor(
      border[0],
      border[1],
      border[2]
    );

    doc.setLineWidth(0.25);

    doc.line(
      margin,
      y + 2,
      rightEdge,
      y + 2
    );

    return y + 8;
  };

  // ---------------------------------------------------------
  // TRANSACTION DETAILS
  // ---------------------------------------------------------

  let y = 108;

  y = drawSectionHeading(
    'TRANSACTION DETAILS',
    y
  );

  y += drawDetailRow(
    'Date received',
    receivedDate,
    y
  ) + 2;

  y += drawDetailRow(
    'Payment method',
    method,
    y
  ) + 2;

  y += drawDetailRow(
    'Transaction ref.',
    reference,
    y
  ) + 5;

  // ---------------------------------------------------------
  // TENANT AND PROPERTY DETAILS
  // ---------------------------------------------------------

  y = drawSectionHeading(
    'TENANT & PROPERTY DETAILS',
    y
  );

  y += drawDetailRow(
    'Tenant',
    tenant,
    y
  ) + 2;

  y += drawDetailRow(
    'Lease reference',
    lease,
    y
  ) + 2;

  y += drawDetailRow(
    'Property',
    property,
    y
  ) + 2;

  y += drawDetailRow(
    'Unit',
    unit,
    y
  ) + 5;

  // ---------------------------------------------------------
  // ACKNOWLEDGEMENT PANEL
  // ---------------------------------------------------------

  const footerY = pageHeight - 10;
  const footerLineY = footerY - 4;

  const acknowledgementHeight = 13;

  // Keep acknowledgement safely above the footer.
  const acknowledgementY = Math.min(
    y + 1,
    footerLineY - acknowledgementHeight - 3
  );

  doc.setFillColor(247, 249, 252);

  doc.roundedRect(
    margin,
    acknowledgementY,
    contentWidth,
    acknowledgementHeight,
    2,
    2,
    'F'
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(
    navy[0],
    navy[1],
    navy[2]
  );

  const acknowledgement = isPosted
    ? 'Thank you for your payment.'
    : `Payment status: ${status}`;

  doc.text(
    acknowledgement,
    margin + 4,
    acknowledgementY + 5
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.8);
  doc.setTextColor(
    muted[0],
    muted[1],
    muted[2]
  );

  doc.text(
    'This receipt acknowledges the transaction recorded in CrediCore PropertyHub.',
    margin + 4,
    acknowledgementY + 9.5
  );

  // ---------------------------------------------------------
  // PREMIUM FOOTER
  // ---------------------------------------------------------

  doc.setDrawColor(
    border[0],
    border[1],
    border[2]
  );

  doc.setLineWidth(0.25);

  doc.line(
    margin,
    footerLineY,
    rightEdge,
    footerLineY
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6);
  doc.setTextColor(
    navy[0],
    navy[1],
    navy[2]
  );

  doc.text(
    'CrediCore Technologies',
    margin,
    footerY
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.8);
  doc.setTextColor(
    muted[0],
    muted[1],
    muted[2]
  );

  doc.text(
    'Generated electronically',
    rightEdge,
    footerY,
    { align: 'right' }
  );

  // ---------------------------------------------------------
  // RETURN GENERATED RECEIPT
  // ---------------------------------------------------------

  return doc;
}



  private getPdfTableFinalY(doc: jsPDF): number {

    const table = (doc as any).lastAutoTable;

    return table?.finalY ?? 130;
  }



exportPaymentsCsv(): void {
  this.exportPayments('PDF');
}

exportPayments(
  format: DocumentFormat = this.documentFormat,
  rows: TenantRentPaymentResponse[] = this.filteredPayments,
  selectedColumns?: string[]
): void {

  if (!rows.length) {
    this.errorMessage =
      'There are no payment records matching the selected criteria.';
    return;
  }

  // Available statement fields and their corresponding values.
  const columnDefinitions: Record<
    string,
    { label: string; value: (payment: TenantRentPaymentResponse) => unknown }
  > = {

    reference: {
      label: 'Payment Reference',
      value: payment => payment.paymentReference || ''
    },

    tenant: {
      label: 'Tenant',
      value: payment => payment.tenantName || ''
    },

    lease: {
      label: 'Lease Reference',
      value: payment => payment.leaseCode || ''
    },

    property: {
      label: 'Property',
      value: payment => this.getPaymentPropertyName(payment)
    },

    unit: {
      label: 'Unit',
      value: payment => this.getPaymentUnitName(payment)
    },

    amount: {
      label: 'Amount (KES)',
      value: payment => this.toNumber(payment.amount)
    },

    method: {
      label: 'Payment Method',
      value: payment => payment.paymentMethod || ''
    },

    status: {
      label: 'Payment Status',
      value: payment => payment.status || ''
    },

    receivedAt: {
      label: 'Date Received',
      value: payment => payment.receivedAt
        ? this.formatDateTime(payment.receivedAt)
        : ''
    },

    notes: {
      label: 'Notes',
      value: payment => (payment as any).notes || ''
    }

  };

  // Use the selected columns, or all available columns
  // when this method is called from an existing export action.
  const columnKeys = selectedColumns?.length
    ? selectedColumns
    : Object.keys(columnDefinitions);

  // Resolve the selected columns.
  const definitions = columnKeys
    .map(key => columnDefinitions[key])
    .filter(
      (definition): definition is {
        label: string;
        value: (payment: TenantRentPaymentResponse) => unknown;
      } => !!definition
    );

  if (!definitions.length) {
    this.errorMessage =
      'Please select at least one valid statement column.';
    return;
  }

  const headers = definitions.map(
    definition => definition.label
  );

  const data: unknown[][] = rows.map(payment =>
    definitions.map(definition =>
      definition.value(payment)
    )
  );

  const filename = 'CrediCore-Payment-Statement';

  if (format === 'EXCEL') {

    this.downloadExcel(
      filename,
      headers,
      data
    );

  } else {

    this.downloadStatementPdf(
      filename,
      'PAYMENT STATEMENT',
      headers,
      data,
      'Payment transactions'
    );

  }

  this.successMessage =
    `Payment statement exported successfully as ${format}.`;

  this.errorMessage = '';
}



  // =========================================================
  // RENT CHARGE / ARREARS EXPORT
  // =========================================================

  exportChargesCsv(): void {
    this.exportCharges('PDF');
  }


  exportCharges(
    format: DocumentFormat = this.documentFormat
  ): void {

    const rows = this.filteredCharges;

    if (!rows.length) {

      this.errorMessage =
        'There are no rent charge records to export.';

      return;
    }

    const headers = [

      'Tenant',
      'Property',
      'Unit',
      'Lease Reference',
      'Period Start',
      'Due Date',
      'Amount Charged (KES)',
      'Paid (KES)',
      'Outstanding Balance (KES)',
      'Status'

    ];

    const data: unknown[][] = rows.map(charge => [

      charge.tenantName || '',
      charge.propertyName || '',
      charge.unitNumber || '',
      charge.leaseCode || '',
      charge.periodStart || '',
      charge.dueDate || '',

      this.toNumber(charge.amount),

      this.toNumber(charge.paidAmount),

      this.toNumber(charge.balance),

      charge.status || ''

    ]);

    const filename = 'CrediCore-Rent-Charge-Statement';

    if (format === 'EXCEL') {

      this.downloadExcel(
        filename,
        headers,
        data
      );

    } else {

      this.downloadStatementPdf(
        filename,
        'RENT CHARGE STATEMENT',
        headers,
        data,
        'Rental obligations and balances'
      );
    }

    this.successMessage =
      `Rent charge statement exported successfully as ${format}.`;

    this.errorMessage = '';
  }


  // =========================================================
  // PREMIUM FINANCIAL STATEMENT PDF
  // =========================================================

  private downloadStatementPdf(
    filename: string,
    title: string,
    headers: string[],
    rows: unknown[][],
    description: string
  ): void {

    const doc = new jsPDF({

      orientation: 'landscape',
      unit: 'mm',
      format: 'a4'

    });

    const pageWidth = doc.internal.pageSize.getWidth();

    const margin = 12;

    // HEADER BACKGROUND

    doc.setFillColor(247, 250, 255);

    doc.rect(0, 0, pageWidth, 37, 'F');

    doc.setFillColor(37, 99, 190);

    doc.rect(0, 0, 3, 37, 'F');

    // BRAND

    doc.setFont('helvetica', 'bold');

    doc.setFontSize(22);

    doc.setTextColor(19, 48, 91);

    doc.text('CrediCore', margin, 17);

    doc.setFont('helvetica', 'normal');

    doc.setFontSize(7);

    doc.setTextColor(105, 119, 139);

    doc.text(
      'PROPERTYHUB | FINANCIAL MANAGEMENT',
      margin,
      23
    );

    // REPORT TITLE

    doc.setFont('helvetica', 'bold');

    doc.setFontSize(13);

    doc.setTextColor(19, 48, 91);

    doc.text(
      title,
      pageWidth - margin,
      16,
      { align: 'right' }
    );

    doc.setFont('helvetica', 'normal');

    doc.setFontSize(8);

    doc.setTextColor(105, 119, 139);

    doc.text(
      description,
      pageWidth - margin,
      23,
      { align: 'right' }
    );

    // REPORT METADATA

    doc.setFontSize(8);

    doc.text(
      `Generated: ${this.formatDateTime(new Date().toISOString())}`,
      margin,
      45
    );

    doc.text(
      `Property: ${
        this.selectedProperty === 'ALL'
          ? 'All properties'
          : this.selectedProperty
      }`,
      pageWidth - margin,
      45,
      { align: 'right' }
    );

    // TABLE

    autoTable(doc, {

      startY: 51,

      head: [headers],

      body: rows.map(row =>
        row.map(value => String(value ?? '—'))
      ),

      theme: 'striped',

      margin: {

        left: margin,
        right: margin,
        bottom: 20

      },

      styles: {

        font: 'helvetica',
        fontSize: 7,
        cellPadding: 2.5,
        overflow: 'linebreak',
        textColor: [35, 50, 72]

      },

      headStyles: {

        fillColor: [19, 48, 91],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7

      },

      alternateRowStyles: {

        fillColor: [246, 249, 253]

      },

      didDrawPage: () => {

        const pageHeight =
          doc.internal.pageSize.getHeight();

        doc.setDrawColor(220, 228, 238);

        doc.line(
          margin,
          pageHeight - 13,
          pageWidth - margin,
          pageHeight - 13
        );

        doc.setFontSize(7);

        doc.setTextColor(105, 119, 139);

        doc.text(
          'CrediCore Technologies | PropertyHub',
          margin,
          pageHeight - 8
        );

        doc.text(
          `Page ${doc.getCurrentPageInfo().pageNumber}`,
          pageWidth - margin,
          pageHeight - 8,
          { align: 'right' }
        );
      }
    });

    doc.save(`${filename}.pdf`);
  }


  // =========================================================
  // EXCEL WORKBOOK EXPORT
  // =========================================================

  private downloadExcel(
    filename: string,
    headers: string[],
    rows: unknown[][]
  ): void {

    const worksheet = XLSX.utils.aoa_to_sheet([

      ['CREDICORE TECHNOLOGIES'],

      ['PROPERTYHUB FINANCIAL MANAGEMENT'],

      [filename.replace(/-/g, ' ')],

      [
        `Generated: ${this.formatDateTime(new Date().toISOString())}`
      ],

      [],

      headers,

      ...rows

    ]);

    worksheet['!cols'] = headers.map(header => ({

      wch: Math.max(header.length + 4, 18)

    }));

    const workbook = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(
      workbook,
      worksheet,
      'Financial Statement'
    );

    XLSX.writeFile(
      workbook,
      `${filename}.xlsx`
    );
  }


  // =========================================================
  // SAFE DOCUMENT FILENAMES
  // =========================================================

  private safeFileName(value: string): string {

    return value

      .replace(/[^a-zA-Z0-9_-]/g, '-')

      .replace(/-+/g, '-')

      .substring(0, 80);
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
// PRINT REVERSAL ADVICE — DEDICATED PDF
// =========================================================

printReversalAdvice(
  payment: TenantRentPaymentResponse
): void {

  if (payment.status !== 'REVERSED') {
    return;
  }

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a5'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 12;
  const contentWidth = pageWidth - margin * 2;

  const navy: [number, number, number] = [15, 38, 75];
  const blue: [number, number, number] = [37, 99, 190];
  const red: [number, number, number] = [185, 55, 55];
  const text: [number, number, number] = [45, 58, 78];
  const muted: [number, number, number] = [111, 124, 143];

  // Header
  doc.setFillColor(...navy);
  doc.rect(0, 0, pageWidth, 30, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(21);
  doc.setTextColor(255, 255, 255);
  doc.text('CrediCore', margin, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.text('PROPERTYHUB | FINANCIAL MANAGEMENT', margin, 22);

  // Document title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...red);
  doc.text('PAYMENT REVERSAL ADVICE', margin, 42);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...muted);
  doc.text('OFFICIAL TRANSACTION REVERSAL RECORD', margin, 49);

  // Status panel
  doc.setFillColor(253, 240, 240);
  doc.roundedRect(margin, 56, contentWidth, 17, 2, 2, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...red);
  doc.text('TRANSACTION STATUS: REVERSED', margin + 5, 66);

  // Details
  const details: [string, string][] = [
    ['Original payment reference', payment.paymentReference || 'Not provided'],
    ['Tenant', payment.tenantName || 'Not provided'],
    ['Lease reference', payment.leaseCode || 'Not provided'],
    ['Property', this.getPaymentPropertyName(payment)],
    ['Unit', this.getPaymentUnitName(payment)],
    ['Original payment method', payment.paymentMethod || 'Not provided'],
    ['Original payment date', this.formatDateTime(payment.receivedAt)],
    ['Reversed transaction amount', this.formatCurrency(payment.amount)],
    ['Transaction status', payment.status]
  ];

  let y = 85;

  details.forEach(([label, value]) => {

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...muted);
    doc.text(label, margin, y);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...text);

    const lines = doc.splitTextToSize(
      String(value || 'Not provided'),
      contentWidth - 48
    );

    doc.text(lines.slice(0, 2), margin + 48, y);

    y += Math.max(8, lines.slice(0, 2).length * 4 + 3);
  });

  // Advisory note
  y += 4;

  doc.setFillColor(246, 249, 253);
  doc.roundedRect(margin, y, contentWidth, 19, 2, 2, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(...navy);
  doc.text('REVERSAL NOTICE', margin + 4, y + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(...text);

  doc.text(
    doc.splitTextToSize(
      'This advice records a payment transaction marked as reversed in CrediCore PropertyHub. Retain it for financial audit and reconciliation purposes.',
      contentWidth - 8
    ),
    margin + 4,
    y + 11
  );

  // Footer
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6);
  doc.setTextColor(...navy);

  doc.text(
    'CrediCore Technologies',
    margin,
    199
  );

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...muted);

  doc.text(
    'Generated electronically',
    pageWidth - margin,
    199,
    { align: 'right' }
  );

  // Open only the generated PDF
  const pdfBlob = doc.output('blob');
  const pdfUrl = URL.createObjectURL(pdfBlob);

  const printWindow = window.open(pdfUrl, '_blank');

  if (!printWindow) {
    URL.revokeObjectURL(pdfUrl);

    this.errorMessage =
      'Your browser blocked the PDF window. Please allow pop-ups and try again.';

    return;
  }

  this.successMessage = 'Reversal advice opened successfully.';

  window.setTimeout(() => {
    URL.revokeObjectURL(pdfUrl);
  }, 60000);
}


  // =========================================================
  // FILTER MANAGEMENT
  // =========================================================

  clearFilters(): void {

    this.searchTerm = '';

     this.paymentSearchTerm = '';

    this.selectedProperty = 'ALL';

    this.paymentFilter = 'ALL';

    this.chargeFilter = 'OVERDUE';

    this.selectedPeriod = 'ALL';
  }


// navigate to main report summary

  SummaryReport(): void {
    this.router.navigate(['app/tenant/portfolio-activity'])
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


  formatDateTime(
    value: string | Date | null | undefined
  ): string {

    if (!value) {
      return 'Not available';
    }

    const date = value instanceof Date
      ? value
      : new Date(value);

    if (Number.isNaN(date.getTime())) {
      return 'Not available';
    }

    return new Intl.DateTimeFormat('en-KE', {

      dateStyle: 'long',
      timeStyle: 'medium',
      timeZone: 'Africa/Nairobi'

    }).format(date);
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


  // =========================================================
  // PAYMENT PROPERTY AND UNIT HELPERS
  // =========================================================

  getPaymentPropertyName(
    payment: TenantRentPaymentResponse
  ): string {

    const lease = this.leases.find(
      item => item.id === payment.leaseId
    );

    return lease?.propertyName || 'Not assigned';
  }


  getPaymentUnitName(
    payment: TenantRentPaymentResponse
  ): string {

    const lease = this.leases.find(
      item => item.id === payment.leaseId
    );

    return lease?.unitNumber || 'Not assigned';
  }


paymentSearchTerm = '';

paymentStatementDialogOpen = false;

paymentStatementFormat: 'PDF' | 'EXCEL' = 'PDF';

paymentStatementFrom = '';
paymentStatementTo = '';

paymentStatementColumns = [
  { key: 'reference', label: 'Payment Reference', selected: true },
  { key: 'tenant', label: 'Tenant Name', selected: true },
  { key: 'lease', label: 'Lease Reference', selected: true },
  { key: 'property', label: 'Property', selected: true },
  { key: 'unit', label: 'Unit', selected: true },
  { key: 'amount', label: 'Amount', selected: true },
  { key: 'method', label: 'Payment Method', selected: true },
  { key: 'status', label: 'Payment Status', selected: true },
  { key: 'receivedAt', label: 'Date Received', selected: true },
  { key: 'notes', label: 'Notes', selected: false }
];

get selectedPaymentStatementColumnCount(): number {
  return this.paymentStatementColumns.filter(
    column => column.selected
  ).length;
}

get allPaymentStatementColumnsSelected(): boolean {
  return this.paymentStatementColumns.every(
    column => column.selected
  );
}

get paymentStatementPreviewCount(): number {
  return this.getPaymentStatementPayments().length;
}


get canExportPaymentStatement(): boolean {

  const validDateRange =
    !!this.paymentStatementTo &&
    (
      !this.paymentStatementFrom ||
      this.paymentStatementFrom <= this.paymentStatementTo
    );

  return (
    this.selectedPaymentStatementColumnCount > 0 &&
    this.paymentStatementPreviewCount > 0 &&
    validDateRange
  );
}


openPaymentStatementDialog(): void {
  const today = new Date();

  this.paymentStatementTo = this.toLocalDateInput(today);

  const firstDay = new Date(
    today.getFullYear(),
    today.getMonth(),
    1
  );

  this.paymentStatementFrom = this.toLocalDateInput(firstDay);

  this.paymentStatementFormat = 'PDF';

  this.paymentStatementColumns.forEach(column => {
    column.selected = true;
  });

  this.paymentStatementDialogOpen = true;
}

closePaymentStatementDialog(): void {
  this.paymentStatementDialogOpen = false;
}

private toLocalDateInput(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

setPaymentStatementPeriod(
  period: 'ALL' | 'MONTH' | 'QUARTER' | 'YEAR'
): void {

  const today = new Date();

  const year = today.getFullYear();
  const month = today.getMonth();

  let startDate: Date;

  switch (period) {
    case 'ALL':
      this.paymentStatementFrom = '';
      this.paymentStatementTo = this.toLocalDateInput(today);
      return;

    case 'MONTH':
      startDate = new Date(year, month, 1);
      break;

    case 'QUARTER': {
      const quarterStartMonth = Math.floor(month / 3) * 3;
      startDate = new Date(year, quarterStartMonth, 1);
      break;
    }

    case 'YEAR':
      startDate = new Date(year, 0, 1);
      break;
  }

  this.paymentStatementFrom = this.toLocalDateInput(startDate);
  this.paymentStatementTo = this.toLocalDateInput(today);
}

toggleAllPaymentStatementColumns(): void {
  const selectAll = !this.allPaymentStatementColumnsSelected;

  this.paymentStatementColumns.forEach(column => {
    column.selected = selectAll;
  });
}

private getPaymentStatementPayments(): TenantRentPaymentResponse[] {

  return this.filteredPayments.filter(payment => {

    const paymentDate = new Date(payment.receivedAt);

    if (isNaN(paymentDate.getTime())) {
      return false;
    }

    const paymentDay = this.toLocalDateInput(paymentDate);

    const matchesFrom =
      !this.paymentStatementFrom ||
      paymentDay >= this.paymentStatementFrom;

    const matchesTo =
      !this.paymentStatementTo ||
      paymentDay <= this.paymentStatementTo;

    return matchesFrom && matchesTo;
  });
}

generatePaymentStatement(): void {

  if (!this.canExportPaymentStatement) {
    return;
  }

  // Export only the selected date range and status-filtered records.
  const statementPayments = this.getPaymentStatementPayments();

  const selectedColumns = this.paymentStatementColumns
    .filter(column => column.selected)
    .map(column => column.key);

  this.exportPayments(
    this.paymentStatementFormat,
    statementPayments,
    selectedColumns
  );

  this.closePaymentStatementDialog();
}


// =========================================================
// PAYMENT METHOD BRAND PRESENTATION
// =========================================================

getPaymentMethodLabel(method: string | null | undefined): string {

  const normalized = String(method || '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');

  const labels: Record<string, string> = {
    MPESA: 'M-Pesa',
    BANK_TRANSFER: 'Bank Transfer',
    CASH: 'Cash',
    OTHER: 'Other'
  };

  return labels[normalized] || 'Other';
}


getPaymentMethodIcon(method: string | null | undefined): string {

  const normalized = String(method || '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');

  const icons: Record<string, string> = {
    MPESA: 'fa-solid fa-mobile-screen-button',
    BANK_TRANSFER: 'fa-solid fa-building-columns',
    CASH: 'fa-solid fa-money-bill-wave',
    OTHER: 'fa-solid fa-wallet'
  };

  return icons[normalized] || 'fa-solid fa-wallet';
}


getPaymentMethodClass(method: string | null | undefined): string {

  const normalized = String(method || '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');

  const classes: Record<string, string> = {
    MPESA: 'payment-method-mpesa',
    BANK_TRANSFER: 'payment-method-bank',
    CASH: 'payment-method-cash',
    OTHER: 'payment-method-other'
  };

  return classes[normalized] || 'payment-method-other';
}


}