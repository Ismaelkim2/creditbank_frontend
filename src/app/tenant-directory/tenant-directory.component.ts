
import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { interval, Subject, takeUntil } from 'rxjs';

import {
  TenantDirectoryService,
  TenantPropertyRecord,
  TenantUnitRecord,
  TenantResidentRecord,
  TenantLeaseAssignment
} from '../services/tenant-directory.service';
import { TenantInvitationChannel, TenantInvitationRequest, TenantInvitationResponse, TenantOnboardingService } from '../services/tenant-onboarding.service';
import { TenantResidentResponse } from '../services/tenant-resident-request.service';
import { TenantCommunicationService, TenantEmailRequest } from '../services/tenant-communication.service';

type DirectoryType = 'properties' | 'units' | 'tenants';

interface AnalyticsItem {
  label: string;
  count: number;
  percent: number;
}

interface StatusOption {
  value: string;
  label: string;
}

@Component({
  selector: 'app-tenant-directory',
  templateUrl: './tenant-directory.component.html',
  styleUrls: ['./tenant-directory.component.css']
})
export class TenantDirectoryComponent implements OnInit, OnDestroy {

  directoryType: DirectoryType = 'properties';

  properties: TenantPropertyRecord[] = [];
  units: TenantUnitRecord[] = [];
  residents: TenantResidentRecord[] = [];

  // Independent display preferences for the two directories
unitDisplayMode: 'cards' | 'table' = 'cards';
tenantDisplayMode: 'cards' | 'table' = 'cards';

  loading = false;
  errorMessage = '';
  warningMessage = '';
  searchTerm = '';
  statusFilter = 'ALL';
  selectedRecordId: number | null = null;

  // Independent state for the three-dot tenant action menu.
activeTenantMenuId: number | null = null;

  page = 1;
  pageSize = 10;

  readonly pageSizeOptions = [5, 10, 25, 50];

  private readonly destroy$ = new Subject<void>();

  // Separate image error tracking for each directory.
  propertyImageErrors: Record<number, boolean> = {};
  unitImageErrors: Record<number, boolean> = {};
  tenantImageErrors: Record<number, boolean> = {};


// =========================================================
// TENANT SELF-ONBOARDING
// =========================================================

pendingRegistrations: TenantResidentResponse[] = [];

tenantInvitations: TenantInvitationResponse[] = [];

loadingPendingRegistrations = false;
loadingInvitations = false;

sendingInvitation = false;
processingTenantId: number | null = null;
processingInvitationId: number | null = null;

onboardingError = '';
onboardingSuccess = '';

showAllInvitationHistory = false;

invitationForm = {
  tenantName: '',
  email: '',
  phoneNumber: '',
  channel: 'SMS' as TenantInvitationChannel
};

invitationLinkToShare = '';
selectedInvitation: TenantInvitationResponse | null = null;

showInvitationForm = false;
showPendingApprovals = true;

pendingRejectionReasons: Record<number, string> = {};
onInvitationChannelChanged(channel: TenantInvitationChannel): void {
  this.invitationForm.channel = channel;
}

showManualShare = false;

invitationClock = Date.now();

// =====================================================
// TENANT EMAIL COMPOSER
// =====================================================

showTenantEmailComposer = false;
sendingTenantEmail = false;

selectedEmailTenant: TenantResidentRecord | null = null;

tenantEmailSubject = '';
tenantEmailMessage = '';

tenantEmailError = '';
tenantEmailSuccess = '';

 constructor(
  private readonly directoryService: TenantDirectoryService,
  private readonly onboardingService: TenantOnboardingService,
    private readonly communicationService: TenantCommunicationService,
  private readonly route: ActivatedRoute,
  private readonly router: Router
) {}

  // =========================================================
  // INITIALIZATION
  // =========================================================

 ngOnInit(): void {

interval(60_000)
  .pipe(takeUntil(this.destroy$))
  .subscribe(() => {
    this.invitationClock = Date.now();
  });

  this.route.data
    .pipe(takeUntil(this.destroy$))
    .subscribe(data => {

      const routeDirectory = data['directory'];

      // Route data is preferred; URL is the fallback.
      const url = this.router.url.split('?')[0].split('#')[0];

      const directoryFromUrl: DirectoryType | null =
        url.includes('/tenant/tenants') ? 'tenants' :
        url.includes('/tenant/units') ? 'units' :
        url.includes('/tenant/properties') ? 'properties' :
        null;

      const resolvedDirectory: unknown =
        routeDirectory ?? directoryFromUrl;

      if (
        resolvedDirectory !== 'properties' &&
        resolvedDirectory !== 'units' &&
        resolvedDirectory !== 'tenants'
      ) {
        this.loading = false;
        this.errorMessage =
          'Unable to determine the requested directory. Please check the navigation route.';
        console.error('Invalid directory route:', {
          routeDirectory,
          currentUrl: url
        });
        return;
      }

      this.directoryType = resolvedDirectory;

      // Reset directory-specific UI state.
      this.searchTerm = '';
      this.statusFilter = 'ALL';
      this.selectedRecordId = null;
      this.page = 1;
      this.errorMessage = '';
      this.warningMessage = '';

      // Load the selected directory.
      this.loadDirectory();
    });
}
  // =========================================================
  // PAGE INFORMATION
  // =========================================================

  get pageTitle(): string {
    return {
      properties: 'Properties',
      units: 'Units',
      tenants: 'Tenants'
    }[this.directoryType];
  }

  get pageDescription(): string {
    return {
      properties: 'Understand and manage your rental property portfolio.',
      units: 'Monitor unit availability and rental inventory across properties.',
      tenants: 'Manage tenant profiles, contact information and account status.'
    }[this.directoryType];
  }

  get registrationRoute(): string {
    return {
      properties: '/app/tenant/properties/register',
      units: '/app/tenant/units',
      tenants: '/app/tenant/register'
    }[this.directoryType];
  }

  get registrationLabel(): string {
    return {
      properties: 'Register Property',
      units: 'Manage Units',
      tenants: 'Register Tenant'
    }[this.directoryType];
  }

  get directoryIcon(): string {
    return {
      properties: 'fa-building',
      units: 'fa-door-open',
      tenants: 'fa-users'
    }[this.directoryType];
  }

  // =========================================================
  // FILTERED RECORDS
  // =========================================================

  get filteredProperties(): TenantPropertyRecord[] {
    const query = this.searchTerm.trim().toLowerCase();

    return this.properties.filter(property =>
      (
        !query ||
        [
          property.name,
          property.propertyCode,
          property.propertyType,
          property.county,
          property.town,
          property.address,
          property.status
        ].some(value => this.includes(value, query))
      ) && this.matchesStatus(property.status)
    );
  }

  get filteredUnits(): TenantUnitRecord[] {
    const query = this.searchTerm.trim().toLowerCase();

    return this.units.filter(unit =>
      (
        !query ||
        [
          unit.unitNumber,
          unit.propertyName,
          unit.propertyCode,
          unit.unitType,
          unit.floor,
          unit.status
        ].some(value => this.includes(value, query))
      ) && this.matchesStatus(unit.status)
    );
  }

