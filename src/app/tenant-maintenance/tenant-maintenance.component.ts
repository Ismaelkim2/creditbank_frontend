import { Component, OnInit } from '@angular/core';

import {
  TenantPropertyResponse,
  TenantPropertyService
} from '../services/tenant-property.service';

import {
  TenantUnitResponse,
  TenantUnitService
} from '../services/tenant-unit.service';

import { TenantDirectoryService } from '../services/tenant-directory.service';

/* ============================================================
   MAINTENANCE TYPES
   ============================================================ */

type MaintenanceStatus =
  | 'REPORTED'
  | 'PENDING'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'ON_HOLD'
  | 'COMPLETED'
  | 'CANCELLED';

type MaintenancePriority =
  | 'LOW'
  | 'MEDIUM'
  | 'HIGH'
  | 'EMERGENCY';

type MaintenanceCategory =
  | 'PLUMBING'
  | 'ELECTRICAL'
  | 'STRUCTURAL'
  | 'SECURITY'
  | 'CLEANING'
  | 'APPLIANCE'
  | 'HVAC'
  | 'OTHER';

interface MaintenanceRequest {
  id: number;
  reference: string;
  title: string;
  description: string;

  property: string;
  propertyId?: number | null;

  unit: string;
  unitId?: number | null;

  tenant: string;
  tenantId?: number | null;

  category: MaintenanceCategory;
  priority: MaintenancePriority;
  status: MaintenanceStatus;

  reportedDate: string;
  dueDate: string;

  assignedTo: string;

  estimatedCost: number;
  actualCost: number;

  notes: string;
}

interface PreventiveTask {
  id: number;
  title: string;
  property: string;
  unit: string;
  category: MaintenanceCategory;
  frequency: string;
  nextDue: string;
  assignedTo: string;
  status: 'SCHEDULED' | 'DUE' | 'OVERDUE';
}

/* ============================================================
   TENANT ASSIGNMENT TYPES
   ============================================================ */

interface MaintenanceTenantAssignment {
  propertyId: number;
  propertyName?: string;
  unitId: number;
  unitNumber?: string;
  leaseStatus?: string;
}

interface MaintenanceTenantOption {
  id: number;
  fullName: string;
  phoneNumber?: string;
  email?: string;
  status?: string;
  assignments?: MaintenanceTenantAssignment[];
}

/* ============================================================
   COMPONENT
   ============================================================ */

@Component({
  selector: 'app-maintenance',
  templateUrl: './tenant-maintenance.component.html',
  styleUrls: ['./tenant-maintenance.component.css']
})
export class TenantMaintenanceComponent implements OnInit {

  constructor(
    private readonly propertyService: TenantPropertyService,
    private readonly unitService: TenantUnitService,
    private readonly directoryService: TenantDirectoryService
  ) {}

  /* ============================================================
     DASHBOARD STATE
     ============================================================ */

  activeTab: 'requests' | 'preventive' = 'requests';

  searchTerm = '';

  statusFilter = 'ALL';
  priorityFilter = 'ALL';
  categoryFilter = 'ALL';

  showRequestForm = false;
  showDetails = false;
  isEditing = false;

  selectedRequest: MaintenanceRequest | null = null;

  currentYear = new Date().getFullYear();

  maintenanceRequests: MaintenanceRequest[] = [];

  preventiveTasks: PreventiveTask[] = [];

  /* ============================================================
     REQUEST FORM
     ============================================================ */

  requestForm = this.emptyForm();

  categories: MaintenanceCategory[] = [
    'PLUMBING',
    'ELECTRICAL',
    'STRUCTURAL',
    'SECURITY',
    'CLEANING',
    'APPLIANCE',
    'HVAC',
    'OTHER'
  ];

  priorities: MaintenancePriority[] = [
    'LOW',
    'MEDIUM',
    'HIGH',
    'EMERGENCY'
  ];

  statuses: MaintenanceStatus[] = [
    'REPORTED',
    'PENDING',
    'ASSIGNED',
    'IN_PROGRESS',
    'ON_HOLD',
    'COMPLETED',
    'CANCELLED'
  ];

