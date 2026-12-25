
import { Component, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import {
  Subject,
  forkJoin,
  finalize,
  takeUntil
} from 'rxjs';

import {
  TenantRentService,
  TenantRentChargeResponse,
  TenantRentPaymentResponse,
  TenantRentPaymentRequest,
  TenantRentLeaseOption,
  RentChargeStatus,
  RentPaymentMethod
} from '../services/tenant-rent.service';

type RentView = 'CHARGES' | 'PAYMENTS' | 'STATEMENT';
type ChargeFilter = 'ALL' | RentChargeStatus;
type PaymentFilter = 'ALL' | 'POSTED' | 'REVERSED';

interface RentStatementEntry {
  date: string;
  description: string;
  reference: string;
  debit: number;
  credit: number;
  type: 'CHARGE' | 'PAYMENT';
}

@Component({
    selector: 'app-tenant-rent-management',
    templateUrl: './tenant-rent-management.component.html',
    styleUrls: ['./tenant-rent-management.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class TenantRentManagementComponent implements OnInit, OnDestroy {
  private readonly destroy$ = new Subject<void>();

  paymentForm!: FormGroup;
  reversalForm!: FormGroup;

  charges: TenantRentChargeResponse[] = [];
  payments: TenantRentPaymentResponse[] = [];
  leases: TenantRentLeaseOption[] = [];

  activeView: RentView = 'CHARGES';
  chargeFilter: ChargeFilter = 'ALL';
  paymentFilter: PaymentFilter = 'ALL';

  chargeSearch = '';
  paymentSearch = '';

  tenantFilter = '';
  propertyFilter = '';
  unitFilter = '';
  paymentMethodFilter: 'ALL' | RentPaymentMethod = 'ALL';

  chargeDateFrom = '';
  chargeDateTo = '';
  paymentDateFrom = '';
  paymentDateTo = '';

  statementLeaseId: number | null = null;

  loading = false;
  savingPayment = false;
  reversingPayment = false;

  pageError = '';
  paymentError = '';
  paymentSuccess = '';
  reversalError = '';
  reversalSuccess = '';

  selectedPaymentForReversal: TenantRentPaymentResponse | null = null;

  readonly paymentMethods: {
    value: RentPaymentMethod;
    label: string;
  }[] = [
    { value: 'MPESA', label: 'M-Pesa' },
    { value: 'BANK_TRANSFER', label: 'Bank transfer' },
    { value: 'CASH', label: 'Cash' },
    { value: 'OTHER', label: 'Other' }
  ];

  constructor(
    private readonly fb: FormBuilder,
    private readonly rentService: TenantRentService
  ) {}

  ngOnInit(): void {
    this.buildForms();
    this.loadData();
  }

  private buildForms(): void {
    this.paymentForm = this.fb.group({
      leaseId: [null, Validators.required],
      paymentReference: [
        '',
        [Validators.required, Validators.maxLength(100)]
      ],
      amount: [
        null,
        [Validators.required, Validators.min(0.01)]
      ],
      paymentMethod: ['MPESA', Validators.required],
      notes: ['', Validators.maxLength(1000)]
    });

    this.reversalForm = this.fb.group({
      reason: ['', [Validators.required, Validators.maxLength(500)]]
    });
  }

  loadData(): void {
    if (this.loading) {
      return;
    }

    this.loading = true;
    this.pageError = '';

    forkJoin({
      charges: this.rentService.getCharges(),
      payments: this.rentService.getPayments(),
      leases: this.rentService.getLeases()
    })
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => this.loading = false)
      )
      .subscribe({
        next: result => {
          this.charges = result.charges || [];
          this.payments = result.payments || [];
          this.leases = result.leases || [];

          if (
            this.statementLeaseId &&
            !this.leases.some(lease => lease.id === this.statementLeaseId)
          ) {
            this.statementLeaseId = null;
          }
        },
        error: error => {
          this.pageError = this.errorMessage(error);
        }
      });
  }

  get activeLeases(): TenantRentLeaseOption[] {
    return this.leases.filter(lease => lease.status === 'ACTIVE');
  }

  get totalCharged(): number {
    return this.charges.reduce(
      (sum, charge) => sum + this.money(charge.amount), 0
    );
  }

  /** Amount actually applied to rent charges. */
  get totalAllocated(): number {
    return this.charges.reduce(
      (sum, charge) => sum + this.money(charge.paidAmount), 0
    );
  }

  /** Total posted funds received, including any unallocated credit. */
  get postedPaymentsTotal(): number {
    return this.payments
      .filter(payment => payment.status === 'POSTED')
      .reduce((sum, payment) => sum + this.money(payment.amount), 0);
  }

  get totalOutstanding(): number {
    return this.charges.reduce(
      (sum, charge) => sum + Math.max(0, this.money(charge.balance)), 0
    );
  }

  get overdueCharges(): TenantRentChargeResponse[] {
    const today = this.localDateString();

    return this.charges.filter(charge =>
      this.money(charge.balance) > 0 &&
      !!charge.dueDate &&
      charge.dueDate < today &&
      charge.status !== 'PAID'
    );
  }

  get overdueBalance(): number {
    return this.overdueCharges.reduce(
      (sum, charge) => sum + Math.max(0, this.money(charge.balance)), 0
    );
  }

  get reversedPaymentsTotal(): number {
    return this.payments
      .filter(payment => payment.status === 'REVERSED')
      .reduce((sum, payment) => sum + this.money(payment.amount), 0);
  }

  get totalAvailableCredit(): number {
    return this.payments
      .filter(payment => payment.status === 'POSTED')
      .reduce((sum, payment) => sum + this.unallocatedCredit(payment), 0);
  }

  get paymentsWithAvailableCredit(): TenantRentPaymentResponse[] {
    return this.payments.filter(
      payment => this.unallocatedCredit(payment) > 0
    );
  }

  get collectionRate(): number {
    return this.totalCharged > 0
      ? Math.min(100, (this.totalAllocated / this.totalCharged) * 100)
      : 0;
  }

  get paidChargeCount(): number {
    return this.charges.filter(charge => charge.status === 'PAID').length;
  }

  get partiallyPaidChargeCount(): number {
    return this.charges.filter(
      charge => charge.status === 'PARTIALLY_PAID'
    ).length;
  }

  get openChargeCount(): number {
    return this.charges.filter(
      charge => charge.status === 'OPEN'
    ).length;
  }

  get overdueChargeCount(): number {
    return this.overdueCharges.length;
  }

  get ageingBuckets(): {
    label: string;
    count: number;
    balance: number;
    key: string;
  }[] {
    const today = new Date(this.localDateString() + 'T00:00:00');

    const buckets = [
      { label: '1–30 days', key: '1-30', min: 1, max: 30 },
      { label: '31–60 days', key: '31-60', min: 31, max: 60 },
      { label: '61–90 days', key: '61-90', min: 61, max: 90 },
      { label: 'Over 90 days', key: '90+', min: 91, max: Infinity }
    ];

    return buckets.map(bucket => {
      const matches = this.overdueCharges.filter(charge => {
        const due = new Date(charge.dueDate + 'T00:00:00');
        const days = Math.floor(
          (today.getTime() - due.getTime()) / 86400000
        );

        return days >= bucket.min && days <= bucket.max;
      });

      return {
        label: bucket.label,
        key: bucket.key,
        count: matches.length,
        balance: matches.reduce(
          (sum, charge) => sum + Math.max(0, this.money(charge.balance)), 0
        )
      };
    });
  }

  get tenantOptions(): string[] {
    return [...new Set(this.charges.map(item => item.tenantName))]
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));
  }

  get propertyOptions(): string[] {
    return [...new Set(this.charges.map(item => item.propertyName))]
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));
  }

  get unitOptions(): string[] {
    return [...new Set(
      this.charges
        .filter(item => !this.propertyFilter ||
          item.propertyName === this.propertyFilter)
        .map(item => item.unitNumber)
    )].filter(Boolean).sort((a, b) => a.localeCompare(b));
  }

  get filteredCharges(): TenantRentChargeResponse[] {
    const query = this.chargeSearch.trim().toLowerCase();

    return this.charges.filter(charge => {
      const matchesStatus =
        this.chargeFilter === 'ALL' ||
        charge.status === this.chargeFilter;

      const content = [
        charge.leaseCode,
        charge.tenantName,
        charge.propertyName,
        charge.unitNumber,
        charge.dueDate,
        charge.status
      ].join(' ').toLowerCase();

      return matchesStatus &&
        (!query || content.includes(query)) &&
        (!this.tenantFilter || charge.tenantName === this.tenantFilter) &&
        (!this.propertyFilter || charge.propertyName === this.propertyFilter) &&
        (!this.unitFilter || charge.unitNumber === this.unitFilter) &&
        this.inDateRange(charge.dueDate, this.chargeDateFrom, this.chargeDateTo);
    });
  }

  get filteredPayments(): TenantRentPaymentResponse[] {
    const query = this.paymentSearch.trim().toLowerCase();

    return this.payments.filter(payment => {
      const matchesStatus =
        this.paymentFilter === 'ALL' ||
        payment.status === this.paymentFilter;

      const content = [
        payment.leaseCode,
        payment.tenantName,
        payment.paymentReference,
        payment.paymentMethod,
        payment.status,
        payment.notes || ''
      ].join(' ').toLowerCase();

      const lease = this.leases.find(item => item.id === payment.leaseId);

      return matchesStatus &&
        (!query || content.includes(query)) &&
        (!this.tenantFilter || payment.tenantName === this.tenantFilter) &&
        (!this.propertyFilter ||
          lease?.propertyName === this.propertyFilter) &&
        (!this.unitFilter || lease?.unitNumber === this.unitFilter) &&
        (this.paymentMethodFilter === 'ALL' ||
          payment.paymentMethod === this.paymentMethodFilter) &&
        this.inDateRange(
          payment.receivedAt,
          this.paymentDateFrom,
          this.paymentDateTo
        );
    });
  }

  get selectedStatementLease(): TenantRentLeaseOption | null {
    return this.leases.find(
      lease => lease.id === Number(this.statementLeaseId)
    ) || null;
  }

  get statementCharges(): TenantRentChargeResponse[] {
    if (!this.statementLeaseId) {
      return [];
    }

    return this.charges
      .filter(charge => charge.leaseId === this.statementLeaseId)
      .sort((a, b) => a.periodStart.localeCompare(b.periodStart));
  }

  get statementPayments(): TenantRentPaymentResponse[] {
    if (!this.statementLeaseId) {
      return [];
    }

    return this.payments
      .filter(payment =>
        payment.leaseId === this.statementLeaseId &&
        payment.status === 'POSTED'
      )
      .sort((a, b) => a.receivedAt.localeCompare(b.receivedAt));
  }

  get statementEntries(): RentStatementEntry[] {
    const chargeEntries: RentStatementEntry[] =
      this.statementCharges.map(charge => ({
        date: charge.dueDate,
        description: `Rent charge: ${charge.periodStart} to ${charge.periodEnd}`,
        reference: `Charge #${charge.id}`,
        debit: this.money(charge.amount),
        credit: 0,
        type: 'CHARGE'
      }));

    const paymentEntries: RentStatementEntry[] =
      this.statementPayments.map(payment => ({
        date: payment.receivedAt,
        description: `Rent payment (${this.paymentMethodLabel(payment.paymentMethod)})`,
        reference: payment.paymentReference,
        debit: 0,
        credit: this.money(payment.amount),
        type: 'PAYMENT'
      }));

    return [...chargeEntries, ...paymentEntries].sort(
      (a, b) => a.date.localeCompare(b.date)
    );
  }

  get statementTotalCharges(): number {
    return this.statementCharges.reduce(
      (sum, charge) => sum + this.money(charge.amount), 0
    );
  }

  get statementTotalAllocated(): number {
    return this.statementCharges.reduce(
      (sum, charge) => sum + this.money(charge.paidAmount), 0
    );
  }

  get statementOutstanding(): number {
    return this.statementCharges.reduce(
      (sum, charge) => sum + Math.max(0, this.money(charge.balance)), 0
    );
  }

  get statementAvailableCredit(): number {
    return this.statementPayments.reduce(
      (sum, payment) => sum + this.unallocatedCredit(payment), 0
    );
  }

  unallocatedCredit(payment: TenantRentPaymentResponse): number {
    if (payment.status !== 'POSTED') {
      return 0;
    }

    const allocated = (payment.allocations || []).reduce(
      (sum, allocation) => sum + this.money(allocation.amount), 0
    );

    return Math.max(
      0,
      Math.round(
        (this.money(payment.amount) - allocated + Number.EPSILON) * 100
      ) / 100
    );
  }

  setView(view: RentView): void {
    this.activeView = view;
    this.pageError = '';
  }

  selectLeaseForPayment(value: number | string | null): void {
    const leaseId = Number(value);
    const lease = this.activeLeases.find(item => item.id === leaseId);

    if (!lease) {
      return;
    }

    // Suggested amount only. The user can change it.
    this.paymentForm.patchValue({ amount: lease.monthlyRent });
  }

  openStatement(leaseId: number | string): void {
    this.statementLeaseId = Number(leaseId);
    this.activeView = 'STATEMENT';
  }

  recordPayment(): void {
    this.paymentError = '';
    this.paymentSuccess = '';

    if (this.savingPayment) {
      return;
    }

    if (this.paymentForm.invalid) {
      this.paymentForm.markAllAsTouched();
      this.paymentError =
        'Complete the required fields and enter a valid payment amount.';
      return;
    }

    const value = this.paymentForm.getRawValue();

    const request: TenantRentPaymentRequest = {
      leaseId: Number(value.leaseId),
      paymentReference: String(value.paymentReference).trim(),
      amount: Number(value.amount),
      paymentMethod: value.paymentMethod as RentPaymentMethod,
      notes: String(value.notes || '').trim() || null
    };

    if (!request.paymentReference || !Number.isFinite(request.amount) ||
        request.amount <= 0) {
      this.paymentError = 'Enter a valid reference and payment amount.';
      return;
    }

    this.savingPayment = true;

    this.rentService.recordPayment(request)
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => this.savingPayment = false)
      )
      .subscribe({
        next: payment => {
          this.payments = [
            payment,
            ...this.payments.filter(item => item.id !== payment.id)
          ];

          this.paymentSuccess =
            `Payment ${payment.paymentReference} was recorded. Review its allocation and any remaining tenant credit.`;

          this.paymentForm.reset({
            leaseId: null,
            paymentReference: '',
            amount: null,
            paymentMethod: 'MPESA',
            notes: ''
          });

          this.activeView = 'PAYMENTS';
          this.loadData();
        },
        error: error => {
          this.paymentError = this.errorMessage(error);
        }
      });
  }

  beginReversal(payment: TenantRentPaymentResponse): void {
    if (payment.status !== 'POSTED' || this.reversingPayment) {
      return;
    }

    this.selectedPaymentForReversal = payment;
    this.reversalError = '';
    this.reversalSuccess = '';
    this.reversalForm.reset({ reason: '' });
  }

  cancelReversal(): void {
    if (this.reversingPayment) {
      return;
    }

    this.selectedPaymentForReversal = null;
    this.reversalError = '';
    this.reversalForm.reset({ reason: '' });
  }

  confirmReversal(): void {
    this.reversalError = '';
    this.reversalSuccess = '';

    const payment = this.selectedPaymentForReversal;

    if (!payment || payment.status !== 'POSTED') {
      this.reversalError = 'Select a posted payment to reverse.';
      return;
    }

    if (this.reversalForm.invalid) {
      this.reversalForm.markAllAsTouched();
      this.reversalError = 'Enter a reason for reversing this payment.';
      return;
    }

    const reason = String(
      this.reversalForm.getRawValue().reason || ''
    ).trim();

    if (!reason) {
      this.reversalError = 'A reversal reason is required.';
      return;
    }

    if (!window.confirm(
      `Reverse payment ${payment.paymentReference} for ${payment.tenantName}? This financial action may restore outstanding rent balances.`
    )) {
      return;
    }

    this.reversingPayment = true;

    this.rentService.reversePayment(payment.id, reason)
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => this.reversingPayment = false)
      )
      .subscribe({
        next: updatedPayment => {
          this.payments = this.payments.map(item =>
            item.id === updatedPayment.id ? updatedPayment : item
          );

          this.reversalSuccess =
            `Payment ${updatedPayment.paymentReference} was reversed. The charge balances are being refreshed.`;

          this.selectedPaymentForReversal = null;
          this.reversalForm.reset({ reason: '' });
          this.loadData();
        },
        error: error => {
          this.reversalError = this.errorMessage(error);
        }
      });
  }

  printPaymentReceipt(payment: TenantRentPaymentResponse): void {
    const lease = this.leases.find(item => item.id === payment.leaseId);
    const allocations = (payment.allocations || [])
      .map(item => `
        <tr>
          <td>${this.escapeHtml(item.rentalPeriod)}</td>
          <td>${item.chargeId}</td>
          <td class="amount">${this.formatMoney(item.amount)}</td>
        </tr>
      `).join('');

    const html = `
      <!doctype html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Rent receipt ${this.escapeHtml(payment.paymentReference)}</title>
        <style>
          body{font-family:Arial,sans-serif;color:#172b4d;margin:36px}
          .receipt{max-width:760px;margin:auto;border:1px solid #dce5f0;padding:32px}
          h1{margin:0;color:#123b70;font-size:25px}
          .muted{color:#64748b}
          .top{display:flex;justify-content:space-between;gap:20px;border-bottom:2px solid #e5edf6;padding-bottom:20px}
          .amount-box{background:#f1f6fc;padding:18px;margin:24px 0}
          .amount-box strong{font-size:28px;color:#123b70}
          .grid{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin:20px 0}
          .label{font-size:11px;text-transform:uppercase;color:#64748b;display:block;margin-bottom:5px}
          table{width:100%;border-collapse:collapse;margin-top:18px}
          th,td{padding:11px;border-bottom:1px solid #e5edf6;text-align:left}
          th{background:#f5f8fc;font-size:11px}
          .amount{text-align:right}
          .footer{margin-top:28px;border-top:1px solid #e5edf6;padding-top:15px;font-size:12px;color:#64748b}
          @media print{body{margin:0}.receipt{border:0}}
        </style>
      </head>
      <body>
        <main class="receipt">
          <div class="top">
            <div><h1>CrediCore</h1><p class="muted">Property Management · Rent Payment Receipt</p></div>
            <div style="text-align:right"><strong>PAYMENT RECEIPT</strong><p class="muted">${this.escapeHtml(payment.receivedAt)}</p></div>
          </div>
          <div class="amount-box">
            <span class="label">Amount received</span>
            <strong>${this.formatMoney(payment.amount)}</strong>
            <p class="muted">${this.escapeHtml(payment.status)}</p>
          </div>
          <div class="grid">
            <div><span class="label">Tenant</span><strong>${this.escapeHtml(payment.tenantName)}</strong></div>
            <div><span class="label">Lease</span><strong>${this.escapeHtml(payment.leaseCode)}</strong></div>
            <div><span class="label">Property / Unit</span><strong>${this.escapeHtml(lease?.propertyName || '—')} / ${this.escapeHtml(lease?.unitNumber || '—')}</strong></div>
            <div><span class="label">Payment method</span><strong>${this.escapeHtml(this.paymentMethodLabel(payment.paymentMethod))}</strong></div>
            <div><span class="label">Transaction reference</span><strong>${this.escapeHtml(payment.paymentReference)}</strong></div>
            <div><span class="label">Received on</span><strong>${this.escapeHtml(payment.receivedAt)}</strong></div>
          </div>
          <h3>Rent allocation details</h3>
          <table>
            <thead><tr><th>Rental period</th><th>Charge ID</th><th class="amount">Allocated</th></tr></thead>
            <tbody>${allocations || '<tr><td colspan="3">No rent allocation recorded.</td></tr>'}</tbody>
          </table>
          <div class="amount-box">
            <span class="label">Unallocated tenant credit</span>
            <strong>${this.formatMoney(this.unallocatedCredit(payment))}</strong>
          </div>
          <p>${this.escapeHtml(payment.notes || '')}</p>
          <div class="footer">This receipt reflects the payment information currently recorded in the CrediCore system. It is not a bank or mobile-money confirmation.</div>
        </main>
        <script>window.onload=()=>window.print();</script>
      </body>
      </html>
    `;

    this.openPrintWindow(html);
  }

  printTenantStatement(): void {
    const lease = this.selectedStatementLease;

    if (!lease) {
      return;
    }

    let runningBalance = 0;

    const rows = this.statementEntries.map(entry => {
      runningBalance += entry.debit - entry.credit;

      return `
        <tr>
          <td>${this.escapeHtml(entry.date)}</td>
          <td>${this.escapeHtml(entry.description)}</td>
          <td>${this.escapeHtml(entry.reference)}</td>
          <td class="amount">${entry.debit ? this.formatMoney(entry.debit) : '—'}</td>
          <td class="amount">${entry.credit ? this.formatMoney(entry.credit) : '—'}</td>
          <td class="amount">${this.formatMoney(runningBalance)}</td>
        </tr>
      `;
    }).join('');

    const html = `
      <!doctype html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Tenant account statement</title>
        <style>
          body{font-family:Arial,sans-serif;color:#172b4d;margin:30px}
          h1{color:#123b70;margin-bottom:4px}
          .muted{color:#64748b}
          .summary{display:flex;gap:20px;flex-wrap:wrap;margin:25px 0}
          .summary div{padding:14px;background:#f1f6fc;min-width:150px}
          .summary strong{display:block;font-size:18px;margin-top:5px}
          table{width:100%;border-collapse:collapse;font-size:12px}
          th,td{padding:10px 8px;border-bottom:1px solid #e5edf6;text-align:left}
          th{background:#f1f6fc}
          .amount{text-align:right;white-space:nowrap}
          @media print{body{margin:0}}
        </style>
      </head>
      <body>
        <h1>CrediCore</h1>
        <p class="muted">Tenant Rent Account Statement</p>
        <h2>${this.escapeHtml(lease.tenantName)}</h2>
        <p>${this.escapeHtml(lease.propertyName)} · Unit ${this.escapeHtml(lease.unitNumber)} · ${this.escapeHtml(lease.leaseCode)}</p>
        <div class="summary">
          <div>Total rent charged<strong>${this.formatMoney(this.statementTotalCharges)}</strong></div>
          <div>Allocated to rent<strong>${this.formatMoney(this.statementTotalAllocated)}</strong></div>
          <div>Outstanding<strong>${this.formatMoney(this.statementOutstanding)}</strong></div>
          <div>Available credit<strong>${this.formatMoney(this.statementAvailableCredit)}</strong></div>
        </div>
        <table>
          <thead><tr><th>Date</th><th>Description</th><th>Reference</th><th class="amount">Debit</th><th class="amount">Credit</th><th class="amount">Running balance</th></tr></thead>
          <tbody>${rows || '<tr><td colspan="6">No statement transactions found.</td></tr>'}</tbody>
        </table>
        <p class="muted" style="margin-top:25px">Statement generated from rent charges and posted payment records currently available in CrediCore. Unallocated credit is shown separately from rent allocated to charges.</p>
        <script>window.onload=()=>window.print();</script>
      </body>
      </html>
    `;

    this.openPrintWindow(html);
  }

  private openPrintWindow(html: string): void {
    const printWindow = window.open('', '_blank', 'width=950,height=750');

    if (!printWindow) {
      this.pageError =
        'The print window was blocked. Allow pop-ups for this site and try again.';
      return;
    }

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  }

  private escapeHtml(value: unknown): string {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[char] || char));
  }

  private formatMoney(value: number): string {
    return new Intl.NumberFormat('en-KE', {
      style: 'currency',
      currency: 'KES',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(this.money(value));
  }

  private money(value: unknown): number {
    const number = Number(value ?? 0);
    return Number.isFinite(number) ? number : 0;
  }

  private inDateRange(
    value: string,
    from: string,
    to: string
  ): boolean {
    const date = String(value || '').slice(0, 10);

    return (!from || date >= from) && (!to || date <= to);
  }

  chargeStatusClass(status: RentChargeStatus): string {
    switch (status) {
      case 'PAID': return 'rent-status-paid';
      case 'PARTIALLY_PAID': return 'rent-status-partial';
      case 'OVERDUE': return 'rent-status-overdue';
      default: return 'rent-status-open';
    }
  }

  paymentStatusClass(status: 'POSTED' | 'REVERSED'): string {
    return status === 'POSTED'
      ? 'rent-status-paid'
      : 'rent-status-reversed';
  }

  paymentMethodLabel(method: RentPaymentMethod): string {
    return this.paymentMethods.find(item => item.value === method)?.label
      || method;
  }

  isInvalid(form: FormGroup, controlName: string): boolean {
    const control = form.get(controlName);
    return !!control && control.invalid &&
      (control.dirty || control.touched);
  }

  trackCharge(_index: number, charge: TenantRentChargeResponse): number {
    return charge.id;
  }

  trackPayment(_index: number, payment: TenantRentPaymentResponse): number {
    return payment.id;
  }

  private localDateString(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error && error.message
      ? error.message
      : 'An unexpected error occurred. Please try again.';
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