  get filteredResidents(): TenantResidentRecord[] {
    const query = this.searchTerm.trim().toLowerCase();

    return this.residents.filter(resident =>
      (
        !query ||
        [
          resident.fullName,
          resident.identificationNumber,
          resident.identificationType,
          resident.phoneNumber,
          resident.email,
          resident.address,
          resident.status
        ].some(value => this.includes(value, query))
      ) && this.matchesStatus(resident.status)
    );
  }

  // =========================================================
  // RECORD COUNTS
  // =========================================================

  get totalRecords(): number {
    switch (this.directoryType) {
      case 'properties':
        return this.properties.length;

      case 'units':
        return this.units.length;

      case 'tenants':
        return this.residents.length;
    }
  }

  get visibleRecords(): number {
    switch (this.directoryType) {
      case 'properties':
        return this.filteredProperties.length;

      case 'units':
        return this.filteredUnits.length;

      case 'tenants':
        return this.filteredResidents.length;
    }
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.visibleRecords / this.pageSize));
  }

  get pageStart(): number {
    return this.visibleRecords
      ? (this.page - 1) * this.pageSize + 1
      : 0;
  }

  get pageEnd(): number {
    return Math.min(this.page * this.pageSize, this.visibleRecords);
  }

  // =========================================================
  // PAGINATED RECORDS
  // =========================================================

  get paginatedProperties(): TenantPropertyRecord[] {
    return this.paginate(this.filteredProperties);
  }

  get paginatedUnits(): TenantUnitRecord[] {
    return this.paginate(this.filteredUnits);
  }

  get paginatedResidents(): TenantResidentRecord[] {
    return this.paginate(this.filteredResidents);
  }

  // =========================================================
  // DIRECTORY ANALYTICS
  // =========================================================

  get activeRecords(): number {
    return this.currentStatuses().filter(status =>
      ['ACTIVE', 'OCCUPIED', 'APPROVED', 'CURRENT'].includes(status)
    ).length;
  }

  get attentionRecords(): number {
    return this.currentStatuses().filter(status =>
      [
        'PENDING',
        'INACTIVE',
        'VACANT',
        'UNDER_MAINTENANCE',
        'SUSPENDED',
        'TERMINATED',
        'CLOSED',
        'DELINQUENT'
      ].includes(status)
    ).length;
  }

  get statusCoverage(): number {
    return this.totalRecords
      ? Math.round((this.activeRecords / this.totalRecords) * 100)
      : 0;
  }

  get propertyTypeAnalytics(): AnalyticsItem[] {
    const types = [
      'RESIDENTIAL',
      'COMMERCIAL',
      'MIXED_USE',
      'INDUSTRIAL',
      'LAND',
      'OTHER'
    ];

    return this.toAnalytics(
      types.map(type => ({
        label: this.prettyLabel(type),
        count: this.properties.filter(
          property => (property.propertyType || '').toUpperCase() === type
        ).length
      }))
    ).filter(item => item.count > 0);
  }

  get countyAnalytics(): AnalyticsItem[] {
    const counts = new Map<string, number>();

    this.properties.forEach(property => {
      const county = (property.county || '').trim() || 'Not specified';

      counts.set(county, (counts.get(county) || 0) + 1);
    });

    return this.toAnalytics(
      Array.from(counts, ([label, count]) => ({ label, count }))
    ).slice(0, 5);
  }

  get unitStatusAnalytics(): AnalyticsItem[] {
    return this.statusAnalytics(this.units.map(unit => unit.status));
  }

  get tenantStatusAnalytics(): AnalyticsItem[] {
    return this.statusAnalytics(this.residents.map(resident => resident.status));
  }

  get statusOptions(): StatusOption[] {
    const distinct = Array.from(
      new Set(this.currentStatuses().filter(Boolean))
    ).sort();

    return [
      { value: 'ALL', label: 'All statuses' },
      ...distinct.map(status => ({
        value: status,
        label: this.prettyLabel(status)
      }))
    ];
  }

  // =========================================================
  // LOAD DIRECTORY RECORDS
  // =========================================================

  loadDirectory(): void {
    this.loading = true;
    this.errorMessage = '';
    this.warningMessage = '';

    this.properties = [];
    this.units = [];
    this.residents = [];

    // Reset image errors when fresh records are loaded.
    this.propertyImageErrors = {};
    this.unitImageErrors = {};
    this.tenantImageErrors = {};

    this.selectedRecordId = null;
    this.page = 1;

    this.closeTenantMenu();
    // -------------------------------------------------------
    // PROPERTY DIRECTORY
    // -------------------------------------------------------

  
// -------------------------------------------------------
// PROPERTY DIRECTORY
// Load properties, units and tenant occupancy information.
// -------------------------------------------------------

if (this.directoryType === 'properties') {

  this.directoryService.getProperties()
    .pipe(takeUntil(this.destroy$))
    .subscribe({

      next: properties => {

        this.properties = properties ?? [];

        // No properties: nothing else needs to be loaded.
        if (this.properties.length === 0) {
          this.units = [];
          this.residents = [];
          this.loading = false;
          return;
        }

        // Load all units belonging to the owner's properties.
        this.directoryService.getUnitsAcrossProperties(this.properties)
          .pipe(takeUntil(this.destroy$))
          .subscribe({

            next: result => {

              const loadedUnits = result.units ?? [];

              // Preserve partial loading warnings.
              if ((result.failedPropertyIds ?? []).length > 0) {
                this.warningMessage =
                  `Units could not be loaded for ${result.failedPropertyIds.length} property or properties. Portfolio figures may be incomplete.`;
              }

              // Load tenants and their lease assignments.
              this.directoryService.getResidents()
                .pipe(takeUntil(this.destroy$))
                .subscribe({

                  next: residents => {

                    this.residents = residents ?? [];

                    // Match units with tenants having active leases.
                    this.units = loadedUnits.map(unit => {

                      const tenants = this.residents.filter(resident =>
                        (resident.assignments ?? []).some(assignment =>
                          Number(assignment.unitId) === Number(unit.id) &&
                          Number(assignment.propertyId) === Number(unit.propertyId) &&
                          (assignment.leaseStatus ?? '').toUpperCase() === 'ACTIVE'
                        )
                      );

                      return {
                        ...unit,
                        tenants,
                        status: tenants.length > 0
                          ? 'OCCUPIED'
                          : unit.status
                      };

                    });

                    this.loading = false;
                  },

                  error: error => {

                    console.error(
                      'Could not load tenant occupancy information:',
                      error
                    );

                    // Keep unit data even if tenant loading fails.
                    this.units = loadedUnits.map(unit => ({
                      ...unit,
                      tenants: []
                    }));

                    this.warningMessage =
                      'Property and unit records loaded, but tenant occupancy information could not be retrieved.';

                    this.loading = false;
                  }

                });

            },

            error: error => {

              console.error('Could not load property units:', error);

              this.units = [];
              this.residents = [];

              this.warningMessage =
                'Properties loaded successfully, but their unit information could not be retrieved.';

              this.loading = false;
            }

          });

      },

      error: error => this.handleLoadError(error)

    });

  return;
}


    // -------------------------------------------------------
    // TENANT DIRECTORY
    // -------------------------------------------------------

   if (this.directoryType === 'tenants') {

  this.directoryService.getResidents()
    .pipe(takeUntil(this.destroy$))
    .subscribe({

      next: records => {

        this.residents = records ?? [];
        this.loading = false;

        // Load onboarding workflows independently.
        this.loadPendingRegistrations();
        this.loadTenantInvitations();
      },

      error: error => this.handleLoadError(error)

    });

  return;
}

    // -------------------------------------------------------
    // UNIT DIRECTORY
    // First load properties, then load units across them.
    // -------------------------------------------------------

    this.directoryService.getProperties()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: properties => {
          this.properties = properties ?? [];

this.directoryService.getUnitsAcrossProperties(this.properties)
  .pipe(takeUntil(this.destroy$))
  .subscribe({
    next: result => {

      // Load tenant records together with the units.
      this.directoryService.getResidents()
        .pipe(takeUntil(this.destroy$))
        .subscribe({

          next: residents => {

            this.residents = residents ?? [];

            // Match each unit against tenants with ACTIVE leases.
            this.units = (result.units ?? []).map(unit => {

              const tenants = this.residents.filter(resident =>
                (resident.assignments ?? []).some(assignment =>
                  Number(assignment.unitId) === Number(unit.id) &&
                  (assignment.leaseStatus ?? '').toUpperCase() === 'ACTIVE'
                )
              );

              return {
                ...unit,
                tenants,

                // Keep the displayed unit status consistent
                // with the active lease assignments.
                status: tenants.length > 0
                  ? 'OCCUPIED'
                  : unit.status
              };

            });

           if ((result.failedPropertyIds ?? []).length > 0) {
  this.warningMessage =
    `Units could not be loaded for ${result.failedPropertyIds.length} property or properties. The directory may be incomplete.`;
}

            this.loading = false;
          },

          error: error => {

            console.error('Could not load tenant occupancy information:', error);

            // Preserve the unit records and their existing statuses.
            this.units = (result.units ?? []).map(unit => ({
              ...unit,
              tenants: []
            }));

            this.warningMessage =
              'Unit records loaded, but tenant occupancy details could not be retrieved. Please refresh.';

            this.loading = false;
          }

        });
    },

    error: error => this.handleLoadError(error)
  });
        },
        error: error => this.handleLoadError(error)
      });
  }

  refresh(): void {
    if (!this.loading) {
      this.loadDirectory();
    }
  }

  // =========================================================
  // SEARCH, FILTERS AND PAGINATION
  // =========================================================

  onFiltersChanged(): void {
    this.page = 1;
    this.selectedRecordId = null;
    this.closeTenantMenu();
  }

  onPageSizeChanged(value: string | number): void {
    const size = Number(value);

    if (this.pageSizeOptions.includes(size)) {
      this.pageSize = size;
      this.page = 1;
      this.selectedRecordId = null;
    }
  }

  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages) {
      this.page = page;
      this.selectedRecordId = null;
    }
    this.closeTenantMenu();
  }

  get pageNumbers(): number[] {
    const start = Math.max(
      1,
      Math.min(this.page - 2, this.totalPages - 4)
    );

    const end = Math.min(this.totalPages, start + 4);

    return Array.from(
      { length: end - start + 1 },
      (_, index) => start + index
    );
  }

  clearFilters(): void {
    this.searchTerm = '';
    this.statusFilter = 'ALL';
    this.page = 1;
    this.selectedRecordId = null;
    this.closeTenantMenu();
  }

  // =========================================================
  // EXPAND / COLLAPSE RECORD DETAILS
  // =========================================================

  toggleDetails(id: number): void {
    this.selectedRecordId = this.selectedRecordId === id ? null : id;
  }

  isExpanded(id: number): boolean {
    return this.selectedRecordId === id;
  }

  // =========================================================
  // PROPERTY IMAGE HANDLING
  // =========================================================

  getPropertyImageUrl(imageUrl: string | null | undefined): string {
    return this.directoryService.getPropertyImageUrl(imageUrl);
  }

  onPropertyImageError(propertyId: number): void {
    this.propertyImageErrors[propertyId] = true;

    console.error('Property photograph failed to load:', {
      propertyId,
      imageUrl: this.properties.find(p => p.id === propertyId)?.imageUrl
    });
  }

  // =========================================================
  // UNIT IMAGE HANDLING
  // =========================================================

  getUnitImageUrl(imageUrl: string | null | undefined): string {
    if (!imageUrl) {
      return '';
    }

    return this.directoryService.getPropertyImageUrl(imageUrl);
  }

  onUnitImageError(unitId: number): void {
    this.unitImageErrors[unitId] = true;

    const unit = this.units.find(item => item.id === unitId);

    console.error('Unit photograph failed to load:', {
      unitId,
      imageUrl: unit?.imageUrl,
      resolvedImageUrl: unit?.imageUrl
        ? this.getUnitImageUrl(unit.imageUrl)
        : null
    });
  }

  // =========================================================
  // TENANT IMAGE HANDLING
  // =========================================================

  /**
   * Resolves the tenant photograph URL.
   *
   * Uses the same backend-origin resolver as properties and
   * units, supporting paths such as:
   *
   * /uploads/tenants/tenant-photo.jpg
   *
   * This prevents Angular from requesting the image from
   * the frontend hosting domain instead of the backend.
   */
  getTenantImageUrl(imageUrl: string | null | undefined): string {
    if (!imageUrl) {
      return '';
    }

    return this.directoryService.getPropertyImageUrl(imageUrl);
  }

  /**
   * Displays the fallback user icon if the tenant image
   * is missing or the browser cannot load it.
   */
  onTenantImageError(tenantId: number): void {
    this.tenantImageErrors[tenantId] = true;

    const resident = this.residents.find(
      item => item.id === tenantId
    );

    console.error('Tenant photograph failed to load:', {
      tenantId,
      imageUrl: resident?.imageUrl,
      resolvedImageUrl: resident?.imageUrl
        ? this.getTenantImageUrl(resident.imageUrl)
        : null
    });
  }

  // =========================================================
  // NAVIGATION
  // =========================================================

  openRoute(path: string): void {

  if (!path.startsWith('/app/tenant/')) {
    console.error('Invalid tenant navigation path:', path);
    return;
  }

  if (this.router.url.split('?')[0] === path) {
    return;
  }

  this.errorMessage = '';
  this.warningMessage = '';

  this.router.navigateByUrl(path)
    .then(navigated => {

      if (!navigated) {
        this.errorMessage =
          'Navigation was cancelled. Please try again.';
      }

    })
    .catch(error => {

      console.error('Tenant directory navigation failed:', error);

      this.errorMessage =
        'Unable to open the requested directory. Please try again.';

    });
}

  // =========================================================
  // STATUS DISPLAY
  // =========================================================

  statusClass(status: string | null | undefined): string {
    const normalized = (status ?? '').toUpperCase();

    if (
      ['ACTIVE', 'OCCUPIED', 'APPROVED', 'CURRENT', 'AVAILABLE']
        .includes(normalized)
    ) {
      return 'status-positive';
    }

    if (
      ['VACANT', 'PENDING', 'INACTIVE', 'UNDER_MAINTENANCE']
        .includes(normalized)
    ) {
      return 'status-warning';
    }

    if (
      ['SUSPENDED', 'CLOSED', 'TERMINATED', 'DELINQUENT']
        .includes(normalized)
    ) {
      return 'status-negative';
    }

    return 'status-neutral';
  }

  prettyLabel(value: string | null | undefined): string {
    return (value || 'Unknown')
      .replace(/_/g, ' ')
      .toLowerCase()
      .replace(/\b\w/g, letter => letter.toUpperCase());
  }

  trackById(index: number, item: { id: number }): number {
    return item.id;
  }

  // =========================================================
  // DIRECTORY ACTIONS
  // =========================================================

  runRecordAction(action: string, recordId: number): void {
    switch (action) {
      case 'view':
        this.toggleDetails(recordId);
        break;

      case 'edit':
        this.editRecord(recordId);
        break;

      case 'units':
  this.openRoute('/app/tenant/units/directory');
  break;

      case 'register-tenant':
        this.openRoute('/app/tenant/register');
        break;

      case 'register-property':
        this.openRoute('/app/tenant/properties/register');
        break;

      case 'reminder':
        this.warningMessage =
          'Reminder sending is not activated in this directory yet. Connect this action to the notification service.';
        break;

      case 'payments':
        this.warningMessage =
          'Payment history requires the rent ledger/payment route to be connected.';
        break;

      case 'maintenance':
        this.warningMessage =
          'Maintenance requests require the maintenance workflow route/API to be connected.';
        break;

      case 'lease':
        this.warningMessage =
          'Lease management requires the lease workflow route/API to be connected.';
        break;

      default:
        this.warningMessage = 'This action is not available yet.';
    }
  }

  /**
   * Opens the appropriate management component and passes
   * the selected record ID to the destination component.
   */
  private editRecord(recordId: number): void {
    if (!Number.isFinite(recordId) || recordId <= 0) {
      this.errorMessage = 'Invalid record ID. Unable to edit this record.';
      return;
    }

    this.errorMessage = '';
    this.warningMessage = '';

    switch (this.directoryType) {

      case 'properties': {
        const property = this.properties.find(
          item => item.id === recordId
        );

        if (!property) {
          this.errorMessage = 'The selected property could not be found.';
          return;
        }

        this.router.navigate(
          ['/app/tenant/properties/register'],
          {
            queryParams: {
              editId: property.id
            }
          }
        ).catch(error => {
          console.error('Property edit navigation failed:', error);
          this.errorMessage = 'Unable to open the property edit form.';
        });

        break;
      }

      case 'units': {
        const unit = this.units.find(
          item => item.id === recordId
        );

        if (!unit) {
          this.errorMessage = 'The selected unit could not be found.';
          return;
        }

        this.router.navigate(
          ['/app/tenant/units'],
          {
            queryParams: {
              editId: unit.id,
              propertyId: unit.propertyId
            }
          }
        ).catch(error => {
          console.error('Unit edit navigation failed:', error);
          this.errorMessage = 'Unable to open the unit edit form.';
        });

        break;
      }

      case 'tenants': {
        const resident = this.residents.find(
          item => item.id === recordId
        );

        if (!resident) {
          this.errorMessage = 'The selected tenant could not be found.';
          return;
        }

        this.router.navigate(
          ['/app/tenant/register'],
          {
            queryParams: {
              editId: resident.id
            }
          }
        ).catch(error => {
          console.error('Tenant edit navigation failed:', error);
          this.errorMessage = 'Unable to open the tenant edit form.';
        });

        break;
      }

      default:
        this.warningMessage = 'Unsupported directory type.';
    }
  }

  // =========================================================
  // QUICK NAVIGATION
  // =========================================================

  get quickNavigation(): {
    label: string;
    icon: string;
    route: string;
    type: DirectoryType | 'payments' | 'reminders' | 'maintenance';
  }[] {
    return [
      {
        label: 'Properties',
        icon: 'fa-building',
        route: '/app/tenant/properties',
        type: 'properties'
      },
      {
  label: 'Units',
  icon: 'fa-door-open',
  route: '/app/tenant/units/directory',
  type: 'units'
},
      {
        label: 'Tenants',
        icon: 'fa-users',
        route: '/app/tenant/tenants',
        type: 'tenants'
      },
      {
        label: 'Rent & payments',
        icon: 'fa-money-bill-wave',
        route: '/app/tenant/rent',
        type: 'payments'
      },
      {
        label: 'Reminders',
        icon: 'fa-bell',
        route: '/app/tenant/reminders',
        type: 'reminders'
      },
      {
        label: 'Maintenance',
        icon: 'fa-screwdriver-wrench',
        route: '/app/tenant/maintenance',
        type: 'maintenance'
      }
    ];
  }

  // =========================================================
  // PRIVATE HELPERS
  // =========================================================

  private paginate<T>(records: T[]): T[] {
    const maxPage = Math.max(
      1,
      Math.ceil(records.length / this.pageSize)
    );

    if (this.page > maxPage) {
      this.page = maxPage;
    }

    const start = (this.page - 1) * this.pageSize;

    return records.slice(start, start + this.pageSize);
  }

  private currentStatuses(): string[] {
    switch (this.directoryType) {
      case 'properties':
        return this.properties.map(p => (p.status || '').toUpperCase());

      case 'units':
        return this.units.map(u => (u.status || '').toUpperCase());

      case 'tenants':
        return this.residents.map(r => (r.status || '').toUpperCase());
    }
  }

  private statusAnalytics(
    statuses: (string | null | undefined)[]
  ): AnalyticsItem[] {
    const counts = new Map<string, number>();

    statuses.forEach(value => {
      const label = this.prettyLabel(value);

      counts.set(label, (counts.get(label) || 0) + 1);
    });

    return this.toAnalytics(
      Array.from(counts, ([label, count]) => ({ label, count }))
    ).slice(0, 6);
  }

  private toAnalytics(
    items: { label: string; count: number }[]
  ): AnalyticsItem[] {
    const maximum = Math.max(1, ...items.map(item => item.count));

    return items
      .sort((a, b) =>
        b.count - a.count || a.label.localeCompare(b.label)
      )
      .map(item => ({
        ...item,
        percent: Math.round((item.count / maximum) * 100)
      }));
  }

  private matchesStatus(status: string | null | undefined): boolean {
    return this.statusFilter === 'ALL' ||
      (status ?? '').toUpperCase() === this.statusFilter;
  }

  private includes(value: unknown, query: string): boolean {
    return String(value ?? '').toLowerCase().includes(query);
  }

  private handleLoadError(error: HttpErrorResponse): void {
    console.error('Tenant directory loading failed:', error);

    this.loading = false;

    if (error.status === 401) {
      this.errorMessage =
        'Your session has expired. Please sign in again.';
    } else if (error.status === 403) {
      this.errorMessage =
        'You do not have permission to view these records.';
    } else if (error.status === 0) {
      this.errorMessage =
        'Cannot connect to the server. Check your connection and try again.';
    } else {
      this.errorMessage =
        error.error?.message ||
        'Records could not be loaded. Please try again.';
    }
  }



