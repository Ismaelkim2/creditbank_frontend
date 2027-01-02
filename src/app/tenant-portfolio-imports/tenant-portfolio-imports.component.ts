
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnDestroy,
  OnInit
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Subject,
  forkJoin,
  of
} from 'rxjs';
import {
  catchError,
  finalize,
  map,
  switchMap,
  takeUntil
} from 'rxjs/operators';

import {
  TenantPortfolioImportService,
  TenantPortfolioImport,
  TenantPortfolioImportRow,
  TenantPortfolioRowDecision,
  TENANT_PORTFOLIO_MAPPING_FIELDS,
  TenantPortfolioImportRowDataRequest
} from '../services/tenant-portfolio-import.service';

@Component({
  selector: 'app-tenant-portfolio-imports',
  standalone: false,
  templateUrl: './tenant-portfolio-imports.component.html',
  styleUrls: ['./tenant-portfolio-imports.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TenantPortfolioImportsComponent
  implements OnInit, OnDestroy {

  readonly mappingFields = TENANT_PORTFOLIO_MAPPING_FIELDS;
  readonly pageSize = 25;
  readonly pageSizeOptions = [25, 50, 100];

  imports: TenantPortfolioImport[] = [];
  selectedImport: TenantPortfolioImport | null = null;
  rows: TenantPortfolioImportRow[] = [];

  headers: string[] = [];
  mapping: Record<string, string> = {};

  selectedFile: File | null = null;

  loading = false;
  loadingRows = false;
  uploading = false;
  savingMapping = false;
  approving = false;

  // ROW EDITING
editingRowId: number | null = null;
editingRowData: Record<string, string> = {};
savingEditedRow = false;

private editingRequestRowId: number | null = null;

  savingRowId: number | null = null;

  errorMessage = '';
  successMessage = '';

  showApprovalConfirmation = false;

  currentPage = 1;
  rowsPerPage = 25;

  private readonly destroy$ = new Subject<void>();
  private readonly importSelection$ = new Subject<number>();

  private readonly rowDecisionRequests = new Set<number>();

  private importsRequestId = 0;
  private currentImportId: number | null = null;

  constructor(
    private readonly portfolioService: TenantPortfolioImportService,
    private readonly cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.bindImportSelection();
    this.loadImports();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.importSelection$.complete();
  }

  // ---------------------------------------------------------------------------
  // IMPORT HISTORY
  // ---------------------------------------------------------------------------

  loadImports(selectId?: number): void {
    const requestId = ++this.importsRequestId;

    this.loading = true;
    this.errorMessage = '';
    this.cdr.markForCheck();

    this.portfolioService.list()
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          if (requestId === this.importsRequestId) {
            this.loading = false;
            this.cdr.markForCheck();
          }
        })
      )
      .subscribe({
        next: data => {
          if (requestId !== this.importsRequestId) {
            return;
          }

          this.imports = data || [];

          if (selectId != null) {
            const selected = this.imports.find(
              item => item.id === selectId
            );

            if (selected) {
              this.selectImport(selected);
            }
          } else if (this.selectedImport) {
            const refreshed = this.imports.find(
              item => item.id === this.selectedImport?.id
            );

            if (refreshed) {
              this.selectedImport = refreshed;
            }
          }

          this.cdr.markForCheck();
        },
        error: error => {
          if (requestId === this.importsRequestId) {
            this.setError(error, 'Unable to load portfolio imports.');
          }
        }
      });
  }

  refresh(): void {
    this.loadImports();
  }

  // ---------------------------------------------------------------------------
  // IMPORT SELECTION
  // ---------------------------------------------------------------------------

  private bindImportSelection(): void {
    this.importSelection$
      .pipe(
        switchMap(id => {
          this.loadingRows = true;
          this.errorMessage = '';
          this.cdr.markForCheck();

          return forkJoin({
            detail: this.portfolioService.get(id),
            rows: this.portfolioService.getRows(id)
          }).pipe(
            map(result => ({
              id,
              detail: result.detail,
              rows: result.rows || []
            })),
            catchError(error => {
              this.setError(error, 'Unable to load import details.');
              return of(null);
            }),
            finalize(() => {
              this.loadingRows = false;
              this.cdr.markForCheck();
            })
          );
        }),
        takeUntil(this.destroy$)
      )
      .subscribe(result => {
        if (!result || this.currentImportId !== result.id) {
          return;
        }

        this.selectedImport = result.detail;
        this.rows = result.rows;

        this.headers = this.parseArray(
          result.detail.headersJson
        );

        this.mapping = this.parseObject(
          result.detail.mappingJson
        );

        this.currentPage = 1;
        this.showApprovalConfirmation = false;

        this.cdr.markForCheck();
      });
  }

  selectImport(item: TenantPortfolioImport): void {
    if (this.currentImportId === item.id) {
      return;
    }

    this.currentImportId = item.id;
    this.selectedImport = item;

    this.rows = [];
    this.headers = this.parseArray(item.headersJson);
    this.mapping = this.parseObject(item.mappingJson);

    this.currentPage = 1;
    this.showApprovalConfirmation = false;

    this.errorMessage = '';
    this.successMessage = '';

    this.importSelection$.next(item.id);
    this.cdr.markForCheck();
  }

  // ---------------------------------------------------------------------------
  // FILE UPLOAD
  // ---------------------------------------------------------------------------

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;

    this.selectedFile = input.files?.[0] || null;

    this.errorMessage = '';
    this.successMessage = '';

    this.cdr.markForCheck();
  }

  uploadFile(): void {
    if (!this.selectedFile || this.uploading) {
      return;
    }

    const file = this.selectedFile;
    const extension = file.name.split('.').pop()?.toLowerCase();

    if (!['csv', 'xlsx'].includes(extension || '')) {
      this.errorMessage = 'Choose a CSV or XLSX file.';
      this.cdr.markForCheck();
      return;
    }

    this.uploading = true;
    this.errorMessage = '';
    this.successMessage = '';

    this.cdr.markForCheck();

    this.portfolioService.upload(file)
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          this.uploading = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: result => {
          this.selectedFile = null;

          this.successMessage =
            'File uploaded and staged successfully. Review the mapping and rows before approval.';

          this.currentImportId = null;

          this.loadImports(result.id);

          this.cdr.markForCheck();
        },
        error: error => {
          this.setError(error, 'File upload failed.');
        }
      });
  }

  // ---------------------------------------------------------------------------
  // MAPPING
  // ---------------------------------------------------------------------------

  parseArray(value?: string | null): string[] {
    try {
      const parsed: unknown = JSON.parse(value || '[]');

      return Array.isArray(parsed)
        ? parsed.map(item => String(item))
        : [];
    } catch {
      return [];
    }
  }

  parseObject(value?: string | null): Record<string, string> {
    try {
      const parsed: unknown = JSON.parse(value || '{}');

      if (
        !parsed ||
        typeof parsed !== 'object' ||
        Array.isArray(parsed)
      ) {
        return {};
      }

      return parsed as Record<string, string>;
    } catch {
      return {};
    }
  }

  mappedHeader(field: string): string {
    return this.mapping[field] || '';
  }

  setMapping(field: string, header: string): void {
    const next = { ...this.mapping };

    if (header) {
      next[field] = header;
    } else {
      delete next[field];
    }

    this.mapping = next;
    this.cdr.markForCheck();
  }

  headerAlreadyMapped(field: string, header: string): boolean {
    return !!header &&
      Object.keys(this.mapping).some(
        key => key !== field && this.mapping[key] === header
      );
  }

  saveMapping(): void {
    const selected = this.selectedImport;

    if (
      !selected ||
      this.savingMapping ||
      this.approving
    ) {
      return;
    }

    const duplicate = Object.entries(this.mapping).find(
      ([key, value]) => this.headerAlreadyMapped(key, value)
    );

    if (duplicate) {
      this.errorMessage =
        'Each source column can only be mapped once.';

      this.cdr.markForCheck();
      return;
    }

    this.savingMapping = true;
    this.errorMessage = '';
    this.successMessage = '';

    this.cdr.markForCheck();

    this.portfolioService.updateMapping(selected.id, this.mapping)
      .pipe(
        takeUntil(this.destroy$),
        switchMap(result =>
          forkJoin({
            detail: of(result),
            rows: this.portfolioService.getRows(result.id)
          })
        ),
        finalize(() => {
          this.savingMapping = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: result => {
          if (this.currentImportId !== result.detail.id) {
            return;
          }

          this.selectedImport = result.detail;
          this.rows = result.rows || [];

          this.mapping = this.parseObject(
            result.detail.mappingJson
          );

          this.headers = this.parseArray(
            result.detail.headersJson
          );

          this.currentPage = 1;

          this.successMessage =
            'Mapping saved and validation refreshed. Review the updated rows.';

          this.loadImports();

          this.cdr.markForCheck();
        },
        error: error => {
          this.setError(error, 'Unable to save field mapping.');
        }
      });
  }

  // ---------------------------------------------------------------------------
  // ROW REVIEW AND DECISIONS
  // ---------------------------------------------------------------------------

  hasMatch(row: TenantPortfolioImportRow): boolean {
    return !!(
      row.matchedPropertyId ||
      row.matchedUnitId ||
      row.matchedResidentId
    );
  }

  hasBlockingError(row: TenantPortfolioImportRow): boolean {
    return row.status === 'ERROR';
  }

  canChooseCreate(row: TenantPortfolioImportRow): boolean {
    return !this.hasMatch(row) &&
      !this.hasBlockingError(row);
  }

  canChooseMerge(row: TenantPortfolioImportRow): boolean {
    return this.hasMatch(row) &&
      !this.hasBlockingError(row);
  }

  setDecision(
    row: TenantPortfolioImportRow,
    decision: TenantPortfolioRowDecision
  ): void {
    row.decision = decision;
    this.cdr.markForCheck();
  }

  saveDecision(row: TenantPortfolioImportRow): void {
    const selected = this.selectedImport;

    if (
      !selected ||
      this.rowDecisionRequests.has(row.id) ||
      this.approving
    ) {
      return;
    }

    if (
      row.decision === 'CREATE' &&
      !this.canChooseCreate(row)
    ) {
      this.errorMessage =
        'This row cannot be created while an existing match or validation error remains.';

      this.cdr.markForCheck();
      return;
    }

    if (
      row.decision === 'MERGE' &&
      !this.canChooseMerge(row)
    ) {
      this.errorMessage =
        'Merge requires a matched existing record and no blocking validation error.';

      this.cdr.markForCheck();
      return;
    }

    this.rowDecisionRequests.add(row.id);
    this.savingRowId = row.id;

    this.errorMessage = '';
    this.successMessage = '';

    this.cdr.markForCheck();

    this.portfolioService.updateRowDecision(
      selected.id,
      row.id,
      {
        decision: row.decision,
        matchedPropertyId: row.matchedPropertyId ?? undefined,
        matchedUnitId: row.matchedUnitId ?? undefined,
        matchedResidentId: row.matchedResidentId ?? undefined
      }
    )
    .pipe(
      takeUntil(this.destroy$),
      finalize(() => {
        this.rowDecisionRequests.delete(row.id);

        if (this.savingRowId === row.id) {
          this.savingRowId = null;
        }

        this.cdr.markForCheck();
      })
    )
    .subscribe({
      next: updated => {
        if (this.currentImportId !== selected.id) {
          return;
        }

        this.rows = this.rows.map(item =>
          item.id === updated.id ? updated : item
        );

        this.successMessage =
          `Row ${updated.rowNumber} decision saved.`;

        this.cdr.markForCheck();
      },
      error: error => {
        this.setError(error, 'Unable to save row decision.');
      }
    });
  }

  // ---------------------------------------------------------------------------
  // PAGINATION
  // ---------------------------------------------------------------------------

  get totalPages(): number {
    return Math.max(
      1,
      Math.ceil(this.rows.length / this.rowsPerPage)
    );
  }

  get paginatedRows(): TenantPortfolioImportRow[] {
    const start = (this.currentPage - 1) * this.rowsPerPage;

    return this.rows.slice(
      start,
      start + this.rowsPerPage
    );
  }

  get pageStart(): number {
    return this.rows.length
      ? (this.currentPage - 1) * this.rowsPerPage + 1
      : 0;
  }

  get pageEnd(): number {
    return Math.min(
      this.currentPage * this.rowsPerPage,
      this.rows.length
    );
  }

  changePage(page: number): void {
    this.currentPage = Math.min(
      Math.max(1, page),
      this.totalPages
    );

    this.cdr.markForCheck();
  }

  changePageSize(size: number | string): void {
    const parsed = Number(size);

    if (!this.pageSizeOptions.includes(parsed)) {
      return;
    }

    this.rowsPerPage = parsed;
    this.currentPage = 1;

    this.cdr.markForCheck();
  }

  // ---------------------------------------------------------------------------
  // APPROVAL
  // ---------------------------------------------------------------------------

  get canApprove(): boolean {
    return !!this.selectedImport &&
      this.selectedImport.status === 'READY_FOR_REVIEW' &&
      this.rows.length > 0 &&
      this.rows.every(row => row.decision !== 'REVIEW') &&
      this.rowDecisionRequests.size === 0 &&
      !this.savingMapping;
  }

  requestApproval(): void {
    if (!this.canApprove) {
      return;
    }

    this.showApprovalConfirmation = true;
    this.errorMessage = '';

    this.cdr.markForCheck();
  }

  cancelApproval(): void {
    this.showApprovalConfirmation = false;
    this.cdr.markForCheck();
  }

  approveImport(): void {
    const selected = this.selectedImport;

    if (
      !selected ||
      !this.canApprove ||
      this.approving
    ) {
      return;
    }

    this.approving = true;
    this.showApprovalConfirmation = false;
    this.errorMessage = '';

    this.cdr.markForCheck();

    this.portfolioService.approve(selected.id)
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          this.approving = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: result => {
          if (this.currentImportId !== result.id) {
            return;
          }

          this.selectedImport = result;

          this.successMessage =
            'Import approved and processed successfully.';

          this.loadImports();

          this.importSelection$.next(result.id);
          this.cdr.markForCheck();
        },
        error: error => {
          this.setError(
            error,
            'Import approval failed. Check all row decisions and validation issues.'
          );
        }
      });
  }

  // ---------------------------------------------------------------------------
  // DISPLAY HELPERS
  // ---------------------------------------------------------------------------

  statusClass(status: string): string {
    if (
      ['COMPLETED', 'VALID', 'COMMITTED', 'APPROVED'].includes(status)
    ) {
      return 'success';
    }

    if (
      ['FAILED', 'ERROR', 'CANCELLED'].includes(status)
    ) {
      return 'danger';
    }

    if (
      ['WARNING', 'READY_FOR_REVIEW', 'PROCESSING'].includes(status)
    ) {
      return 'warning';
    }

    return 'secondary';
  }

  displayJson(value?: string | null): string {
    if (!value) {
      return '—';
    }

    try {
      const parsed = JSON.parse(value);

      return typeof parsed === 'string'
        ? parsed
        : JSON.stringify(parsed);
    } catch {
      return value;
    }
  }

  issueList(value?: string | null): string[] {
    try {
      const parsed = JSON.parse(value || '[]');

      return Array.isArray(parsed)
        ? parsed.map(item =>
            typeof item === 'string'
              ? item
              : JSON.stringify(item)
          )
        : [String(parsed)];
    } catch {
      return value ? [value] : [];
    }
  }

  private setError(error: unknown, fallback: string): void {
    const response = error as HttpErrorResponse;

    this.errorMessage =
      response?.error?.message ||
      response?.error?.error ||
      response?.message ||
      fallback;

    this.cdr.markForCheck();
  }


    // ---------------------------------------------------------------------------
  // STRUCTURED ROW DATA DISPLAY
  // ---------------------------------------------------------------------------

  rawEntries(value?: string | null): Array<{
    key: string;
    label: string;
    value: string;
  }> {
    return this.toDisplayEntries(value);
  }

  normalizedEntries(value?: string | null): Array<{
    key: string;
    label: string;
    value: string;
  }> {
    return this.toDisplayEntries(value);
  }

  private toDisplayEntries(value?: string | null): Array<{
    key: string;
    label: string;
    value: string;
  }> {
    if (!value) {
      return [];
    }

    try {
      const parsed: unknown = JSON.parse(value);

      if (
        !parsed ||
        typeof parsed !== 'object' ||
        Array.isArray(parsed)
      ) {
        return [];
      }

      return Object.entries(parsed as Record<string, unknown>)
        .map(([key, item]) => ({
          key,
          label: this.formatFieldLabel(key),
          value: this.formatFieldValue(key, item)
        }));
    } catch {
      return [];
    }
  }

  private formatFieldLabel(key: string): string {
    const labels: Record<string, string> = {
      property_name: 'Property name',
      property_code: 'Property code',
      property_type: 'Property type',
      county: 'County',
      town: 'Town',
      address: 'Property address',
      unit_number: 'Unit number',
      floor: 'Floor',
      unit_type: 'Unit type',
      monthly_rent: 'Monthly rent',
      monthly_payment: 'Monthly rent',
      deposit_amount: 'Security deposit',
      deposit: 'Security deposit',
      resident_name: 'Resident name',
      identification_type: 'Identification type',
      identification_number: 'Identification number',
      phone_number: 'Phone number',
      email: 'Email address',
      lease_start_date: 'Lease start date',
      lease_end_date: 'Lease end date',
      rent_due_day: 'Rent due day'
    };

    if (labels[key]) {
      return labels[key];
    }

    return key
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/[_-]+/g, ' ')
      .replace(/\b\w/g, character => character.toUpperCase());
  }

  private formatFieldValue(key: string, value: unknown): string {
    if (value === null || value === undefined || value === '') {
      return '—';
    }

    if (
      ['monthly_rent', 'monthly_payment', 'deposit_amount', 'deposit']
        .includes(key.toLowerCase())
    ) {
      const amount = Number(value);

      if (Number.isFinite(amount)) {
        return `KES ${amount.toLocaleString('en-KE')}`;
      }
    }

    if (typeof value === 'boolean') {
      return value ? 'Yes' : 'No';
    }

    if (typeof value === 'object') {
      return JSON.stringify(value);
    }

    return String(value);
  }