  showMaintenanceTitleOptions = false;

maintenanceTitles = [
  // PLUMBING
  { name: 'Repair leaking bathroom pipe', category: 'Plumbing', icon: 'fas fa-faucet' },
  { name: 'Repair leaking kitchen sink', category: 'Plumbing', icon: 'fas fa-faucet' },
  { name: 'Blocked drainage system', category: 'Plumbing', icon: 'fas fa-water' },
  { name: 'Toilet repair or replacement', category: 'Plumbing', icon: 'fas fa-toilet' },
  { name: 'Water heater repair', category: 'Plumbing', icon: 'fas fa-temperature-high' },
  { name: 'Water pump repair', category: 'Plumbing', icon: 'fas fa-tint' },
  { name: 'Water supply interruption', category: 'Plumbing', icon: 'fas fa-tint-slash' },

  // ELECTRICAL
  { name: 'Electrical wiring repair', category: 'Electrical', icon: 'fas fa-bolt' },
  { name: 'Faulty socket or switch', category: 'Electrical', icon: 'fas fa-plug' },
  { name: 'Lighting installation or repair', category: 'Electrical', icon: 'fas fa-lightbulb' },
  { name: 'Circuit breaker repair', category: 'Electrical', icon: 'fas fa-charging-station' },
  { name: 'Power outage investigation', category: 'Electrical', icon: 'fas fa-power-off' },

  // STRUCTURAL
  { name: 'Roof leakage repair', category: 'Structural', icon: 'fas fa-house-damage' },
  { name: 'Wall crack repair', category: 'Structural', icon: 'fas fa-home' },
  { name: 'Ceiling repair', category: 'Structural', icon: 'fas fa-border-all' },
  { name: 'Floor or tile repair', category: 'Structural', icon: 'fas fa-th-large' },
  { name: 'Door or window repair', category: 'Structural', icon: 'fas fa-door-open' },
  { name: 'Painting and wall finishing', category: 'Structural', icon: 'fas fa-paint-roller' },

  // SECURITY
  { name: 'Gate repair', category: 'Security', icon: 'fas fa-door-closed' },
  { name: 'Lock replacement', category: 'Security', icon: 'fas fa-lock' },
  { name: 'Security lighting repair', category: 'Security', icon: 'fas fa-lightbulb' },
  { name: 'CCTV system repair', category: 'Security', icon: 'fas fa-video' },

  // GENERAL
  { name: 'Pest control treatment', category: 'General', icon: 'fas fa-bug' },
  { name: 'Water tank cleaning', category: 'General', icon: 'fas fa-water' },
  { name: 'Compound cleaning', category: 'General', icon: 'fas fa-broom' },
  { name: 'Waste disposal issue', category: 'General', icon: 'fas fa-trash' },
  { name: 'General property inspection', category: 'General', icon: 'fas fa-clipboard-check' },
  { name: 'Other maintenance issue', category: 'General', icon: 'fas fa-tools' }
];

filteredMaintenanceTitles = [...this.maintenanceTitles];

filterMaintenanceTitles(): void {
  const search = (this.requestForm.title || '').trim().toLowerCase();

  this.filteredMaintenanceTitles = this.maintenanceTitles.filter(item =>
    item.name.toLowerCase().includes(search) ||
    item.category.toLowerCase().includes(search)
  );

  this.showMaintenanceTitleOptions = true;
}

selectMaintenanceTitle(title: {
  name: string;
  category: string;
  icon: string;
}): void {
  this.requestForm.title = title.name;

  // Automatically align the maintenance category.
  const categoryMap: Record<string, MaintenanceCategory> = {
    Plumbing: 'PLUMBING',
    Electrical: 'ELECTRICAL',
    Structural: 'STRUCTURAL',
    Security: 'SECURITY',
    General: 'OTHER'
  };

  this.requestForm.category = categoryMap[title.category] || 'GENERAL';

  this.showMaintenanceTitleOptions = false;
  this.filteredMaintenanceTitles = [...this.maintenanceTitles];
}

closeMaintenanceTitleOptions(): void {
  setTimeout(() => {
    this.showMaintenanceTitleOptions = false;
  }, 150);
}

  emptyForm() {
    return {
      title: '',
      description: '',

      property: '',
      propertyId: null as number | null,

      unit: '',
      unitId: null as number | null,

      tenant: '',
      tenantId: null as number | null,

      category: 'PLUMBING' as MaintenanceCategory,
      priority: 'MEDIUM' as MaintenancePriority,
      status: 'REPORTED' as MaintenanceStatus,

      dueDate: '',
      assignedTo: '',

      estimatedCost: 0,
      actualCost: 0,

      notes: ''
    };
  }