/* =========================================================
   PROPERTY PORTFOLIO METRICS
   ========================================================= */

getPropertyUnits(propertyId: number): TenantUnitRecord[] {
  return (this.units ?? []).filter(unit =>
    Number(unit.propertyId) === Number(propertyId)
  );
}

getPropertyUnitCount(propertyId: number): number {
  return this.getPropertyUnits(propertyId).length;
}

getPropertyOccupiedCount(propertyId: number): number {
  return this.getPropertyUnits(propertyId).filter(unit =>
    (unit.tenants?.length ?? 0) > 0 ||
    (unit.status ?? '').toUpperCase() === 'OCCUPIED'
  ).length;
}

getPropertyVacantCount(propertyId: number): number {
  return Math.max(
    0,
    this.getPropertyUnitCount(propertyId) -
    this.getPropertyOccupiedCount(propertyId)
  );
}

getPropertyOccupancyRate(propertyId: number): number {
  const total = this.getPropertyUnitCount(propertyId);

  return total === 0
    ? 0
    : Math.round(
        (this.getPropertyOccupiedCount(propertyId) / total) * 100
      );
}

getPropertyOccupancyClass(propertyId: number): string {
  const rate = this.getPropertyOccupancyRate(propertyId);

  if (rate >= 80) return 'occupancy-high';
  if (rate >= 50) return 'occupancy-medium';

  return 'occupancy-low';
}

