
import { Component, OnDestroy, OnInit } from '@angular/core';
import { forkJoin, of, Subject } from 'rxjs';
import { catchError, takeUntil } from 'rxjs/operators';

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
type ChargeFilter = 'ALL' | 'OPEN' | 'PARTIALLY_PAID' | 'OVERDUE' | 'PAID';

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
  styleUrls: ['./tenant-financial-operations.component.css']
})
export class TenantFinancialOperationsComponent
  implements OnInit, OnDestroy {

  private readonly destroy$ = new Subject<void>();

  activeTab: FinancialTab = 'overview';

  loading = false;
  refreshing = false;
  errorMessage = '';
  successMessage = '';

  searchTerm = '';
  selectedProperty = 'ALL';
  selectedPeriod = 'ALL';
  paymentFilter: PaymentFilter = 'ALL';
  chargeFilter: ChargeFilter = 'ALL';

  showMoreMenu = false;
  showPaymentModal = false;
  showReverseModal = false;

  selectedPayment: TenantRentPaymentResponse | null = null;

  reverseReason = '';
  paymentSubmitting = false;
  reversalSubmitting = false;

  paymentForm: TenantRentPaymentRequest = {
    leaseId: 0,
    paymentReference: '',
    amount: 0,
    paymentMethod: 'MPESA',
    notes: null
  };

  paymentMethods: RentPaymentMethod[] = [
    'MPESA',
    'BANK_TRANSFER',
    'CASH',
    'OTHER'
  ];

  charges: TenantRentChargeResponse[] = [];
  payments: TenantRentPaymentResponse[] = [];
  leases: TenantRentLeaseOption[] = [];
  maintenanceRequests: TenantMaintenanceRequest[] = [];
  maintenanceStatistics: TenantMaintenanceStatistics | null = null;

  lastUpdated: Date | null = null;

  constructor(
    private readonly rentService: TenantRentService,
    private readonly leaseService: TenantLeaseService,
    private readonly maintenanceService: TenantMaintenanceService
  ) {}

 ngOnInit(): void {
  this.loadWorkspace();
  this.loadDetailedLeases();
}

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadWorkspace(isRefresh = false): void {
    if (this.loading) {
      return;
    }

    this.loading = true;
    this.refreshing = isRefresh;
    this.errorMessage = '';
    this.successMessage = '';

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
      maintenance: this.maintenanceService.getRequests().pipe(
        catchError(() => of([] as TenantMaintenanceRequest[]))
      ),
      maintenanceStatistics: this.maintenanceService.getStatistics().pipe(
        catchError(() => of(null))
      )
    })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: result => {
          this.charges = result.charges ?? [];
          this.payments = result.payments ?? [];
          this.leases = result.leases ?? [];
          this.maintenanceRequests = result.maintenance ?? [];
          this.maintenanceStatistics = result.maintenanceStatistics;
          this.lastUpdated = new Date();

          this.loading = false;
          this.refreshing = false;
        },
        error: () => {
          this.errorMessage =
            'Unable to load the financial workspace. Please try again.';
          this.loading = false;
          this.refreshing = false;
        }
      });
  }

  setTab(tab: FinancialTab): void {
    this.activeTab = tab;
    this.showMoreMenu = false;
    this.successMessage = '';
    this.errorMessage = '';
  }

  toggleMoreMenu(): void {
    this.showMoreMenu = !this.showMoreMenu;
  }

  closeMoreMenu(): void {
    this.showMoreMenu = false;
  }

  get propertyOptions(): string[] {
    const names = [
      ...this.charges.map(item => item.propertyName),
      ...this.leases.map(item => item.propertyName),
      ...this.maintenanceRequests.map(item => item.property)
    ];

    return [...new Set(names.filter(Boolean))].sort();
  }

  get filteredCharges(): TenantRentChargeResponse[] {
    return this.charges.filter(charge => {
      const search = this.searchTerm.toLowerCase().trim();

      const matchesSearch = !search || [
        charge.tenantName,
        charge.propertyName,
        charge.unitNumber,
        charge.leaseCode
      ].some(value => (value || '').toLowerCase().includes(search));

      const matchesProperty =
        this.selectedProperty === 'ALL' ||
        charge.propertyName === this.selectedProperty;

      const matchesStatus =
        this.chargeFilter === 'ALL' ||
        charge.status === this.chargeFilter;

      return matchesSearch && matchesProperty && matchesStatus;
    });
  }

  get filteredPayments(): TenantRentPaymentResponse[] {
    return this.payments.filter(payment => {
      const search = this.searchTerm.toLowerCase().trim();

      const matchesSearch = !search || [
        payment.tenantName,
        payment.paymentReference,
        payment.leaseCode,
        payment.paymentMethod
      ].some(value => (value || '').toLowerCase().includes(search));

      const matchesStatus =
        this.paymentFilter === 'ALL' ||
        payment.status === this.paymentFilter;

      return matchesSearch && matchesStatus;
    });
  }

  get filteredLeases(): TenantRentLeaseOption[] {
    return this.leases.filter(lease => {
      const search = this.searchTerm.toLowerCase().trim();

      const matchesSearch = !search || [
        lease.tenantName,
        lease.propertyName,
        lease.unitNumber,
        lease.leaseCode
      ].some(value => (value || '').toLowerCase().includes(search));

      const matchesProperty =
        this.selectedProperty === 'ALL' ||
        lease.propertyName === this.selectedProperty;

      return matchesSearch && matchesProperty;
    });
  }

  get filteredMaintenance(): TenantMaintenanceRequest[] {
    return this.maintenanceRequests.filter(request => {
      const search = this.searchTerm.toLowerCase().trim();

      const matchesSearch = !search || [
        request.title,
        request.reference,
        request.property,
        request.unit || '',
        request.tenant || '',
        request.category
      ].some(value => value.toLowerCase().includes(search));

      const matchesProperty =
        this.selectedProperty === 'ALL' ||
        request.property === this.selectedProperty;

      return matchesSearch && matchesProperty;
    });
  }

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
        (total, payment) => total + this.toNumber(payment.amount),
        0
      );
  }

  get totalReversedPayments(): number {
    return this.payments
      .filter(payment => payment.status === 'REVERSED')
      .reduce(
        (total, payment) => total + this.toNumber(payment.amount),
        0
      );
  }

  get totalOutstanding(): number {
    return this.charges.reduce(
      (total, charge) => total + Math.max(0, this.toNumber(charge.balance)),
      0
    );
  }

  get totalOverdue(): number {
    return this.charges
      .filter(charge => charge.status === 'OVERDUE')
      .reduce(
        (total, charge) => total + Math.max(0, this.toNumber(charge.balance)),
        0
      );
  }

  get totalAvailableCredit(): number {
    return this.charges.reduce(
      (total, charge) =>
        total + Math.max(
          0,
          this.toNumber(charge.paidAmount) - this.toNumber(charge.amount)
        ),
      0
    );
  }

  get collectionRate(): number {
    if (this.totalRentCharged <= 0) {
      return 0;
    }

    return Math.min(
      100,
      (this.totalPostedPayments / this.totalRentCharged) * 100
    );
  }

  get contractualDeposits(): number {
    return this.leases.reduce(
      (total, lease) => total + this.toNumber(lease.monthlyRent >= 0
        ? this.getLeaseDeposit(lease.id)
        : 0),
      0
    );
  }

  get activeLeaseCount(): number {
    return this.leases.filter(lease => lease.status === 'ACTIVE').length;
  }

  get overdueChargeCount(): number {
    return this.charges.filter(charge =>
      charge.status === 'OVERDUE' && charge.balance > 0
    ).length;
  }

  get openChargeCount(): number {
    return this.charges.filter(charge =>
      charge.status === 'OPEN' || charge.status === 'PARTIALLY_PAID'
    ).length;
  }

  get maintenanceActualCost(): number {
    return this.maintenanceRequests
      .filter(request => request.status !== 'CANCELLED')
      .reduce(
        (total, request) => total + this.toNumber(request.actualCost),
        0
      );
  }

  get maintenanceEstimatedCost(): number {
    return this.maintenanceRequests
      .filter(request => request.status !== 'CANCELLED')
      .reduce(
        (total, request) => total + this.toNumber(request.estimatedCost),
        0
      );
  }

  get upcomingDueDates(): DueDateRecord[] {
    const today = this.startOfToday();

    const records: DueDateRecord[] = [];

    this.charges.forEach(charge => {
      if (!charge.dueDate || charge.status === 'PAID') {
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
        amount: charge.balance,
        status: due < today ? 'OVERDUE' : due.getTime() === today.getTime()
          ? 'DUE'
          : 'UPCOMING'
      });
    });

    this.leases.forEach(lease => {
      if (!lease.endDate || lease.status !== 'ACTIVE') {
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
        status: due < today ? 'OVERDUE' : due.getTime() === today.getTime()
          ? 'DUE'
          : 'UPCOMING'
      });
    });

    this.maintenanceRequests.forEach(request => {
      if (!request.dueDate ||
          ['COMPLETED', 'CANCELLED'].includes(request.status)) {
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
        status: due < today ? 'OVERDUE' : due.getTime() === today.getTime()
          ? 'DUE'
          : 'UPCOMING'
      });
    });

    return records.sort(
      (a, b) => (this.parseDate(a.date)?.getTime() ?? 0) -
        (this.parseDate(b.date)?.getTime() ?? 0)
    );
  }

  get overdueDueDateCount(): number {
    return this.upcomingDueDates.filter(item =>
      item.status === 'OVERDUE'
    ).length;
  }

  get upcomingDueDateCount(): number {
    return this.upcomingDueDates.filter(item =>
      item.status === 'UPCOMING' || item.status === 'DUE'
    ).length;
  }

  get reportPayments(): TenantRentPaymentResponse[] {
    return this.payments.filter(payment =>
      payment.status === 'POSTED' &&
      this.isWithinSelectedPeriod(payment.receivedAt)
    );
  }

  get reportCharges(): TenantRentChargeResponse[] {
    return this.charges.filter(charge =>
      this.isWithinSelectedPeriod(charge.periodStart)
    );
  }

  get reportIncome(): number {
    return this.reportPayments.reduce(
      (total, payment) => total + this.toNumber(payment.amount),
      0
    );
  }

  get reportRentCharged(): number {
    return this.reportCharges.reduce(
      (total, charge) => total + this.toNumber(charge.amount),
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
        (total, request) => total + this.toNumber(request.actualCost),
        0
      );
  }

  get reportNetAfterMaintenance(): number {
    return this.reportIncome - this.reportMaintenanceCost;
  }

  get recentPayments(): TenantRentPaymentResponse[] {
    return [...this.payments]
      .sort((a, b) =>
        new Date(b.receivedAt).getTime() -
        new Date(a.receivedAt).getTime()
      )
      .slice(0, 6);
  }

  getLeaseDeposit(leaseId: number): number {
    const lease = this.leases.find(item => item.id === leaseId);

    // TenantRentLeaseOption does not expose depositAmount.
    // Contractual deposit values are therefore read from the
    // detailed lease response when that data is loaded.
    const detailedLease = this.detailedLeases.find(
      item => item.id === leaseId
    );

    return detailedLease
      ? this.toNumber(detailedLease.depositAmount)
      : 0;
  }

  detailedLeases: TenantLeaseResponse[] = [];

  loadDetailedLeases(): void {
    this.leaseService.getLeases()
      .pipe(
        catchError(() => of([] as TenantLeaseResponse[])),
        takeUntil(this.destroy$)
      )
      .subscribe(result => {
        this.detailedLeases = result ?? [];
      });
  }

  get totalContractualDeposits(): number {
    return this.detailedLeases.reduce(
      (total, lease) => total + this.toNumber(lease.depositAmount),
      0
    );
  }

  get depositLeaseCount(): number {
    return this.detailedLeases.filter(
      lease => lease.depositAmount > 0
    ).length;
  }

  openPaymentModal(leaseId?: number): void {
    this.paymentForm = {
      leaseId: leaseId ?? 0,
      paymentReference: '',
      amount: 0,
      paymentMethod: 'MPESA',
      notes: null
    };

    this.showPaymentModal = true;
    this.errorMessage = '';
    this.successMessage = '';
  }

  closePaymentModal(): void {
    if (!this.paymentSubmitting) {
      this.showPaymentModal = false;
    }
  }

  submitPayment(): void {
    if (
      !this.paymentForm.leaseId ||
      !this.paymentForm.paymentReference.trim() ||
      this.paymentForm.amount <= 0
    ) {
      this.errorMessage =
        'Select a lease and enter a valid reference and payment amount.';
      return;
    }

    this.paymentSubmitting = true;
    this.errorMessage = '';

    const request: TenantRentPaymentRequest = {
      ...this.paymentForm,
      paymentReference: this.paymentForm.paymentReference.trim(),
      notes: this.paymentForm.notes?.trim() || null
    };

    this.rentService.recordPayment(request)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.paymentSubmitting = false;
          this.showPaymentModal = false;
          this.successMessage = 'Payment successfully recorded.';
          this.loadWorkspace(true);
        },
        error: error => {
          this.paymentSubmitting = false;
          this.errorMessage =
            error?.message || 'Unable to record the payment.';
        }
      });
  }

  openReverseModal(payment: TenantRentPaymentResponse): void {
    if (payment.status !== 'POSTED') {
      return;
    }

    this.selectedPayment = payment;
    this.reverseReason = '';
    this.showReverseModal = true;
    this.errorMessage = '';
  }

  closeReverseModal(): void {
    if (!this.reversalSubmitting) {
      this.showReverseModal = false;
      this.selectedPayment = null;
    }
  }

  confirmReversePayment(): void {
    if (!this.selectedPayment || !this.reverseReason.trim()) {
      this.errorMessage = 'Enter a reason for reversing this payment.';
      return;
    }

    this.reversalSubmitting = true;
    this.errorMessage = '';

    this.rentService.reversePayment(
      this.selectedPayment.id,
      this.reverseReason.trim()
    )
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.reversalSubmitting = false;
          this.showReverseModal = false;
          this.selectedPayment = null;
          this.successMessage = 'Payment reversal completed.';
          this.loadWorkspace(true);
        },
        error: error => {
          this.reversalSubmitting = false;
          this.errorMessage =
            error?.message || 'Unable to reverse this payment.';
        }
      });
  }

  clearFilters(): void {
    this.searchTerm = '';
    this.selectedProperty = 'ALL';
    this.paymentFilter = 'ALL';
    this.chargeFilter = 'ALL';
    this.selectedPeriod = 'ALL';
  }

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

    this.downloadCsv('credicore-payments.csv', headers, data);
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

    this.downloadCsv('credicore-rent-charges.csv', headers, data);
  }

  printReport(): void {
    window.print();
  }

  downloadCsv(
    filename: string,
    headers: string[],
    rows: unknown[][]
  ): void {
    const escape = (value: unknown): string => {
      const text = String(value ?? '');
      return `"${text.replace(/"/g, '""')}"`;
    };

    const content = [
      headers.map(escape).join(','),
      ...rows.map(row => row.map(escape).join(','))
    ].join('\r\n');

    const blob = new Blob(
      ['\uFEFF' + content],
      { type: 'text/csv;charset=utf-8;' }
    );

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');

    anchor.href = url;
    anchor.download = filename;
    anchor.click();

    URL.revokeObjectURL(url);
  }

  isWithinSelectedPeriod(value: string | null | undefined): boolean {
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
      const currentQuarter = Math.floor(now.getMonth() / 3);
      const recordQuarter = Math.floor(date.getMonth() / 3);

      return date.getFullYear() === now.getFullYear() &&
        recordQuarter === currentQuarter;
    }

    if (this.selectedPeriod === 'YEAR') {
      return date.getFullYear() === now.getFullYear();
    }

    return true;
  }

  private startOfToday(): Date {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today;
  }

  private parseDate(value: string): Date | null {
    if (!value) {
      return null;
    }

    const date = new Date(`${value.substring(0, 10)}T00:00:00`);

    return Number.isNaN(date.getTime()) ? null : date;
  }

  private toNumber(value: unknown): number {
    const number = Number(value);
    return Number.isFinite(number) ? number : 0;
  }

  formatCurrency(value: number | null | undefined): string {
    return new Intl.NumberFormat('en-KE', {
      style: 'currency',
      currency: 'KES',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(this.toNumber(value));
  }

  formatDate(value: string | null | undefined): string {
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

  trackById(
    index: number,
    item: { id: number | string }
  ): number | string {
    return item.id;
  }

get filteredMaintenanceEstimatedTotal(): number {
  return this.filteredMaintenance.reduce(
    (sum, item) => sum + this.toNumber(item.estimatedCost),
    0
  );
}

get filteredMaintenanceActualTotal(): number {
  return this.filteredMaintenance.reduce(
    (sum, item) => sum + this.toNumber(item.actualCost),
    0
  );
}

}