  /* ============================================================
     LIVE PROPERTY / UNIT / TENANT DATA
     ============================================================ */

  properties: TenantPropertyResponse[] = [];
  units: TenantUnitResponse[] = [];
  tenants: MaintenanceTenantOption[] = [];

  filteredProperties: TenantPropertyResponse[] = [];
  filteredUnits: TenantUnitResponse[] = [];
  filteredTenants: MaintenanceTenantOption[] = [];

  propertySearch = '';
  unitSearch = '';
  tenantSearch = '';

  loadingProperties = false;
  loadingUnits = false;
  loadingTenants = false;

  propertyLoadError = '';
  unitLoadError = '';
  tenantLoadError = '';

  selectedPropertyId: number | null = null;
  selectedUnitId: number | null = null;
  selectedTenantId: number | null = null;

  /*
   * Prevents a slow response for a previously selected property
   * from replacing the units belonging to the currently selected one.
   */
  private unitLoadSequence = 0;

  /* ============================================================
     INITIALIZATION
     ============================================================ */

  ngOnInit(): void {
    this.loadProperties();
    this.loadTenants();
  }

  /* ============================================================
     LOAD PROPERTIES
     ============================================================ */

  loadProperties(): void {
    this.loadingProperties = true;
    this.propertyLoadError = '';

    this.propertyService.getProperties().subscribe({
      next: properties => {
        this.properties = properties || [];

        this.searchProperties();

        this.loadingProperties = false;

        /*
         * When editing a request, restore the property selection
         * after the property list has finished loading.
         */
        if (this.selectedPropertyId !== null) {
          const selectedProperty = this.properties.find(
            property => property.id === this.selectedPropertyId
          );

          if (selectedProperty) {
            this.propertySearch = selectedProperty.name;
          }
        }
      },

      error: error => {
        this.loadingProperties = false;
        this.propertyLoadError =
          error?.error?.message ||
          error?.message ||
          'Unable to load registered properties.';
      }
    });
  }

  /* ============================================================
     PROPERTY SEARCH AND SELECTION
     ============================================================ */

  searchProperties(): void {
    const term = this.propertySearch.trim().toLowerCase();

    this.filteredProperties = this.properties.filter(property => {
      return (
        !term ||
        property.name?.toLowerCase().includes(term) ||
        property.propertyCode?.toLowerCase().includes(term) ||
        property.town?.toLowerCase().includes(term) ||
        property.county?.toLowerCase().includes(term)
      );
    });
  }

  selectProperty(property: TenantPropertyResponse): void {
    this.selectedPropertyId = property.id;
    this.selectedUnitId = null;
    this.selectedTenantId = null;

    this.requestForm.property = property.name;
    this.requestForm.propertyId = property.id;

    this.requestForm.unit = '';
    this.requestForm.unitId = null;

    this.requestForm.tenant = '';
    this.requestForm.tenantId = null;

    this.propertySearch = property.name;

    this.unitSearch = '';
    this.tenantSearch = '';

    this.units = [];
    this.filteredUnits = [];

    this.unitLoadError = '';

    this.loadUnits(property.id);
    this.refreshTenantOptions();
  }

  clearPropertySelection(): void {
    this.selectedPropertyId = null;
    this.selectedUnitId = null;
    this.selectedTenantId = null;

    this.requestForm.property = '';
    this.requestForm.propertyId = null;

    this.requestForm.unit = '';
    this.requestForm.unitId = null;

    this.requestForm.tenant = '';
    this.requestForm.tenantId = null;

    this.propertySearch = '';
    this.unitSearch = '';
    this.tenantSearch = '';

    this.units = [];
    this.filteredUnits = [];

    this.unitLoadSequence++;

    this.refreshTenantOptions();
  }

  /* ============================================================
     LOAD UNITS FOR SELECTED PROPERTY
     ============================================================ */

  loadUnits(propertyId: number): void {
    const requestSequence = ++this.unitLoadSequence;

    this.loadingUnits = true;
    this.unitLoadError = '';

    this.units = [];
    this.filteredUnits = [];

    this.unitService.getUnits(propertyId).subscribe({
      next: units => {
        /*
         * Ignore an outdated response if another property
         * has been selected while this request was loading.
         */
        if (
          requestSequence !== this.unitLoadSequence ||
          this.selectedPropertyId !== propertyId
        ) {
          return;
        }

        this.units = units || [];

        this.searchUnits();

        this.loadingUnits = false;
      },

      error: error => {
        if (requestSequence !== this.unitLoadSequence) {
          return;
        }

        this.loadingUnits = false;

        this.unitLoadError =
          error?.error?.message ||
          error?.message ||
          'Unable to load units for this property.';
      }
    });
  }