getPropertyMonthlyPotential(propertyId: number): number {
  return this.getPropertyUnits(propertyId).reduce(
    (total, unit) => total + (Number(unit.monthlyRent) || 0),
    0
  );
}



// =========================================================
// TENANT SELF-ONBOARDING WORKFLOW
// =========================================================

get pendingRegistrationCount(): number {
  return this.pendingRegistrations.length;
}

get pendingInvitationCount(): number {
  return this.tenantInvitations.filter(invitation =>
    invitation.status === 'PENDING'
  ).length;
}

// ---------------------------------------------------------
// LOAD PENDING REGISTRATIONS
// ---------------------------------------------------------

loadPendingRegistrations(): void {

  this.loadingPendingRegistrations = true;
  this.onboardingError = '';

  this.onboardingService.getPendingRegistrations()
    .pipe(takeUntil(this.destroy$))
    .subscribe({

      next: records => {

        this.pendingRegistrations = records ?? [];
        this.loadingPendingRegistrations = false;

      },

      error: error => {

        console.error(
          'Could not load pending tenant registrations:',
          error
        );

        this.loadingPendingRegistrations = false;
        this.onboardingError =
          error.message || 'Pending registrations could not be loaded.';

      }

    });
}

// ---------------------------------------------------------
// LOAD INVITATION HISTORY
// ---------------------------------------------------------

