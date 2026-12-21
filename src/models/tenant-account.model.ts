
// =========================================================
// TENANT ACCOUNT SUMMARY
// =========================================================

export interface TenantAccountSummary {
  // Lease and tenant identification
  leaseId: number;
  leaseReference: string;
  tenantName: string;

  // Financial account summary
  totalRentCharged: number;
  totalValidPayments: number;
  totalOutstanding: number;
  overdueArrears: number;
  availableCredit: number;
  netAccountPosition: number;
  nextRentDueDate: string | null;

  // Property and accommodation
  propertyName: string;
  unitName: string;
  tenantImageUrl?: string | null;

  // =======================================================
  // CONTACT INFORMATION
  // =======================================================

  tenantPhoneNumber?: string | null;
  tenantEmail?: string | null;
  tenantAddress?: string | null;

  // =======================================================
  // TENANT REGISTRATION INFORMATION
  // =======================================================

  tenantIdentificationType?: string | null;
  tenantIdentificationNumber?: string | null;
  tenantOccupation?: string | null;

  // Emergency contact
  tenantEmergencyContactName?: string | null;
  tenantEmergencyContactPhone?: string | null;

  // =======================================================
  // LEASE INFORMATION
  // =======================================================

  leaseStartDate?: string | null;
  leaseEndDate?: string | null;
  monthlyRent?: number | null;
  securityDeposit?: number | null;
  rentDueDay?: number | null;
  leaseStatus?: string | null;
}

// =========================================================
// TENANT RENT STATEMENT TRANSACTION
// =========================================================

export interface TenantRentStatementTransaction {
  date: string;
  type: string;
  reference: string;
  description: string;
  debit: number;
  credit: number;
  runningBalance: number;
}

// =========================================================
// TENANT RENT STATEMENT
// =========================================================

export interface TenantRentStatement {
  leaseId: number;
  leaseReference: string;
  tenantName: string;

  from: string;
  to: string;

  openingBalance: number;
  totalCharges: number;
  totalPayments: number;
  totalReversals: number;
  closingBalance: number;

  transactions: TenantRentStatementTransaction[];
}
