import { Component, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { TenantPortfolioImportService, TenantPortfolioImport, TenantPortfolioImportRow, TenantPortfolioRowDecision, TENANT_PORTFOLIO_MAPPING_FIELDS } from '../services/tenant-portfolio-import.service';

@Component({ selector: 'app-tenant-portfolio-imports', standalone: false, templateUrl: './tenant-portfolio-imports.component.html', styleUrls: ['./tenant-portfolio-imports.component.css'] })
export class TenantPortfolioImportsComponent implements OnInit {
  readonly mappingFields = TENANT_PORTFOLIO_MAPPING_FIELDS;
  imports: TenantPortfolioImport[] = [];
  selectedImport: TenantPortfolioImport | null = null;
  rows: TenantPortfolioImportRow[] = [];
  headers: string[] = [];
  mapping: Record<string, string> = {};
  selectedFile: File | null = null;
  loading = false; uploading = false; savingMapping = false; approving = false;
  savingRowId: number | null = null;
  errorMessage = ''; successMessage = '';
  showApprovalConfirmation = false;
  constructor(private readonly portfolioService: TenantPortfolioImportService) {}
  ngOnInit(): void { this.loadImports(); }
  loadImports(): void { this.loading = true; this.errorMessage = ''; this.portfolioService.list().subscribe({ next: data => { this.imports = data || []; this.loading = false; }, error: error => { this.loading = false; this.setError(error, 'Unable to load portfolio imports.'); } }); }
  onFileSelected(event: Event): void { const input = event.target as HTMLInputElement; this.selectedFile = input.files?.[0] || null; this.errorMessage = ''; this.successMessage = ''; }
  uploadFile(): void { if (!this.selectedFile || this.uploading) return; const file = this.selectedFile; const extension = file.name.split('.').pop()?.toLowerCase(); if (!['csv', 'xlsx'].includes(extension || '')) { this.errorMessage = 'Choose a CSV or XLSX file.'; return; } this.uploading = true; this.errorMessage = ''; this.successMessage = ''; this.portfolioService.upload(file).subscribe({ next: result => { this.uploading = false; this.selectedFile = null; this.successMessage = 'File uploaded and staged successfully. Review the mapping and rows before approval.'; this.loadImports(); this.selectImport(result); }, error: error => { this.uploading = false; this.setError(error, 'File upload failed.'); } }); }
  selectImport(item: TenantPortfolioImport): void { this.selectedImport = item; this.rows = []; this.headers = this.parseArray(item.headersJson); this.mapping = this.parseObject(item.mappingJson); this.showApprovalConfirmation = false; this.errorMessage = ''; this.loadImportDetail(item.id); }
  loadImportDetail(id: number): void { this.portfolioService.get(id).subscribe({ next: detail => { this.selectedImport = detail; this.headers = this.parseArray(detail.headersJson); this.mapping = this.parseObject(detail.mappingJson); }, error: error => this.setError(error, 'Unable to load import details.') }); this.portfolioService.getRows(id).subscribe({ next: rows => this.rows = rows || [], error: error => this.setError(error, 'Unable to load imported rows.') }); }
  parseArray(value?: string | null): string[] { try { const parsed = JSON.parse(value || '[]'); return Array.isArray(parsed) ? parsed.map(item => String(item)) : []; } catch { return []; } }
  parseObject(value?: string | null): Record<string, string> { try { const parsed = JSON.parse(value || '{}'); return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, string> : {}; } catch { return {}; } }
  mappedHeader(field: string): string { return this.mapping[field] || ''; }
  setMapping(field: string, header: string): void { const next = { ...this.mapping }; if (header) next[field] = header; else delete next[field]; this.mapping = next; }
  headerAlreadyMapped(field: string, header: string): boolean { return !!header && Object.keys(this.mapping).some(key => key !== field && this.mapping[key] === header); }
  saveMapping(): void { if (!this.selectedImport || this.savingMapping) return; const duplicate = Object.entries(this.mapping).find(([key, value]) => this.headerAlreadyMapped(key, value)); if (duplicate) { this.errorMessage = 'Each source column can only be mapped once.'; return; } this.savingMapping = true; this.errorMessage = ''; this.successMessage = ''; this.portfolioService.updateMapping(this.selectedImport.id, this.mapping).subscribe({ next: result => { this.savingMapping = false; this.selectedImport = result; this.mapping = this.parseObject(result.mappingJson); this.successMessage = 'Mapping saved. Row matches and decisions have been reset; review them again.'; this.loadImportDetail(result.id); this.loadImports(); }, error: error => { this.savingMapping = false; this.setError(error, 'Unable to save field mapping.'); } }); }
  setDecision(row: TenantPortfolioImportRow, decision: TenantPortfolioRowDecision): void { row.decision = decision; }
  hasMatch(row: TenantPortfolioImportRow): boolean { return !!(row.matchedPropertyId || row.matchedUnitId || row.matchedResidentId); }
  hasBlockingError(row: TenantPortfolioImportRow): boolean { return row.status === 'ERROR'; }
  canChooseCreate(row: TenantPortfolioImportRow): boolean { return !this.hasMatch(row) && !this.hasBlockingError(row); }
  canChooseMerge(row: TenantPortfolioImportRow): boolean { return this.hasMatch(row) && !this.hasBlockingError(row); }
  saveDecision(row: TenantPortfolioImportRow): void { if (!this.selectedImport || this.savingRowId !== null) return; if (row.decision === 'CREATE' && !this.canChooseCreate(row)) { this.errorMessage = 'This row cannot be created while an existing match or validation error remains.'; return; } if (row.decision === 'MERGE' && !this.canChooseMerge(row)) { this.errorMessage = 'Merge requires a matched existing record and no blocking validation error.'; return; } this.savingRowId = row.id; this.errorMessage = ''; this.portfolioService.updateRowDecision(this.selectedImport.id, row.id, { decision: row.decision, matchedPropertyId: row.matchedPropertyId ?? undefined, matchedUnitId: row.matchedUnitId ?? undefined, matchedResidentId: row.matchedResidentId ?? undefined }).subscribe({ next: updated => { this.savingRowId = null; this.rows = this.rows.map(item => item.id === updated.id ? updated : item); this.successMessage = `Row ${updated.rowNumber} decision saved.`; this.loadImportDetail(this.selectedImport!.id); }, error: error => { this.savingRowId = null; this.setError(error, 'Unable to save row decision.'); } }); }
  get canApprove(): boolean { return !!this.selectedImport && this.selectedImport.status === 'READY_FOR_REVIEW' && this.rows.length > 0 && this.rows.every(row => row.decision !== 'REVIEW'); }
  requestApproval(): void { this.showApprovalConfirmation = true; this.errorMessage = ''; }
  cancelApproval(): void { this.showApprovalConfirmation = false; }
  approveImport(): void { if (!this.selectedImport || !this.canApprove || this.approving) return; this.approving = true; this.showApprovalConfirmation = false; this.errorMessage = ''; this.portfolioService.approve(this.selectedImport.id).subscribe({ next: result => { this.approving = false; this.selectedImport = result; this.successMessage = 'Import approved and processed successfully.'; this.loadImportDetail(result.id); this.loadImports(); }, error: error => { this.approving = false; this.setError(error, 'Import approval failed. Check all row decisions and validation issues.'); } }); }
  statusClass(status: string): string { if (['COMPLETED', 'VALID', 'COMMITTED', 'APPROVED'].includes(status)) return 'success'; if (['FAILED', 'ERROR', 'CANCELLED'].includes(status)) return 'danger'; if (['WARNING', 'READY_FOR_REVIEW', 'PROCESSING'].includes(status)) return 'warning'; return 'secondary'; }
  displayJson(value?: string | null): string { if (!value) return '—'; try { const parsed = JSON.parse(value); return typeof parsed === 'string' ? parsed : JSON.stringify(parsed); } catch { return value; } }
  issueList(value?: string | null): string[] { try { const parsed = JSON.parse(value || '[]'); return Array.isArray(parsed) ? parsed.map(item => typeof item === 'string' ? item : JSON.stringify(item)) : [String(parsed)]; } catch { return value ? [value] : []; } }
  private setError(error: unknown, fallback: string): void { const response = error as HttpErrorResponse; this.errorMessage = response?.error?.message || response?.error?.error || response?.message || fallback; }
}