  /* ============================================================
     UNIT SEARCH AND SELECTION
     ============================================================ */

  searchUnits(): void {
    const term = this.unitSearch.trim().toLowerCase();

    this.filteredUnits = this.units.filter(unit => {
      return (
        !term ||
        unit.unitNumber?.toLowerCase().includes(term) ||
        unit.unitType?.toLowerCase().includes(term) ||
        unit.floor?.toLowerCase().includes(term) ||
        unit.status?.toLowerCase().includes(term)
      );
    });
  }

  selectUnit(unit: TenantUnitResponse): void {
    this.selectedUnitId = unit.id;
    this.selectedTenantId = null;

    this.requestForm.unit = unit.unitNumber;
    this.requestForm.unitId = unit.id;

    this.requestForm.tenant = '';
    this.requestForm.tenantId = null;

    this.unitSearch = unit.unitNumber;
    this.tenantSearch = '';

    this.refreshTenantOptions();
  }

  clearUnitSelection(): void {
    this.selectedUnitId = null;
    this.selectedTenantId = null;

    this.requestForm.unit = '';
    this.requestForm.unitId = null;

    this.requestForm.tenant = '';
    this.requestForm.tenantId = null;

    this.unitSearch = '';
    this.tenantSearch = '';

    this.refreshTenantOptions();
  }

  /* ============================================================
     LOAD TENANTS
     ============================================================ */

  loadTenants(): void {
    this.loadingTenants = true;
    this.tenantLoadError = '';

    this.directoryService.getResidents().subscribe({
      next: residents => {
        this.tenants = (residents || []) as MaintenanceTenantOption[];

        this.refreshTenantOptions();

        this.loadingTenants = false;
      },

      error: error => {
        this.loadingTenants = false;

        this.tenantLoadError =
          error?.error?.message ||
          error?.message ||
          'Unable to load registered tenants.';
      }
    });
  }

  /* ============================================================
     FILTER TENANTS BY PROPERTY / UNIT / SEARCH
     ============================================================ */

  refreshTenantOptions(): void {
    let matchingTenants = [...this.tenants];

    /*
     * When a property is selected, only show tenants whose
     * assignments belong to that property.
     */
    if (this.selectedPropertyId !== null) {
      matchingTenants = matchingTenants.filter(tenant => {
        return (tenant.assignments || []).some(assignment => {
          const matchesProperty =
            Number(assignment.propertyId) === this.selectedPropertyId;

          const matchesUnit =
            this.selectedUnitId === null ||
            Number(assignment.unitId) === this.selectedUnitId;

          return matchesProperty && matchesUnit;
        });
      });
    }

    const term = this.tenantSearch.trim().toLowerCase();

    if (term) {
      matchingTenants = matchingTenants.filter(tenant => {
        return (
          tenant.fullName?.toLowerCase().includes(term) ||
          tenant.phoneNumber?.toLowerCase().includes(term) ||
          tenant.email?.toLowerCase().includes(term)
        );
      });
    }

    this.filteredTenants = matchingTenants;
  }

  searchTenants(): void {
    this.refreshTenantOptions();
  }

  selectTenant(tenant: MaintenanceTenantOption): void {
    this.selectedTenantId = tenant.id;

    this.requestForm.tenant = tenant.fullName;
    this.requestForm.tenantId = tenant.id;

    this.tenantSearch = tenant.fullName;
  }

  clearTenantSelection(): void {
    this.selectedTenantId = null;

    this.requestForm.tenant = '';
    this.requestForm.tenantId = null;

    this.tenantSearch = '';

    this.refreshTenantOptions();
  }

  /* ============================================================
     FILTERED MAINTENANCE REQUESTS
     ============================================================ */