// ---------------------------------------------------------------------------
// ROW DATA EDITING
// ---------------------------------------------------------------------------

/**
 * Initialise the editor with all 19 normalized fields.
 *
 * Missing fields are initialized as empty strings so that the
 * edit form consistently supports every import field.
 */
beginRowEdit(row: TenantPortfolioImportRow): void {

  if (
    !this.selectedImport ||
    this.selectedImport.status === 'COMPLETED' ||
    this.selectedImport.status === 'APPROVED' ||
    row.status === 'COMMITTED' ||
    row.status === 'SKIPPED' ||
    this.savingEditedRow ||
    this.approving
  ) {
    return;
  }

  const existingData = this.parseObject(
    row.normalizedDataJson
  );

  const editableData: Record<string, string> = {};

  for (const field of this.mappingFields) {
    editableData[field.key] = existingData[field.key] ?? '';
  }

  this.editingRowId = row.id;
  this.editingRowData = editableData;

  this.errorMessage = '';
  this.successMessage = '';

  this.cdr.markForCheck();
}

/**
 * Update an individual field in the edit form.
 */
updateEditedField(field: string, value: string): void {

  if (
    this.editingRowId === null ||
    this.savingEditedRow
  ) {
    return;
  }

  const allowedField = this.mappingFields.some(
    item => item.key === field
  );

  if (!allowedField) {
    return;
  }

  this.editingRowData = {
    ...this.editingRowData,
    [field]: value ?? ''
  };

  this.cdr.markForCheck();
}