loadTenantInvitations(): void {

  this.loadingInvitations = true;

  this.onboardingService.getInvitations()
    .pipe(takeUntil(this.destroy$))
    .subscribe({

      next: invitations => {

        this.tenantInvitations = invitations ?? [];
        this.loadingInvitations = false;

      },

      error: error => {

        console.error(
          'Could not load tenant invitations:',
          error
        );

        this.loadingInvitations = false;

      }

    });
}

// ---------------------------------------------------------
// TOGGLE INVITATION FORM
// ---------------------------------------------------------

openInvitationForm(): void {

  this.onboardingError = '';
  this.onboardingSuccess = '';
  this.invitationLinkToShare = '';

  this.invitationForm = {
    tenantName: '',
    email: '',
    phoneNumber: '',
    channel: 'SMS'
  };

  this.showInvitationForm = true;
}

closeInvitationForm(): void {

  if (this.sendingInvitation) {
    return;
  }

  this.showInvitationForm = false;
}

// ---------------------------------------------------------
// CHANGE DELIVERY CHANNEL
// ---------------------------------------------------------

setInvitationChannel(
  channel: TenantInvitationChannel
): void {

  this.invitationForm.channel = channel;
}

// ---------------------------------------------------------
// CREATE AND SEND INVITATION
// ---------------------------------------------------------


sendTenantInvitation(): void {

  this.onboardingError = '';
  this.onboardingSuccess = '';
  this.invitationLinkToShare = '';
  this.showManualShare = false;

  const tenantName = this.invitationForm.tenantName.trim();
  const email = this.invitationForm.email.trim().toLowerCase();
  const phoneNumber = this.invitationForm.phoneNumber.trim();

  if (!tenantName) {
    this.onboardingError = 'Enter the tenant full name.';
    return;
  }

  if (this.invitationForm.channel === 'EMAIL' && !email) {
    this.onboardingError =
      'Enter the tenant email address before sending an email invitation.';
    return;
  }

  if (this.invitationForm.channel === 'SMS' && !phoneNumber) {
    this.onboardingError =
      'Enter the tenant phone number before sending an SMS invitation.';
    return;
  }

  const request: TenantInvitationRequest = {
    tenantName,
    email: email || null,
    phoneNumber: phoneNumber || null,
    channel: this.invitationForm.channel
  };

  this.sendingInvitation = true;

  this.onboardingService.createInvitation(request)
    .pipe(takeUntil(this.destroy$))
    .subscribe({

      next: invitation => {

        this.sendingInvitation = false;

        console.log('Tenant invitation API response:', invitation);

        this.tenantInvitations = [
          invitation,
          ...this.tenantInvitations.filter(
            item => item.id !== invitation.id
          )
        ];

        this.selectedInvitation = invitation;

        // Use ONE consistent invitation-link variable.
        this.invitationLinkToShare =
          invitation.invitationUrl?.trim() || '';

        const deliveryFailed =
          invitation.deliveryStatus === 'EMAIL_FAILED' ||
          invitation.deliveryStatus === 'SMS_FAILED' ||
          invitation.deliveryStatus === 'MANUAL_SHARE';

        // Display manual sharing only when automatic delivery fails
        // and the backend has returned a valid invitation URL.
        this.showManualShare =
          deliveryFailed && !!this.invitationLinkToShare;

        this.showInvitationForm = false;

        if (
          invitation.deliveryStatus === 'EMAIL_SENT' ||
          invitation.deliveryStatus === 'SMS_SENT'
        ) {

          this.onboardingSuccess =
            `Invitation successfully sent to ${invitation.tenantName}.`;

        } else if (this.showManualShare) {

          this.onboardingSuccess =
            'Invitation created successfully. Automatic delivery failed. You can now share the registration link manually.';

        } else {

          this.onboardingError =
            'The invitation response did not contain a usable registration link. Check the backend invitation response.';

          console.error('Invitation URL missing:', invitation);
        }

      },

      error: error => {

        this.sendingInvitation = false;

        console.error(
          'Tenant invitation creation failed:',
          error
        );

        this.onboardingError =
          error.error?.message ||
          error.message ||
          'Could not create tenant invitation.';

      }

    });
}

// ---------------------------------------------------------
// COPY INVITATION LINK
// ---------------------------------------------------------


