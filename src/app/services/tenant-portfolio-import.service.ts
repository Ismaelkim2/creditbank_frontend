
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export type TenantPortfolioFileType = 'XLSX' | 'CSV';

export type TenantPortfolioImportStatus =
  | 'UPLOADED'
  | 'PROCESSING'
  | 'READY_FOR_REVIEW'
  | 'APPROVED'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED';

export type TenantPortfolioRowStatus =
  | 'PENDING'
  | 'VALID'
  | 'WARNING'
  | 'ERROR'
  | 'APPROVED'
  | 'SKIPPED'
  | 'COMMITTED';

export type TenantPortfolioRowDecision =
  | 'CREATE'
  | 'MERGE'
  | 'SKIP'
  | 'REVIEW';

export interface TenantPortfolioImport {
  id: number;
  originalFilename: string;
  fileType: TenantPortfolioFileType;
  status: TenantPortfolioImportStatus;
  totalRows: number;
  validRows: number;
  warningRows: number;
  errorRows: number;
  headersJson?: string | null;
  mappingJson?: string | null;
  errorMessage?: string | null;
  createdAt?: string | null;
  approvedAt?: string | null;
  completedAt?: string | null;
}

export interface TenantPortfolioImportRow {
  id: number;
  rowNumber: number;
  rawDataJson?: string | null;
  normalizedDataJson?: string | null;
  status: TenantPortfolioRowStatus;
  decision: TenantPortfolioRowDecision;
  issuesJson?: string | null;
  matchedPropertyId?: number | null;
  matchedUnitId?: number | null;
  matchedResidentId?: number | null;
  matchedLeaseId?: number | null;
  createdPropertyId?: number | null;
  createdUnitId?: number | null;
  createdResidentId?: number | null;
  createdLeaseId?: number | null;
}

export interface TenantPortfolioRowDecisionRequest {
  decision: TenantPortfolioRowDecision;
  matchedPropertyId?: number | null;
  matchedUnitId?: number | null;
  matchedResidentId?: number | null;
}

/**
 * All normalized fields supported by the portfolio import editor.
 */
export interface TenantPortfolioImportRowData {
  property_code: string;
  property_name: string;
  property_type: string;
  county: string;
  town: string;
  address: string;
  unit_number: string;
  floor: string;
  unit_type: string;
  monthly_rent: string;
  deposit_amount: string;
  resident_name: string;
  identification_type: string;
  identification_number: string;
  phone_number: string;
  email: string;
  lease_start_date: string;
  lease_end_date: string;
  rent_due_day: string;
}

/**
 * Backend request DTO:
 * {
 *   "data": {
 *     "property_name": "...",
 *     "unit_number": "..."
 *   }
 * }
 */
export interface TenantPortfolioImportRowDataRequest {
  data: Partial<TenantPortfolioImportRowData>;
}

export const TENANT_PORTFOLIO_MAPPING_FIELDS = [
  { key: 'property_code', label: 'Property code' },
  { key: 'property_name', label: 'Property name' },
  { key: 'property_type', label: 'Property type' },
  { key: 'county', label: 'County' },
  { key: 'town', label: 'Town' },
  { key: 'address', label: 'Address' },
  { key: 'unit_number', label: 'Unit number' },
  { key: 'floor', label: 'Floor' },
  { key: 'unit_type', label: 'Unit type' },
  { key: 'monthly_rent', label: 'Monthly rent' },
  { key: 'deposit_amount', label: 'Deposit amount' },
  { key: 'resident_name', label: 'Resident name' },
  { key: 'identification_type', label: 'Identification type' },
  { key: 'identification_number', label: 'Identification number' },
  { key: 'phone_number', label: 'Phone number' },
  { key: 'email', label: 'Email' },
  { key: 'lease_start_date', label: 'Lease start date' },
  { key: 'lease_end_date', label: 'Lease end date' },
  { key: 'rent_due_day', label: 'Rent due day' }
] as const;

@Injectable({
  providedIn: 'root'
})
export class TenantPortfolioImportService {

  private readonly endpoint =
    `${environment.apiUrl}/tenant/portfolio-imports`;

  constructor(
    private readonly http: HttpClient
  ) {}

  upload(file: File): Observable<TenantPortfolioImport> {
    const body = new FormData();
    body.append('file', file);

    return this.http.post<TenantPortfolioImport>(
      this.endpoint,
      body
    );
  }

  list(): Observable<TenantPortfolioImport[]> {
    return this.http.get<TenantPortfolioImport[]>(
      this.endpoint
    );
  }

  get(id: number): Observable<TenantPortfolioImport> {
    return this.http.get<TenantPortfolioImport>(
      `${this.endpoint}/${id}`
    );
  }

  getRows(id: number): Observable<TenantPortfolioImportRow[]> {
    return this.http.get<TenantPortfolioImportRow[]>(
      `${this.endpoint}/${id}/rows`
    );
  }

  updateMapping(
    id: number,
    mapping: Record<string, string>
  ): Observable<TenantPortfolioImport> {
    return this.http.put<TenantPortfolioImport>(
      `${this.endpoint}/${id}/mapping`,
      { mapping }
    );
  }

  /**
   * Save manually edited normalized row data.
   *
   * PUT /api/tenant/portfolio-imports/{id}/rows/{rowId}/data
   */
  updateRowData(
    id: number,
    rowId: number,
    request: TenantPortfolioImportRowDataRequest
  ): Observable<TenantPortfolioImportRow> {
    return this.http.put<TenantPortfolioImportRow>(
      `${this.endpoint}/${id}/rows/${rowId}/data`,
      request
    );
  }

  updateRowDecision(
    id: number,
    rowId: number,
    request: TenantPortfolioRowDecisionRequest
  ): Observable<TenantPortfolioImportRow> {
    return this.http.put<TenantPortfolioImportRow>(
      `${this.endpoint}/${id}/rows/${rowId}/decision`,
      request
    );
  }

  approve(id: number): Observable<TenantPortfolioImport> {
    return this.http.post<TenantPortfolioImport>(
      `${this.endpoint}/${id}/approve`,
      {}
    );
  }
}
