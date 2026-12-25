
import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ReportService } from '../services/report.service';
import { Router } from '@angular/router';
import { DataServiceService } from '../services/data.service';
import { LoanService } from '../services/loan.service';
import { RepaymentService } from '../services/repayment.service';

@Component({
    selector: 'app-reports',
    templateUrl: './reports.component.html',
    styleUrls: ['./reports.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class ReportsComponent implements OnInit {

  selectedReport: string = 'loanApplications';

  reportData: Array<{ [key: string]: any }> = [];
  filteredReportData: Array<{ [key: string]: any }> = [];

  kpis: any[] = [
    { label: 'Total Loans', value: 0, icon: 'fa fa-credit-card' },
    { label: 'Overdue Loans', value: 0, icon: 'fa fa-exclamation-circle' },
    { label: 'Repayments', value: 0, icon: 'fa fa-money-bill-wave' },
    { label: 'Revenue', value: 0, icon: 'fa fa-coins' }
  ];

  isLoading: boolean = false;
  startDate: string = '';
  endDate: string = '';
  filterStatus: string = 'all';

  constructor(
    private reportService: ReportService,
    private router: Router,
    private repaymentService: RepaymentService,
    private dataService: DataServiceService,
    private loanService: LoanService
  ) {}

  ngOnInit(): void {
    this.loadKPIs();
    this.fetchReport();
  }

  toNumber(value: unknown): number {
    if (value === null || value === undefined) {
      return 0;
    }

    const num = Number(value);
    return Number.isFinite(num) ? num : 0;
  }

  // --------------------------------------------------
  // FETCH REPORT
  // --------------------------------------------------

  fetchReport(): void {
    this.isLoading = true;

    this.reportService
      .getReport(this.selectedReport, this.startDate, this.endDate)
      .subscribe({
        next: (data) => {
          this.reportData = Array.isArray(data) ? data : [];

          if (
            this.selectedReport === 'repayments' ||
            this.selectedReport === 'overdues'
          ) {
            this.filterReportByStatus(this.filterStatus);
          } else {
            this.filteredReportData = [...this.reportData];
          }

          this.updateKPIsForSelectedReport();
          this.isLoading = false;
        },

        error: (error) => {
          console.error('Failed to fetch report:', error);

          this.reportData = [];
          this.filteredReportData = [];

          this.isLoading = false;
        }
      });
  }

  // --------------------------------------------------
  // FILTER REPORT BY STATUS
  // --------------------------------------------------

  filterReportByStatus(status: string): void {
    this.filterStatus = status;

    if (status === 'all') {
      this.filteredReportData = [...this.reportData];
      return;
    }

    this.filteredReportData = this.reportData.filter(row => {
      const rowStatus = String(row['status'] ?? '').toLowerCase();

      if (status === 'partial') {
        return rowStatus.includes('partial');
      }

      return rowStatus === status.toLowerCase();
    });
  }

  // --------------------------------------------------
  // CLEAR LOAN WITH BALANCE
  // --------------------------------------------------

  clearWithBalance(row: any): void {
    const totalRepayableAmount = this.toNumber(
      row['totalRepayableAmount']
    );

    const amountPaid = this.toNumber(row['amountPaid']);

    const repaymentData = {
      loanId: row['id'] || row['loanId'] || row['loan_id'] || null,
      applicantName: row['applicantName'] || row['name'] || '',
      phoneNumber: row['phoneNumber']?.toString() || '',
      idNo: row['idNo'] || '',
      location: row['location'] || '',
      amount: this.toNumber(row['amount']),
      totalRepayableAmount,
      amountPaid,
      balance: totalRepayableAmount - amountPaid,
      repaymentDate: new Date().toISOString().split('T')[0]
    };

    if (
      !repaymentData.loanId &&
      !repaymentData.phoneNumber &&
      !repaymentData.idNo
    ) {
      alert('Missing identifiers — cannot fetch loan details.');
      return;
    }

    this.dataService.setRepaymentData(repaymentData);
    this.router.navigate(['/repayment-form']);
  }

  // --------------------------------------------------
  // LOAD DASHBOARD KPIs
  // --------------------------------------------------

  loadKPIs(): void {

    this.loanService.getLoans().subscribe({
      next: (loans) => {
        const loanList = Array.isArray(loans) ? loans : [];

        // Total Loans
        const totalLoans = loanList.reduce(
          (sum, loan) => sum + this.toNumber(loan.amount),
          0
        );

        this.updateKPI('Total Loans', totalLoans);

        // Overdue Loans
        const overdue = loanList
          .filter(loan =>
            String(loan?.status ?? '').toLowerCase() === 'overdue'
          )
          .reduce(
            (sum, loan) =>
              sum + this.toNumber(loan.dueAmount ?? loan.amount),
            0
          );

        this.updateKPI('Overdue Loans', overdue);
      },

      error: (error) => {
        console.error('Failed to load loan KPIs:', error);
      }
    });

    this.repaymentService.getAllRepayments().subscribe({
      next: (repayments) => {
        const repaymentList = Array.isArray(repayments)
          ? repayments
          : [];

        const totalRepayments = repaymentList.reduce(
          (sum, repayment) =>
            sum + this.toNumber(repayment.amountPaid),
          0
        );

        this.updateKPI('Repayments', totalRepayments);

        // Revenue calculation (existing 10% example)
        const revenue = totalRepayments * 0.1;

        this.updateKPI('Revenue', revenue);
      },

      error: (error) => {
        console.error('Failed to load repayment KPIs:', error);
      }
    });
  }

  // --------------------------------------------------
  // UPDATE KPI
  // --------------------------------------------------

  updateKPI(label: string, value: number): void {
    const kpi = this.kpis.find(item => item.label === label);

    if (kpi) {
      kpi.value = value;
    }
  }

  // --------------------------------------------------
  // UPDATE KPI FOR SELECTED REPORT
  // --------------------------------------------------

  updateKPIsForSelectedReport(): void {

    if (this.selectedReport === 'overdues') {

      const overdue = this.reportData
        .filter(loan =>
          String(loan['status'] ?? '').toLowerCase() === 'overdue'
        )
        .reduce(
          (sum, loan) =>
            sum + this.toNumber(loan['dueAmount'] ?? loan['amount']),
          0
        );

      this.updateKPI('Overdue Loans', overdue);
    }
  }

  // --------------------------------------------------
  // EXPORT REPORT TO CSV (EXCEL COMPATIBLE)
  // --------------------------------------------------

  exportToExcel(): void {

    if (
      !this.filteredReportData ||
      this.filteredReportData.length === 0
    ) {
      alert('No report data available to export.');
      return;
    }

    // Collect all available column names.
    const headers = Array.from(
      new Set(
        this.filteredReportData.flatMap(row => Object.keys(row))
      )
    );

    // Escape CSV values and protect against spreadsheet formulas.
    const escapeCsvValue = (value: unknown): string => {

      if (value === null || value === undefined) {
        return '""';
      }

      let text = String(value);

      // Prevent CSV formula injection.
      if (/^[\s]*[=+\-@]/.test(text)) {
        text = `'${text}`;
      }

      // Escape double quotes.
      text = text.replace(/"/g, '""');

      return `"${text}"`;
    };

    // Generate CSV content.
    const csvRows: string[] = [];

    csvRows.push(
      headers.map(header => escapeCsvValue(header)).join(',')
    );

    this.filteredReportData.forEach(row => {
      const values = headers.map(header =>
        escapeCsvValue(row[header])
      );

      csvRows.push(values.join(','));
    });

    // Add UTF-8 BOM for better Excel compatibility.
    const csvContent = '\uFEFF' + csvRows.join('\r\n');

    const blob = new Blob(
      [csvContent],
      { type: 'text/csv;charset=utf-8;' }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');

    link.href = url;
    link.download = `${this.selectedReport}_report.csv`;
    link.style.display = 'none';

    document.body.appendChild(link);
    link.click();

    document.body.removeChild(link);

    // Release the temporary download URL.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