copyInvitationLink(
  invitation?: TenantInvitationResponse
): void {

  const link =
    invitation?.invitationUrl ||
    this.invitationLinkToShare;

  if (!link) {
    this.onboardingError =
      'There is no invitation link available to copy.';
    return;
  }

  if (navigator.clipboard?.writeText) {

    navigator.clipboard.writeText(link)
      .then(() => {
        this.onboardingError = '';
        this.onboardingSuccess =
          'Invitation link copied successfully.';
      })
      .catch(error => {
        console.error('Clipboard operation failed:', error);
        this.copyInvitationLinkFallback(link);
      });

  } else {

    this.copyInvitationLinkFallback(link);

  }
}

// ---------------------------------------------------------
// FALLBACK COPY FOR BROWSERS WITHOUT CLIPBOARD API
// ---------------------------------------------------------

private copyInvitationLinkFallback(link: string): void {

  const textarea = document.createElement('textarea');

  textarea.value = link;
  textarea.setAttribute('readonly', '');

  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';

  document.body.appendChild(textarea);

  textarea.select();

  const copied = document.execCommand('copy');

  document.body.removeChild(textarea);

  if (copied) {

    this.onboardingError = '';
    this.onboardingSuccess =
      'Invitation link copied successfully.';

  } else {

    this.onboardingError =
      'Copying failed. Please select and copy the invitation link manually.';

  }
}


shareInvitationViaWhatsApp(
  invitation?: TenantInvitationResponse
): void {

  const link =
    invitation?.invitationUrl ||
    this.invitationLinkToShare;

  if (!link) {
    this.onboardingError =
      'There is no registration link available to share.';
    return;
  }

  const tenantName =
    invitation?.tenantName ||
    this.selectedInvitation?.tenantName ||
    this.invitationForm.tenantName ||
    'Tenant';

  const message = encodeURIComponent(
    `Hello ${tenantName},\n\n` +
    `You have been invited to complete your tenant registration on CrediCore.\n\n` +
    `Please use this secure registration link:\n${link}\n\n` +
    `Kindly complete your registration before the link expires.`
  );

  window.open(
    `https://wa.me/?text=${message}`,
    '_blank',
    'noopener,noreferrer'
  );
}

// ---------------------------------------------------------
// CHECK WHETHER MANUAL SHARING IS AVAILABLE
// ---------------------------------------------------------

canShareInvitationManually(
  invitation: TenantInvitationResponse
): boolean {

  return invitation.status === 'PENDING' &&
    !!invitation.invitationUrl &&
    (
      invitation.deliveryStatus === 'EMAIL_FAILED' ||
      invitation.deliveryStatus === 'SMS_FAILED' ||
      invitation.deliveryStatus === 'MANUAL_SHARE'
    );
}

// ---------------------------------------------------------
// APPROVE TENANT REGISTRATION
// ---------------------------------------------------------

approveTenantRegistration(
  tenantId: number
): void {

  if (
    !Number.isFinite(tenantId) ||
    tenantId <= 0 ||
    this.processingTenantId !== null
  ) {
    return;
  }

  this.onboardingError = '';
  this.onboardingSuccess = '';

  this.processingTenantId = tenantId;

  this.onboardingService.approveTenant(tenantId)
    .pipe(takeUntil(this.destroy$))
    .subscribe({

      next: approvedTenant => {

        this.processingTenantId = null;

        this.pendingRegistrations =
          this.pendingRegistrations.filter(
            tenant => tenant.id !== tenantId
          );

        this.onboardingSuccess =
          `${approvedTenant.fullName} has been approved successfully.`;

        // Refresh the ordinary tenant directory.
        this.loadDirectory();

      },

      error: error => {

        this.processingTenantId = null;

        this.onboardingError =
          error.message || 'Tenant approval failed.';

      }

    });
}

// ---------------------------------------------------------
// REJECT TENANT REGISTRATION
// ---------------------------------------------------------

rejectTenantRegistration(
  tenantId: number,
  reason: string
): void {

  const rejectionReason = (reason || '').trim();

  if (!rejectionReason) {

    this.onboardingError =
      'Provide a reason for rejecting this registration.';

    return;
  }

  if (rejectionReason.length > 500) {

    this.onboardingError =
      'The rejection reason cannot exceed 500 characters.';

    return;
  }

  if (
    !Number.isFinite(tenantId) ||
    tenantId <= 0 ||
    this.processingTenantId !== null
  ) {
    return;
  }

  this.onboardingError = '';
  this.onboardingSuccess = '';

  this.processingTenantId = tenantId;

  this.onboardingService.rejectTenant(
    tenantId,
    rejectionReason
  )
    .pipe(takeUntil(this.destroy$))
    .subscribe({

      next: rejectedTenant => {

        this.processingTenantId = null;

        this.pendingRegistrations =
          this.pendingRegistrations.filter(
            tenant => tenant.id !== tenantId
          );

        this.onboardingSuccess =
          `${rejectedTenant.fullName}'s registration has been rejected.`;

        this.loadDirectory();

      },

      error: error => {

        this.processingTenantId = null;

        this.onboardingError =
          error.message || 'Tenant rejection failed.';

      }

    });
}

// ---------------------------------------------------------
// REVOKE INVITATION
// ---------------------------------------------------------

revokeTenantInvitation(
  invitationId: number
): void {

  if (
    !Number.isFinite(invitationId) ||
    invitationId <= 0 ||
    this.processingInvitationId !== null
  ) {
    return;
  }

  this.onboardingError = '';
  this.onboardingSuccess = '';

  this.processingInvitationId = invitationId;

  this.onboardingService.revokeInvitation(invitationId)
    .pipe(takeUntil(this.destroy$))
    .subscribe({

      next: () => {

        this.processingInvitationId = null;

        this.onboardingSuccess =
          'Tenant invitation revoked successfully.';

        this.loadTenantInvitations();

      },

      error: error => {

        this.processingInvitationId = null;

        this.onboardingError =
          error.message || 'Could not revoke the invitation.';

      }

    });
}

// ---------------------------------------------------------
// DELIVERY STATUS DISPLAY
// ---------------------------------------------------------

getInvitationDeliveryLabel(
  status: string
): string {

  const labels: Record<string, string> = {
    EMAIL_SENT: 'Email sent',
    EMAIL_FAILED: 'Email delivery failed',
    SMS_SENT: 'SMS sent',
    SMS_FAILED: 'SMS delivery failed',
    MANUAL_SHARE: 'Manual sharing'
  };

  return labels[status] || this.prettyLabel(status);
}

getInvitationStatusClass(status: string): string {

  const classes: Record<string, string> = {
    PENDING: 'status-warning',
    COMPLETED: 'status-positive',
    EXPIRED: 'status-neutral',
    REVOKED: 'status-negative'
  };

  return classes[status] || 'status-neutral';
}


getInvitationDeliveryClass(status: string): string {
  switch (status) {
    case 'EMAIL_SENT':
    case 'SMS_SENT':
      return 'delivery-success';

    case 'EMAIL_FAILED':
    case 'SMS_FAILED':
      return 'delivery-failed';

    case 'MANUAL_SHARE':
      return 'delivery-manual';

    default:
      return 'delivery-unknown';
  }
}