/**
 * Submit edited row data to the backend.
 */
saveEditedRow(): void {

  const selected = this.selectedImport;
  const rowId = this.editingRowId;

  if (
    !selected ||
    rowId === null ||
    this.savingEditedRow ||
    this.approving
  ) {
    return;
  }

  const row = this.rows.find(
    item => item.id === rowId
  );

  if (!row) {
    this.errorMessage =
      'The selected import row could not be found. Refresh the import and try again.';

    this.cdr.markForCheck();
    return;
  }

  if (
    row.status === 'COMMITTED' ||
    row.status === 'SKIPPED' ||
    selected.status === 'COMPLETED' ||
    selected.status === 'APPROVED'
  ) {
    this.errorMessage =
      'This row can no longer be edited.';

    this.cdr.markForCheck();
    return;
  }

  // Prevent saving an empty or malformed request.
  const editedData: Record<string, string> = {};

  for (const field of this.mappingFields) {
    editedData[field.key] =
      String(this.editingRowData[field.key] ?? '').trim();
  }

  // Build the exact request structure expected by Spring Boot.
  const request: TenantPortfolioImportRowDataRequest = {
    data: editedData
  };

  this.savingEditedRow = true;
  this.editingRequestRowId = rowId;

  this.errorMessage = '';
  this.successMessage = '';

  this.cdr.markForCheck();

  this.portfolioService.updateRowData(
    selected.id,
    rowId,
    request
  )
  .pipe(
    takeUntil(this.destroy$),

    finalize(() => {

      if (this.editingRequestRowId === rowId) {
        this.savingEditedRow = false;
        this.editingRequestRowId = null;
      }

      this.cdr.markForCheck();
    })
  )
  .subscribe({

    next: updatedRow => {

      // Do not update a different import if the user navigated away.
      if (this.currentImportId !== selected.id) {
        return;
      }

      // Replace the existing row with the backend response.
      this.rows = this.rows.map(item =>
        item.id === updatedRow.id
          ? updatedRow
          : item
      );

      // Close the editor only after successful persistence.
      this.editingRowId = null;
      this.editingRowData = {};

      this.successMessage =
        `Row ${updatedRow.rowNumber} updated successfully. Validation and matching information have been refreshed.`;

      // Backend resets the decision to REVIEW after editing.
      // The returned row is authoritative, so preserve that response.
      this.rows = [...this.rows];

      // Refresh import summary counters.
      this.portfolioService.get(selected.id)
        .pipe(
          takeUntil(this.destroy$),
          catchError(() => of(null))
        )
        .subscribe(detail => {

          if (
            detail &&
            this.currentImportId === selected.id
          ) {
            this.selectedImport = detail;
          }

          this.cdr.markForCheck();
        });

      this.cdr.markForCheck();
    },

    error: error => {

      this.setError(
        error,
        'Unable to save edited row. Please check the field values and try again.'
      );

      // Keep the editor open so the user does not lose their changes.
    }

  });
}

/**
 * Cancel editing without submitting changes.
 */
cancelRowEdit(): void {

  if (this.savingEditedRow) {
    return;
  }

  this.editingRowId = null;
  this.editingRowData = {};

  this.errorMessage = '';

  this.cdr.markForCheck();
}

/**
 * Retrieve the current edited field value.
 */
editedFieldValue(field: string): string {
  return this.editingRowData[field] ?? '';
}

/**
 * Check whether a row is currently being edited.
 */
isEditingRow(row: TenantPortfolioImportRow): boolean {
  return this.editingRowId === row.id;
}


canEditRow(row: TenantPortfolioImportRow): boolean {

  return !!this.selectedImport &&
    ['UPLOADED', 'READY_FOR_REVIEW'].includes(
      this.selectedImport.status
    ) &&
    row.status !== 'COMMITTED' &&
    row.status !== 'SKIPPED' &&
    !this.savingEditedRow &&
    !this.approving;
}

}