  get filteredRequests(): MaintenanceRequest[] {
    const term = this.searchTerm.trim().toLowerCase();

    return this.maintenanceRequests
      .filter(request => {
        const matchesSearch =
          !term ||
          request.reference?.toLowerCase().includes(term) ||
          request.title?.toLowerCase().includes(term) ||
          request.property?.toLowerCase().includes(term) ||
          request.unit?.toLowerCase().includes(term) ||
          request.tenant?.toLowerCase().includes(term) ||
          request.assignedTo?.toLowerCase().includes(term);

        const matchesStatus =
          this.statusFilter === 'ALL' ||
          request.status === this.statusFilter;

        const matchesPriority =
          this.priorityFilter === 'ALL' ||
          request.priority === this.priorityFilter;

        const matchesCategory =
          this.categoryFilter === 'ALL' ||
          request.category === this.categoryFilter;

        return (
          matchesSearch &&
          matchesStatus &&
          matchesPriority &&
          matchesCategory
        );
      })
      .sort((a, b) =>
        (b.reportedDate || '').localeCompare(a.reportedDate || '')
      );
  }

  /* ============================================================
     DASHBOARD SUMMARY
     ============================================================ */

  get totalRequests(): number {
    return this.maintenanceRequests.length;
  }

  get openRequests(): number {
    return this.maintenanceRequests.filter(request =>
      !['COMPLETED', 'CANCELLED'].includes(request.status)
    ).length;
  }

  get inProgressRequests(): number {
    return this.maintenanceRequests.filter(
      request => request.status === 'IN_PROGRESS'
    ).length;
  }

  get completedRequests(): number {
    return this.maintenanceRequests.filter(
      request => request.status === 'COMPLETED'
    ).length;
  }

  get overdueRequests(): number {
    const today = this.today();

    return this.maintenanceRequests.filter(request =>
      !!request.dueDate &&
      request.dueDate < today &&
      !['COMPLETED', 'CANCELLED'].includes(request.status)
    ).length;
  }

  get totalMaintenanceCost(): number {
    return this.maintenanceRequests.reduce(
      (sum, request) => sum + Number(request.actualCost || 0),
      0
    );
  }

  get estimatedMaintenanceCost(): number {
    return this.maintenanceRequests.reduce(
      (sum, request) => sum + Number(request.estimatedCost || 0),
      0
    );
  }

  /* ============================================================
     PREVENTIVE MAINTENANCE SUMMARY
     ============================================================ */

  get upcomingPreventiveTasks(): PreventiveTask[] {
    return this.preventiveTasks.filter(
      task => task.status !== 'OVERDUE'
    );
  }

  get overduePreventiveTasks(): number {
    return this.preventiveTasks.filter(
      task => task.status === 'OVERDUE'
    ).length;
  }

  /* ============================================================
     DATE UTILITIES
     ============================================================ */