getOccupiedUnitCount(): number {
  return (this.units || []).filter(unit =>
    (unit.status || '').toUpperCase() === 'OCCUPIED'
  ).length;
}


// =========================================================
// INVITATION LINK VALIDITY AND EXPIRY
// =========================================================

getInvitationLinkState(
  invitation: TenantInvitationResponse
): 'COMPLETED' | 'REVOKED' | 'EXPIRED' | 'EXPIRING_SOON' | 'ACTIVE' {

  if (invitation.status === 'COMPLETED') {
    return 'COMPLETED';
  }

  if (invitation.status === 'REVOKED') {
    return 'REVOKED';
  }

  if (invitation.status === 'EXPIRED') {
    return 'EXPIRED';
  }

  const expiry = new Date(invitation.expiresAt).getTime();

  if (!Number.isFinite(expiry) || expiry <= this.invitationClock) {
    return 'EXPIRED';
  }

  const remaining = expiry - this.invitationClock;

  // Highlight links with less than 24 hours remaining.
  if (remaining <= 24 * 60 * 60 * 1000) {
    return 'EXPIRING_SOON';
  }

  return 'ACTIVE';
}

getInvitationExpiryLabel(
  invitation: TenantInvitationResponse
): string {

  const state = this.getInvitationLinkState(invitation);

  if (state === 'COMPLETED') {
    return 'Registration completed';
  }

  if (state === 'REVOKED') {
    return 'Link revoked';
  }

  if (state === 'EXPIRED') {
    return 'Link expired';
  }

  const expiry = new Date(invitation.expiresAt).getTime();
  const remaining = expiry - this.invitationClock;

  const totalMinutes = Math.floor(remaining / 60_000);

  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) {
    return `Expires in ${days}d ${hours}h`;
  }

  if (hours > 0) {
    return `Expires in ${hours}h ${minutes}m`;
  }

  return `Expires in ${minutes} minutes`;
}

getInvitationExpiryClass(
  invitation: TenantInvitationResponse
): string {

  const state = this.getInvitationLinkState(invitation);

  switch (state) {
    case 'ACTIVE':
      return 'link-active';

    case 'EXPIRING_SOON':
      return 'link-expiring';

    case 'EXPIRED':
      return 'link-expired';

    case 'COMPLETED':
      return 'link-completed';

    case 'REVOKED':
      return 'link-revoked';

    default:
      return 'link-expired';
  }
}

canResendInvitation(
  invitation: TenantInvitationResponse
): boolean {

  return invitation.status === 'PENDING' &&
    this.getInvitationLinkState(invitation) !== 'EXPIRED' &&
    this.getInvitationLinkState(invitation) !== 'REVOKED' &&
    !!invitation.invitationUrl;
}

canRegenerateInvitation(
  invitation: TenantInvitationResponse
): boolean {

  return invitation.status === 'PENDING' ||
    invitation.status === 'EXPIRED' ||
    invitation.status === 'REVOKED';
}


getInvitationDisplayStatus(
  invitation: TenantInvitationResponse
): string {

  const state = this.getInvitationLinkState(invitation);

  if (state === 'EXPIRING_SOON') return 'Expiring soon';
  if (state === 'ACTIVE') return 'Active link';
  if (state === 'EXPIRED') return 'Expired';
  if (state === 'COMPLETED') return 'Completed';
  if (state === 'REVOKED') return 'Revoked';

  return this.prettyLabel(invitation.status);
}

getInvitationDisplayStatusClass(
  invitation: TenantInvitationResponse
): string {

  const state = this.getInvitationLinkState(invitation);

  switch (state) {
    case 'ACTIVE':
    case 'COMPLETED':
      return 'status-positive';

    case 'EXPIRING_SOON':
      return 'status-warning';

    case 'EXPIRED':
      return 'status-neutral';

    case 'REVOKED':
      return 'status-negative';

    default:
      return 'status-neutral';
  }
}


resendTenantInvitation(invitation: TenantInvitationResponse): void {
  if (!invitation?.id || !this.canResendInvitation(invitation)) {
    return;
  }

  this.processingInvitationId = invitation.id;
  this.onboardingError = '';
  this.onboardingSuccess = '';

  this.onboardingService
    .resendInvitation(invitation.id)
    .pipe(takeUntil(this.destroy$))
    .subscribe({
      next: (updatedInvitation: TenantInvitationResponse) => {
        this.updateInvitationInList(updatedInvitation);

        this.selectedInvitation = updatedInvitation;
        this.invitationLinkToShare =
          updatedInvitation.invitationUrl || '';

        this.onboardingSuccess =
          `The invitation link for ${updatedInvitation.tenantName} has been resent.`;

        this.processingInvitationId = null;
      },
      error: (error: HttpErrorResponse) => {
        this.onboardingError =
          error?.error?.message ||
          error?.message ||
          'Unable to resend the invitation. Please try again.';

        this.processingInvitationId = null;
      }
    });
}


regenerateTenantInvitation(invitation: TenantInvitationResponse): void {
  if (!invitation?.id || !this.canRegenerateInvitation(invitation)) {
    return;
  }

  const confirmed = window.confirm(
    `Generate a new invitation link for ${invitation.tenantName}?\n\n` +
    'The previous link will become invalid.'
  );

  if (!confirmed) {
    return;
  }

  this.processingInvitationId = invitation.id;
  this.onboardingError = '';
  this.onboardingSuccess = '';

  this.onboardingService
    .regenerateInvitation(invitation.id)
    .pipe(takeUntil(this.destroy$))
    .subscribe({
      next: (updatedInvitation: TenantInvitationResponse) => {
        this.updateInvitationInList(updatedInvitation);

        this.selectedInvitation = updatedInvitation;
        this.invitationLinkToShare =
          updatedInvitation.invitationUrl || '';

        this.onboardingSuccess =
          `A new invitation link has been generated for ${updatedInvitation.tenantName}.`;

        this.processingInvitationId = null;
      },
      error: (error: HttpErrorResponse) => {
        this.onboardingError =
          error?.error?.message ||
          error?.message ||
          'Unable to generate a new invitation link. Please try again.';

        this.processingInvitationId = null;
      }
    });
}


/**
 * Updates an invitation without duplicating it in the history list.
 */
private updateInvitationInList(
  updatedInvitation: TenantInvitationResponse
): void {
  const index = this.tenantInvitations.findIndex(
    item => item.id === updatedInvitation.id
  );

  if (index !== -1) {
    this.tenantInvitations = this.tenantInvitations.map(item =>
      item.id === updatedInvitation.id
        ? updatedInvitation
        : item
    );
  } else {
    this.tenantInvitations = [
      updatedInvitation,
      ...this.tenantInvitations
    ];
  }
}


// =========================================================
// TENANT ACTION MENU
// =========================================================

toggleTenantMenu(tenantId: number, event?: MouseEvent): void {
  event?.stopPropagation();

  this.activeTenantMenuId =
    this.activeTenantMenuId === tenantId ? null : tenantId;
}

closeTenantMenu(): void {
  this.activeTenantMenuId = null;
}

isTenantMenuOpen(tenantId: number): boolean {
  return this.activeTenantMenuId === tenantId;
}

/**
 * Returns the tenant's current active lease assignment.
 */
getActiveTenantAssignment(
  resident: TenantResidentRecord
): TenantLeaseAssignment | null {

  return (resident.assignments ?? []).find(assignment =>
    (assignment.leaseStatus ?? '').toUpperCase() === 'ACTIVE'
  ) ?? null;
}

hasActiveTenantLease(resident: TenantResidentRecord): boolean {
  return this.getActiveTenantAssignment(resident) !== null;
}

hasTenantContactDetails(resident: TenantResidentRecord): boolean {
  return !!(resident.phoneNumber?.trim() || resident.email?.trim());
}

/**
 * Handles actions from either the tenant card or table menu.
 * Existing profile expansion remains independent.
 */
runTenantMenuAction(
  action: string,
  resident: TenantResidentRecord
): void {

  if (!resident?.id) {
    this.errorMessage = 'The selected tenant could not be identified.';
    return;
  }

  this.closeTenantMenu();

  const activeAssignment = this.getActiveTenantAssignment(resident);

  this.errorMessage = '';
  this.warningMessage = '';

  switch (action) {

    case 'view':
      this.toggleDetails(resident.id);
      break;

    case 'edit':
      this.editRecord(resident.id);
      break;

    case 'lease':
      if (!activeAssignment) {
        this.warningMessage =
          'This tenant does not currently have an active lease.';
        return;
      }

      this.router.navigate(
        ['/app/tenant/leases'],
        {
          queryParams: {
            tenantId: resident.id,
            leaseId: activeAssignment.leaseId
          }
        }
      ).catch(error => {
        console.error('Could not open tenant lease:', error);
        this.errorMessage = 'Unable to open lease management.';
      });
      break;

    case 'units':
      this.router.navigate(
        ['/app/tenant/units/directory'],
        {
          queryParams: {
            tenantId: resident.id
          }
        }
      ).catch(error => {
        console.error('Could not open unit directory:', error);
        this.errorMessage = 'Unable to open the unit directory.';
      });
      break;

    case 'payments':
      this.router.navigate(
        ['/app/tenant/rent'],
        {
          queryParams: {
            tenantId: resident.id
          }
        }
      ).catch(error => {
        console.error('Could not open rent management:', error);
        this.errorMessage = 'Unable to open rent and payments.';
      });
      break;

    case 'reminders':
      this.router.navigate(
        ['/app/tenant/reminders'],
        {
          queryParams: {
            tenantId: resident.id
          }
        }
      ).catch(error => {
        console.error('Could not open reminders:', error);
        this.errorMessage = 'Unable to open reminders.';
      });
      break;

    case 'maintenance':
      this.router.navigate(
        ['/app/tenant/maintenance'],
        {
          queryParams: {
            tenantId: resident.id
          }
        }
      ).catch(error => {
        console.error('Could not open maintenance:', error);
        this.errorMessage = 'Unable to open maintenance.';
      });
      break;

    default:
      this.warningMessage = 'This tenant action is not available.';
  }
}



/**
 * Tracks the currently open unit action menu.
 * null means all unit menus are closed.
 */
activeUnitMenuId: number | null = null;

/**
 * Opens the selected unit menu or closes it
 * when the same unit is clicked again.
 */
toggleUnitMenu(unitId: number, event?: MouseEvent): void {
  event?.stopPropagation();

  this.activeUnitMenuId =
    this.activeUnitMenuId === unitId ? null : unitId;
}

/**
 * Closes any currently open unit action menu.
 */
closeUnitMenu(): void {
  this.activeUnitMenuId = null;
}


@HostListener('document:click')
onDocumentClick(): void {
  this.closeUnitMenu();
  this.closePropertyMenu();
}


activePropertyMenuId: number | null = null;

togglePropertyMenu(propertyId: number, event?: MouseEvent): void {
  event?.stopPropagation();

  this.activePropertyMenuId =
    this.activePropertyMenuId === propertyId
      ? null
      : propertyId;
}

closePropertyMenu(): void {
  this.activePropertyMenuId = null;
}

openTenantOnboardingCentre(): void {
  this.router.navigate(['/app/tenant/onboarding-centre']);
}

// =====================================================
// OPEN TENANT EMAIL COMPOSER
// =====================================================

openTenantEmailComposer(
  resident: TenantResidentRecord,
  event?: MouseEvent
): void {

  event?.stopPropagation();

  if (!resident || !resident.id) {
    return;
  }

  if (!resident.email?.trim()) {
    alert('This tenant does not have a registered email address.');
    return;
  }

  this.selectedEmailTenant = resident;

  this.tenantEmailSubject = 'Message from CrediCore Property Management';
  this.tenantEmailMessage = '';

  this.tenantEmailError = '';
  this.tenantEmailSuccess = '';

  this.showTenantEmailComposer = true;

  this.closeTenantMenu();
}


// =====================================================
// CLOSE TENANT EMAIL COMPOSER
// =====================================================

closeTenantEmailComposer(): void {

  if (this.sendingTenantEmail) {
    return;
  }

  this.showTenantEmailComposer = false;

  this.selectedEmailTenant = null;

  this.tenantEmailSubject = '';
  this.tenantEmailMessage = '';

  this.tenantEmailError = '';
  this.tenantEmailSuccess = '';
}


// =====================================================
// SEND TENANT EMAIL
// =====================================================

sendTenantEmail(): void {

  const tenant = this.selectedEmailTenant;

  if (!tenant || !tenant.id) {
    this.tenantEmailError = 'Please select a valid tenant.';
    return;
  }

  if (!tenant.email?.trim()) {
    this.tenantEmailError = 'This tenant does not have a valid email address.';
    return;
  }

  const subject = this.tenantEmailSubject.trim();
  const message = this.tenantEmailMessage.trim();

  if (!subject) {
    this.tenantEmailError = 'Please enter an email subject.';
    return;
  }

  if (!message) {
    this.tenantEmailError = 'Please enter your message.';
    return;
  }

  if (this.sendingTenantEmail) {
    return;
  }

  const request: TenantEmailRequest = {
    subject,
    message
  };

  this.sendingTenantEmail = true;
  this.tenantEmailError = '';
  this.tenantEmailSuccess = '';

  this.communicationService
    .sendTenantEmail(tenant.id, request)
    .pipe(takeUntil(this.destroy$))
    .subscribe({

      next: (response) => {

        this.sendingTenantEmail = false;

        this.tenantEmailSuccess =
          response?.message || 'Email submitted successfully.';

        // Close composer after a short success display.
        // The user can also close it manually.
        this.tenantEmailMessage = '';

        console.log(
          'Tenant email response:',
          response
        );
      },

      error: (error: HttpErrorResponse) => {

        this.sendingTenantEmail = false;

        this.tenantEmailError =
          error?.error?.message ||
          error?.error?.error ||
          'The email could not be sent. Please try again.';

        console.error(
          'Tenant email sending failed:',
          error
        );
      }

    });
}

  // =========================================================
  // CLEANUP
  // =========================================================

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