  today(): string {
    const date = new Date();

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  /* ============================================================
     CREATE NEW MAINTENANCE REQUEST
     ============================================================ */

  openNewRequest(): void {
    this.isEditing = false;
    this.selectedRequest = null;

    this.requestForm = this.emptyForm();

    this.selectedPropertyId = null;
    this.selectedUnitId = null;
    this.selectedTenantId = null;

    this.propertySearch = '';
    this.unitSearch = '';
    this.tenantSearch = '';

    this.units = [];
    this.filteredUnits = [];

    this.unitLoadError = '';
    this.unitLoadSequence++;

    this.refreshTenantOptions();

    this.showDetails = false;
    this.showRequestForm = true;
  }

  /* ============================================================
     EDIT MAINTENANCE REQUEST
     ============================================================ */

  editRequest(request: MaintenanceRequest): void {
    this.isEditing = true;
    this.selectedRequest = request;

    this.requestForm = {
      title: request.title || '',
      description: request.description || '',

      property: request.property || '',
      propertyId: request.propertyId ?? null,

      unit: request.unit || '',
      unitId: request.unitId ?? null,

      tenant: request.tenant || '',
      tenantId: request.tenantId ?? null,

      category: request.category,
      priority: request.priority,
      status: request.status,

      dueDate: request.dueDate || '',
      assignedTo: request.assignedTo || '',

      estimatedCost: Number(request.estimatedCost || 0),
      actualCost: Number(request.actualCost || 0),

      notes: request.notes || ''
    };

    this.selectedPropertyId = request.propertyId ?? null;
    this.selectedUnitId = request.unitId ?? null;
    this.selectedTenantId = request.tenantId ?? null;

    this.propertySearch = request.property || '';
    this.unitSearch = request.unit || '';
    this.tenantSearch = request.tenant || '';

    this.units = [];
    this.filteredUnits = [];

    this.showDetails = false;
    this.showRequestForm = true;

    if (this.selectedPropertyId !== null) {
      this.loadUnits(this.selectedPropertyId);
    }

    this.refreshTenantOptions();
  }

  /* ============================================================
     SAVE MAINTENANCE REQUEST
     ============================================================ */

  saveRequest(): void {
    const title = this.requestForm.title.trim();
    const description = this.requestForm.description.trim();

    if (
      !title ||
      !description ||
      !this.requestForm.property.trim() ||
      this.selectedPropertyId === null
    ) {
      return;
    }

    /*
     * Keep the selected IDs and display labels together.
     * This prevents a request from storing a label without
     * its corresponding property/unit/tenant identifier.
     */
    this.requestForm.title = title;
    this.requestForm.description = description;

    this.requestForm.propertyId = this.selectedPropertyId;
    this.requestForm.unitId = this.selectedUnitId;
    this.requestForm.tenantId = this.selectedTenantId;

    this.requestForm.estimatedCost = Number(
      this.requestForm.estimatedCost || 0
    );

    this.requestForm.actualCost = Number(
      this.requestForm.actualCost || 0
    );

    if (this.isEditing && this.selectedRequest) {
      Object.assign(this.selectedRequest, {
        ...this.requestForm
      });

    } else {
      const id = Date.now();

      const request: MaintenanceRequest = {
        id,
        reference: `MNT-${id.toString().slice(-6)}`,

        ...this.requestForm,

        reportedDate: this.today()
      };

      this.maintenanceRequests.unshift(request);
    }

    this.closeRequestForm();
  }

  /* ============================================================
     CLOSE REQUEST FORM
     ============================================================ */

  closeRequestForm(): void {
    this.showRequestForm = false;

    this.requestForm = this.emptyForm();

    this.selectedRequest = null;
    this.isEditing = false;

    this.selectedPropertyId = null;
    this.selectedUnitId = null;
    this.selectedTenantId = null;

    this.propertySearch = '';
    this.unitSearch = '';
    this.tenantSearch = '';

    this.units = [];
    this.filteredUnits = [];

    this.unitLoadError = '';
    this.unitLoadSequence++;

    this.refreshTenantOptions();
  }

  /* ============================================================
     VIEW REQUEST DETAILS
     ============================================================ */

  viewDetails(request: MaintenanceRequest): void {
    this.selectedRequest = request;
    this.showDetails = true;
  }

  closeDetails(): void {
    this.showDetails = false;
    this.selectedRequest = null;
  }

  /* ============================================================
     UPDATE REQUEST STATUS
     ============================================================ */

  updateStatus(
    request: MaintenanceRequest,
    status: MaintenanceStatus
  ): void {
    request.status = status;
  }

  /* ============================================================
     TAB MANAGEMENT
     ============================================================ */

  setTab(tab: 'requests' | 'preventive'): void {
    this.activeTab = tab;
  }

  /* ============================================================
     FILTER MANAGEMENT
     ============================================================ */

  clearFilters(): void {
    this.searchTerm = '';

    this.statusFilter = 'ALL';
    this.priorityFilter = 'ALL';
    this.categoryFilter = 'ALL';
  }

  /* ============================================================
     OVERDUE STATUS
     ============================================================ */

  isOverdue(request: MaintenanceRequest): boolean {
    return (
      !!request.dueDate &&
      request.dueDate < this.today() &&
      !['COMPLETED', 'CANCELLED'].includes(request.status)
    );
  }

  /* ============================================================
     DISPLAY LABELS
     ============================================================ */

  getStatusLabel(status: string): string {
    return status.replace(/_/g, ' ');
  }

  getPriorityLabel(priority: string): string {
    return (
      priority.charAt(0) +
      priority.slice(1).toLowerCase()
    );
  }

  /* ============================================================
     TRACKING FUNCTIONS
     ============================================================ */

  trackByRequest(
    index: number,
    request: MaintenanceRequest
  ): number {
    return request.id;
  }

  trackByTask(
    index: number,
    task: PreventiveTask
  ): number {
    return task.id;
  }

  trackByProperty(
    index: number,
    property: TenantPropertyResponse
  ): number {
    return property.id;
  }

  trackByUnit(
    index: number,
    unit: TenantUnitResponse
  ): number {
    return unit.id;
  }

  trackByTenant(
    index: number,
    tenant: MaintenanceTenantOption
  ): number {
    return tenant.id;
  }
}