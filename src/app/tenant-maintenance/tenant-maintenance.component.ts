
import { Component, OnInit } from '@angular/core';

import {
  TenantPropertyResponse,
  TenantPropertyService
} from '../services/tenant-property.service';

import {
  TenantUnitResponse,
  TenantUnitService
} from '../services/tenant-unit.service';

import {
  TenantDirectoryService
} from '../services/tenant-directory.service';

import {
  TenantMaintenanceService,
  TenantMaintenanceRequest as ApiMaintenanceRequest,
  TenantMaintenanceRequestPayload,
  TenantMaintenanceStatistics,
  TenantPreventiveMaintenanceTask as ApiPreventiveTask,
  TenantPreventiveMaintenancePayload,
  MaintenanceStatus,
  MaintenancePriority,
  MaintenanceCategory,
  PreventiveMaintenanceStatus
} from '../services/tenant-maintenance.service';
import { CreateMaintenanceReminderPayload, ReminderChannel, TenantRemindersService } from '../services/tenant-reminders.service';

/* ============================================================
   UI MODELS
   ============================================================ */

interface MaintenanceRequest {
  id: number;
  reference: string;
  title: string;
  description: string;

  property: string;
  propertyId: number | null;

  unit: string;
  unitId: number | null;

  tenant: string;
  tenantId: number | null;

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
  description: string;

  property: string;
  propertyId: number | null;

  unit: string;
  unitId: number | null;

  category: MaintenanceCategory;
  frequency: string;

  nextDue: string;
  lastCompleted: string;

  assignedTo: string;
  status: PreventiveMaintenanceStatus;

  notes: string;
}

/* ============================================================
   TENANT ASSIGNMENT MODELS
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
    private readonly directoryService: TenantDirectoryService,
    private readonly maintenanceService: TenantMaintenanceService,
    private readonly remindersService: TenantRemindersService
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
  selectedPreventiveTask: PreventiveTask | null = null;

  currentYear = new Date().getFullYear();

  maintenanceRequests: MaintenanceRequest[] = [];
  preventiveTasks: PreventiveTask[] = [];


  /* ============================================================
   PREVENTIVE MAINTENANCE REMINDER INTEGRATION
   ============================================================ */

showPreventiveReminderForm = false;
savingPreventiveReminder = false;

preventiveReminderError = '';
preventiveReminderSuccess = '';

reminderTask: PreventiveTask | null = null;

preventiveReminderForm = {
  title: '',
  message: '',
  dueDate: '',
  scheduledAt: '',
  channel: 'IN_APP' as ReminderChannel
};

  /* ============================================================
     LOADING AND ERROR STATES
     ============================================================ */

  loadingRequests = false;
  loadingStatistics = false;
  loadingPreventiveTasks = false;

  savingRequest = false;
  updatingStatus = false;
  deletingRequest = false;

  savingPreventiveTask = false;
  deletingPreventiveTask = false;

  requestLoadError = '';
  statisticsLoadError = '';
  preventiveLoadError = '';

  requestSaveError = '';
  requestSaveSuccess = '';

  preventiveSaveError = '';
  preventiveSaveSuccess = '';

  statusUpdateError = '';

  private statisticsLoaded = false;
  private requestLoadSequence = 0;
  private preventiveLoadSequence = 0;

  /* ============================================================
     BACKEND STATISTICS
     ============================================================ */

  statistics: TenantMaintenanceStatistics = {
    totalRequests: 0,
    pendingRequests: 0,
    assignedRequests: 0,
    inProgressRequests: 0,
    overdueRequests: 0,
    completedRequests: 0,
    cancelledRequests: 0,
    estimatedCost: 0,
    actualCost: 0
  };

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

  /* ============================================================
     MAINTENANCE TITLE SUGGESTIONS
     ============================================================ */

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

    const categoryMap: Record<string, MaintenanceCategory> = {
    Plumbing: 'PLUMBING',
  Electrical: 'ELECTRICAL',
  Structural: 'STRUCTURAL',
  Security: 'SECURITY',
  General: 'OTHER'
    };

    this.requestForm.category = categoryMap[title.category] || 'OTHER';

    this.showMaintenanceTitleOptions = false;
    this.filteredMaintenanceTitles = [...this.maintenanceTitles];
  }

  closeMaintenanceTitleOptions(): void {
    this.showMaintenanceTitleOptions = false;
  }

  /* ============================================================
     EMPTY REQUEST FORM
     ============================================================ */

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

  private unitLoadSequence = 0;

  /* ============================================================
     INITIALIZATION
     ============================================================ */

  ngOnInit(): void {
    this.loadInitialData();
  }

  loadInitialData(): void {
    this.loadProperties();
    this.loadTenants();
    this.loadRequests();
    this.loadStatistics();
    this.loadPreventiveTasks();
  }

  refreshDashboard(): void {
    this.loadRequests();
    this.loadStatistics();
    this.loadPreventiveTasks();
  }

  /* ============================================================
     LOAD MAINTENANCE REQUESTS
     ============================================================ */

  loadRequests(): void {
    const sequence = ++this.requestLoadSequence;

    this.loadingRequests = true;
    this.requestLoadError = '';

    this.maintenanceService.getRequests().subscribe({
      next: requests => {
        if (sequence !== this.requestLoadSequence) {
          return;
        }

        this.maintenanceRequests = (requests || []).map(
          request => this.mapRequest(request)
        );

        this.loadingRequests = false;
      },
      error: error => {
        if (sequence !== this.requestLoadSequence) {
          return;
        }

        this.loadingRequests = false;

        this.requestLoadError = this.getErrorMessage(
          error,
          'Unable to load maintenance requests.'
        );
      }
    });
  }

  private mapRequest(
    request: ApiMaintenanceRequest
  ): MaintenanceRequest {
    return {
      id: request.id,
      reference: request.reference || '',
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

      reportedDate: request.reportedDate || '',
      dueDate: request.dueDate || '',

      assignedTo: request.assignedTo || '',

      estimatedCost: Number(request.estimatedCost || 0),
      actualCost: Number(request.actualCost || 0),

      notes: request.notes || ''
    };
  }

  /* ============================================================
     LOAD REQUEST DETAILS
     ============================================================ */

  viewDetails(request: MaintenanceRequest): void {
    this.selectedRequest = request;
    this.showDetails = true;
    this.statusUpdateError = '';

    this.maintenanceService.getRequest(request.id).subscribe({
      next: response => {
        if (this.selectedRequest?.id !== request.id) {
          return;
        }

        const latestRequest = this.mapRequest(response);

        this.selectedRequest = latestRequest;

        this.maintenanceRequests = this.maintenanceRequests.map(item =>
          item.id === latestRequest.id ? latestRequest : item
        );
      },
      error: error => {
        this.statusUpdateError = this.getErrorMessage(
          error,
          'Unable to retrieve the latest request details.'
        );
      }
    });
  }

  closeDetails(): void {
    this.showDetails = false;
    this.selectedRequest = null;
    this.statusUpdateError = '';
  }

  /* ============================================================
     LOAD BACKEND STATISTICS
     ============================================================ */

  loadStatistics(): void {
    this.loadingStatistics = true;
    this.statisticsLoadError = '';

    this.maintenanceService.getStatistics().subscribe({
      next: statistics => {
        this.statistics = {
          totalRequests: Number(statistics.totalRequests || 0),
          pendingRequests: Number(statistics.pendingRequests || 0),
          assignedRequests: Number(statistics.assignedRequests || 0),
          inProgressRequests: Number(statistics.inProgressRequests || 0),
          overdueRequests: Number(statistics.overdueRequests || 0),
          completedRequests: Number(statistics.completedRequests || 0),
          cancelledRequests: Number(statistics.cancelledRequests || 0),
          estimatedCost: Number(statistics.estimatedCost || 0),
          actualCost: Number(statistics.actualCost || 0)
        };

        this.statisticsLoaded = true;
        this.loadingStatistics = false;
      },
      error: error => {
        this.loadingStatistics = false;

        this.statisticsLoadError = this.getErrorMessage(
          error,
          'Unable to load maintenance statistics.'
        );
      }
    });
  }

  /* ============================================================
     LOAD PREVENTIVE MAINTENANCE TASKS
     ============================================================ */

  loadPreventiveTasks(): void {
    const sequence = ++this.preventiveLoadSequence;

    this.loadingPreventiveTasks = true;
    this.preventiveLoadError = '';

    this.maintenanceService.getPreventiveTasks().subscribe({
      next: tasks => {
        if (sequence !== this.preventiveLoadSequence) {
          return;
        }

        this.preventiveTasks = (tasks || []).map(
          task => this.mapPreventiveTask(task)
        );

        this.loadingPreventiveTasks = false;
      },
      error: error => {
        if (sequence !== this.preventiveLoadSequence) {
          return;
        }

        this.loadingPreventiveTasks = false;

        this.preventiveLoadError = this.getErrorMessage(
          error,
          'Unable to load preventive maintenance tasks.'
        );
      }
    });
  }

  private mapPreventiveTask(
    task: ApiPreventiveTask
  ): PreventiveTask {
    return {
      id: task.id,
      title: task.title || '',
      description: task.description || '',

      property: task.property || '',
      propertyId: task.propertyId ?? null,

      unit: task.unit || '',
      unitId: task.unitId ?? null,

      category: task.category,
      frequency: task.frequency || '',

      nextDue: task.nextDue || '',
      lastCompleted: task.lastCompleted || '',

      assignedTo: task.assignedTo || '',
      status: task.status,

      notes: task.notes || ''
    };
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

        this.propertyLoadError = this.getErrorMessage(
          error,
          'Unable to load registered properties.'
        );
      }
    });
  }

  /* ============================================================
     PROPERTY SEARCH AND SELECTION
     ============================================================ */

  searchProperties(): void {
    const term = this.propertySearch.trim().toLowerCase();

    this.filteredProperties = this.properties.filter(property =>
      !term ||
      property.name?.toLowerCase().includes(term) ||
      property.propertyCode?.toLowerCase().includes(term) ||
      property.town?.toLowerCase().includes(term) ||
      property.county?.toLowerCase().includes(term)
    );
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
    this.loadingUnits = false;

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
        if (
          requestSequence !== this.unitLoadSequence ||
          this.selectedPropertyId !== propertyId
        ) {
          return;
        }

        this.units = units || [];
        this.searchUnits();

        this.loadingUnits = false;

        if (this.selectedUnitId !== null) {
          const selectedUnit = this.units.find(
            unit => unit.id === this.selectedUnitId
          );

          if (selectedUnit) {
            this.unitSearch = selectedUnit.unitNumber;
          } else {
            this.selectedUnitId = null;
            this.requestForm.unitId = null;
            this.requestForm.unit = '';
            this.unitSearch = '';
          }
        }
      },
      error: error => {
        if (requestSequence !== this.unitLoadSequence) {
          return;
        }

        this.loadingUnits = false;

        this.unitLoadError = this.getErrorMessage(
          error,
          'Unable to load units for this property.'
        );
      }
    });
  }

  /* ============================================================
     UNIT SEARCH AND SELECTION
     ============================================================ */

  searchUnits(): void {
    const term = this.unitSearch.trim().toLowerCase();

    this.filteredUnits = this.units.filter(unit =>
      !term ||
      unit.unitNumber?.toLowerCase().includes(term) ||
      String(unit.unitType || '').toLowerCase().includes(term) ||
      String(unit.floor || '').toLowerCase().includes(term) ||
      String(unit.status || '').toLowerCase().includes(term)
    );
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

        this.tenantLoadError = this.getErrorMessage(
          error,
          'Unable to load registered tenants.'
        );
      }
    });
  }

  /* ============================================================
     FILTER TENANTS BY PROPERTY / UNIT / SEARCH
     ============================================================ */

  refreshTenantOptions(): void {
    let matchingTenants = [...this.tenants];

    if (this.selectedPropertyId !== null) {
      matchingTenants = matchingTenants.filter(tenant =>
        (tenant.assignments || []).some(assignment => {
          const matchesProperty =
            Number(assignment.propertyId) === this.selectedPropertyId;

          const matchesUnit =
            this.selectedUnitId === null ||
            Number(assignment.unitId) === this.selectedUnitId;

          const leaseStatus =
            (assignment.leaseStatus || '').toUpperCase();

          const matchesLease =
            !leaseStatus ||
            ['ACTIVE', 'APPROVED'].includes(leaseStatus);

          return matchesProperty && matchesUnit && matchesLease;
        })
      );
    }

    const term = this.tenantSearch.trim().toLowerCase();

    if (term) {
      matchingTenants = matchingTenants.filter(tenant =>
        tenant.fullName?.toLowerCase().includes(term) ||
        tenant.phoneNumber?.toLowerCase().includes(term) ||
        tenant.email?.toLowerCase().includes(term)
      );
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
    return this.statisticsLoaded
      ? this.statistics.totalRequests
      : this.maintenanceRequests.length;
  }

  get openRequests(): number {
    return this.maintenanceRequests.filter(request =>
      !['COMPLETED', 'CANCELLED'].includes(request.status)
    ).length;
  }

  get inProgressRequests(): number {
    return this.statistics.inProgressRequests;
  }

  get completedRequests(): number {
    return this.statistics.completedRequests;
  }

  get overdueRequests(): number {
    return this.statistics.overdueRequests;
  }

  get totalMaintenanceCost(): number {
    return Number(this.statistics.actualCost || 0);
  }

  get estimatedMaintenanceCost(): number {
    return Number(this.statistics.estimatedCost || 0);
  }

  /* ============================================================
     PREVENTIVE MAINTENANCE SUMMARY
     ============================================================ */

  get upcomingPreventiveTasks(): PreventiveTask[] {
    return this.preventiveTasks
      .filter(task =>
        task.status === 'SCHEDULED' ||
        task.status === 'DUE'
      )
      .sort((a, b) =>
        (a.nextDue || '').localeCompare(b.nextDue || '')
      );
  }

  get overduePreventiveTasks(): number {
    return this.preventiveTasks.filter(task =>
      task.status === 'OVERDUE' ||
      this.isPreventiveOverdue(task)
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
    this.loadingUnits = false;

    this.requestSaveError = '';
    this.requestSaveSuccess = '';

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
      propertyId: request.propertyId,

      unit: request.unit || '',
      unitId: request.unitId,

      tenant: request.tenant || '',
      tenantId: request.tenantId,

      category: request.category,
      priority: request.priority,
      status: request.status,

      dueDate: request.dueDate || '',
      assignedTo: request.assignedTo || '',

      estimatedCost: Number(request.estimatedCost || 0),
      actualCost: Number(request.actualCost || 0),

      notes: request.notes || ''
    };

    this.selectedPropertyId = request.propertyId;
    this.selectedUnitId = request.unitId;
    this.selectedTenantId = request.tenantId;

    this.propertySearch = request.property || '';
    this.unitSearch = request.unit || '';
    this.tenantSearch = request.tenant || '';

    this.units = [];
    this.filteredUnits = [];

    this.requestSaveError = '';
    this.requestSaveSuccess = '';

    this.showDetails = false;
    this.showRequestForm = true;

    if (this.selectedPropertyId !== null) {
      this.loadUnits(this.selectedPropertyId);
    }

    this.refreshTenantOptions();
  }

  /* ============================================================
     BUILD BACKEND REQUEST PAYLOAD
     ============================================================ */

  private buildRequestPayload(): TenantMaintenanceRequestPayload {
    return {
      title: this.requestForm.title.trim(),
      description: this.requestForm.description.trim(),

      propertyId: this.selectedPropertyId!,

      unitId: this.selectedUnitId,
      tenantId: this.selectedTenantId,

      category: this.requestForm.category,
      priority: this.requestForm.priority,
      status: this.requestForm.status,

      reportedDate:
        this.isEditing && this.selectedRequest?.reportedDate
          ? this.selectedRequest.reportedDate
          : this.today(),

      dueDate: this.requestForm.dueDate || null,

      assignedTo:
        this.requestForm.assignedTo.trim() || null,

      estimatedCost: Number(this.requestForm.estimatedCost || 0),
      actualCost: Number(this.requestForm.actualCost || 0),

      notes: this.requestForm.notes.trim()
    };
  }

  /* ============================================================
     VALIDATE REQUEST FORM
     ============================================================ */

  private validateRequestForm(): boolean {
    if (!this.requestForm.title.trim()) {
      this.requestSaveError = 'Please enter a maintenance title.';
      return false;
    }

    if (!this.requestForm.description.trim()) {
      this.requestSaveError = 'Please provide a maintenance description.';
      return false;
    }

    if (this.selectedPropertyId === null) {
      this.requestSaveError = 'Please select a property.';
      return false;
    }

    if (this.loadingUnits) {
      this.requestSaveError =
        'Please wait for the selected property units to load.';
      return false;
    }

    if (
      this.selectedUnitId !== null &&
      !this.units.some(unit => unit.id === this.selectedUnitId)
    ) {
      this.requestSaveError = 'Please select a valid unit.';
      return false;
    }

    if (
      this.selectedTenantId !== null &&
      !this.tenants.some(tenant => tenant.id === this.selectedTenantId)
    ) {
      this.requestSaveError = 'Please select a valid tenant.';
      return false;
    }

    const estimated = Number(this.requestForm.estimatedCost || 0);
    const actual = Number(this.requestForm.actualCost || 0);

    if (!Number.isFinite(estimated) || estimated < 0) {
      this.requestSaveError =
        'Estimated cost must be a valid non-negative amount.';
      return false;
    }

    if (!Number.isFinite(actual) || actual < 0) {
      this.requestSaveError =
        'Actual cost must be a valid non-negative amount.';
      return false;
    }

    if (
      this.requestForm.dueDate &&
      this.requestForm.dueDate < this.today() &&
      this.requestForm.dueDate !== this.selectedRequest?.dueDate
    ) {
      this.requestSaveError =
        'The due date cannot be earlier than today.';
      return false;
    }

    return true;
  }

  /* ============================================================
     SAVE MAINTENANCE REQUEST
     ============================================================ */

  saveRequest(): void {
    if (this.savingRequest) {
      return;
    }

    this.requestSaveError = '';
    this.requestSaveSuccess = '';

    if (!this.validateRequestForm()) {
      return;
    }

    const payload = this.buildRequestPayload();

    this.savingRequest = true;

    const operation = this.isEditing && this.selectedRequest
      ? this.maintenanceService.updateRequest(
          this.selectedRequest.id,
          payload
        )
      : this.maintenanceService.createRequest(payload);

    operation.subscribe({
      next: response => {
        const savedRequest = this.mapRequest(response);

        if (this.isEditing) {
          this.maintenanceRequests = this.maintenanceRequests.map(request =>
            request.id === savedRequest.id ? savedRequest : request
          );
        } else {
          this.maintenanceRequests = [
            savedRequest,
            ...this.maintenanceRequests
          ];
        }

        this.savingRequest = false;

        this.closeRequestForm();

        this.loadStatistics();
        this.loadRequests();
      },
      error: error => {
        this.savingRequest = false;

        this.requestSaveError = this.getErrorMessage(
          error,
          'Unable to save the maintenance request.'
        );
      }
    });
  }

  /* ============================================================
     CLOSE REQUEST FORM
     ============================================================ */

  closeRequestForm(): void {
    if (this.savingRequest) {
      return;
    }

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
    this.loadingUnits = false;

    this.showMaintenanceTitleOptions = false;

    this.requestSaveError = '';
    this.requestSaveSuccess = '';

    this.refreshTenantOptions();
  }

  /* ============================================================
     UPDATE REQUEST STATUS THROUGH BACKEND
     ============================================================ */

  updateStatus(
    request: MaintenanceRequest,
    status: MaintenanceStatus
  ): void {
    if (
      this.updatingStatus ||
      request.status === status
    ) {
      return;
    }

    this.statusUpdateError = '';
    this.updatingStatus = true;

    this.maintenanceService.updateRequestStatus(
      request.id,
      status
    ).subscribe({
      next: response => {
        const updatedRequest = this.mapRequest(response);

        this.maintenanceRequests = this.maintenanceRequests.map(item =>
          item.id === updatedRequest.id ? updatedRequest : item
        );

        if (this.selectedRequest?.id === updatedRequest.id) {
          this.selectedRequest = updatedRequest;
        }

        this.updatingStatus = false;

        this.loadStatistics();
        this.loadRequests();
      },
      error: error => {
        this.updatingStatus = false;

        this.statusUpdateError = this.getErrorMessage(
          error,
          'Unable to update maintenance status.'
        );
      }
    });
  }

  /* ============================================================
     DELETE MAINTENANCE REQUEST
     ============================================================ */

  deleteRequest(request: MaintenanceRequest): void {
    if (this.deletingRequest) {
      return;
    }

    this.deletingRequest = true;
    this.requestLoadError = '';

    this.maintenanceService.deleteRequest(request.id).subscribe({
      next: () => {
        this.maintenanceRequests = this.maintenanceRequests.filter(
          item => item.id !== request.id
        );

        if (this.selectedRequest?.id === request.id) {
          this.closeDetails();
        }

        this.deletingRequest = false;

        this.loadStatistics();
        this.loadRequests();
      },
      error: error => {
        this.deletingRequest = false;

        this.requestLoadError = this.getErrorMessage(
          error,
          'Unable to delete this maintenance request.'
        );
      }
    });
  }

  /* ============================================================
     PREVENTIVE TASK SAVE
     ============================================================ */

  savePreventiveTask(
    payload: TenantPreventiveMaintenancePayload,
    taskId?: number
  ): void {
    if (this.savingPreventiveTask) {
      return;
    }

    this.preventiveSaveError = '';
    this.preventiveSaveSuccess = '';

    if (
      !payload.title?.trim() ||
      !payload.propertyId ||
      !payload.category ||
      !payload.frequency?.trim() ||
      !payload.nextDue
    ) {
      this.preventiveSaveError =
        'Please complete the title, property, category, frequency and due date.';
      return;
    }

    if (
      payload.unitId !== null &&
      payload.unitId !== undefined &&
      payload.unitId <= 0
    ) {
      this.preventiveSaveError = 'Please select a valid unit.';
      return;
    }

    if (
      payload.nextDue < this.today() &&
      payload.status !== 'OVERDUE'
    ) {
      this.preventiveSaveError =
        'The next due date cannot be in the past.';
      return;
    }

    this.savingPreventiveTask = true;

    const operation = taskId
      ? this.maintenanceService.updatePreventiveTask(taskId, payload)
      : this.maintenanceService.createPreventiveTask(payload);

    operation.subscribe({
      next: response => {
        const savedTask = this.mapPreventiveTask(response);

        if (taskId) {
          this.preventiveTasks = this.preventiveTasks.map(task =>
            task.id === savedTask.id ? savedTask : task
          );
        } else {
          this.preventiveTasks = [
            savedTask,
            ...this.preventiveTasks
          ];
        }

        this.savingPreventiveTask = false;

        this.preventiveSaveSuccess =
          'Preventive maintenance task saved successfully.';

        this.loadPreventiveTasks();
      },
      error: error => {
        this.savingPreventiveTask = false;

        this.preventiveSaveError = this.getErrorMessage(
          error,
          'Unable to save preventive maintenance task.'
        );
      }
    });
  }

  /* ============================================================
     DELETE PREVENTIVE TASK
     ============================================================ */

  deletePreventiveTask(task: PreventiveTask): void {
    if (this.deletingPreventiveTask) {
      return;
    }

    this.deletingPreventiveTask = true;
    this.preventiveLoadError = '';

    this.maintenanceService.deletePreventiveTask(task.id).subscribe({
      next: () => {
        this.preventiveTasks = this.preventiveTasks.filter(
          item => item.id !== task.id
        );

        this.deletingPreventiveTask = false;

        this.preventiveSaveSuccess =
          'Preventive maintenance task deleted successfully.';

        this.loadPreventiveTasks();
      },
      error: error => {
        this.deletingPreventiveTask = false;

        this.preventiveLoadError = this.getErrorMessage(
          error,
          'Unable to delete preventive maintenance task.'
        );
      }
    });
  }

  /* ============================================================
     PREVENTIVE TASK DETAILS
     ============================================================ */

  viewPreventiveDetails(task: PreventiveTask): void {
    this.selectedPreventiveTask = task;

    this.maintenanceService.getPreventiveTask(task.id).subscribe({
      next: response => {
        if (this.selectedPreventiveTask?.id !== task.id) {
          return;
        }

        const latestTask = this.mapPreventiveTask(response);

        this.selectedPreventiveTask = latestTask;

        this.preventiveTasks = this.preventiveTasks.map(item =>
          item.id === latestTask.id ? latestTask : item
        );
      },
      error: error => {
        this.preventiveLoadError = this.getErrorMessage(
          error,
          'Unable to retrieve preventive maintenance details.'
        );
      }
    });
  }

  closePreventiveDetails(): void {
    this.selectedPreventiveTask = null;
  }

  /* ============================================================
     TAB MANAGEMENT
     ============================================================ */

  setTab(tab: 'requests' | 'preventive'): void {
    this.activeTab = tab;

    if (tab === 'preventive' && this.preventiveTasks.length === 0) {
      this.loadPreventiveTasks();
    }

    if (tab === 'requests' && this.maintenanceRequests.length === 0) {
      this.loadRequests();
    }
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

  isPreventiveOverdue(task: PreventiveTask): boolean {
    return (
      task.status !== 'COMPLETED' &&
      task.status !== 'INACTIVE' &&
      !!task.nextDue &&
      task.nextDue < this.today()
    );
  }

  /* ============================================================
     DISPLAY LABELS
     ============================================================ */

  getStatusLabel(status: string): string {
    return (status || '').replace(/_/g, ' ');
  }

  getPriorityLabel(priority: string): string {
    if (!priority) {
      return '';
    }

    return priority.charAt(0) +
      priority.slice(1).toLowerCase();
  }

  /* ============================================================
     ERROR MESSAGE HANDLING
     ============================================================ */

  private getErrorMessage(
    error: any,
    fallback: string
  ): string {
    if (
      typeof error?.error === 'string' &&
      error.error.trim()
    ) {
      return error.error;
    }

    return (
      error?.error?.message ||
      error?.error?.detail ||
      error?.message ||
      fallback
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


  /* ============================================================
   OPEN PREVENTIVE MAINTENANCE REMINDER FORM
   ============================================================ */

openPreventiveReminder(task: PreventiveTask): void {

  if (
    task.status === 'COMPLETED' ||
    task.status === 'INACTIVE'
  ) {
    this.preventiveReminderError =
      'Completed or inactive tasks cannot receive new reminders.';
    return;
  }

  if (!task.propertyId) {
    this.preventiveReminderError =
      'This task has no valid property association.';
    return;
  }

  this.reminderTask = task;

  this.preventiveReminderForm = {
    title: `Maintenance reminder: ${task.title}`,
    message:
      `Reminder: ${task.title} at ${task.property}` +
      (task.unit ? `, unit ${task.unit}.` : '.') +
      ` Please ensure the scheduled maintenance is completed.`,
    dueDate: task.nextDue || this.today(),
    scheduledAt: '',
    channel: 'IN_APP'
  };

  this.preventiveReminderError = '';
  this.preventiveReminderSuccess = '';

  this.showPreventiveReminderForm = true;
}

/* ============================================================
   CLOSE PREVENTIVE REMINDER FORM
   ============================================================ */

closePreventiveReminder(): void {

  if (this.savingPreventiveReminder) {
    return;
  }

  this.showPreventiveReminderForm = false;
  this.reminderTask = null;

  this.preventiveReminderForm = {
    title: '',
    message: '',
    dueDate: '',
    scheduledAt: '',
    channel: 'IN_APP'
  };

  this.preventiveReminderError = '';
}

/* ============================================================
   SAVE PREVENTIVE MAINTENANCE REMINDER
   ============================================================ */

savePreventiveReminder(): void {

  if (this.savingPreventiveReminder) {
    return;
  }

  this.preventiveReminderError = '';
  this.preventiveReminderSuccess = '';

  const task = this.reminderTask;
  const form = this.preventiveReminderForm;

  if (!task) {
    this.preventiveReminderError =
      'Select a preventive maintenance task first.';
    return;
  }

  if (
    task.status === 'COMPLETED' ||
    task.status === 'INACTIVE'
  ) {
    this.preventiveReminderError =
      'Completed or inactive tasks cannot receive new reminders.';
    return;
  }

  if (!task.propertyId) {
    this.preventiveReminderError =
      'The selected task is missing its property association.';
    return;
  }

  if (!form.title.trim()) {
    this.preventiveReminderError =
      'Enter a reminder title.';
    return;
  }

  if (!form.message.trim()) {
    this.preventiveReminderError =
      'Enter a reminder message.';
    return;
  }

  if (!form.dueDate) {
    this.preventiveReminderError =
      'Select a reminder due date.';
    return;
  }

  if (form.dueDate < this.today()) {
    this.preventiveReminderError =
      'The reminder due date cannot be in the past.';
    return;
  }

  if (
    form.scheduledAt &&
    new Date(form.scheduledAt).getTime() < Date.now()
  ) {
    this.preventiveReminderError =
      'The scheduled reminder time cannot be in the past.';
    return;
  }

  const payload: CreateMaintenanceReminderPayload = {
    maintenanceTaskId: task.id,
    propertyId: task.propertyId,
    unitId: task.unitId,

    title: form.title.trim(),
    message: form.message.trim(),

    type: 'MAINTENANCE',
    channel: form.channel,

    dueDate: form.dueDate,
    scheduledAt: form.scheduledAt || null
  };

  this.savingPreventiveReminder = true;

  this.remindersService
    .createMaintenanceReminder(payload)
    .subscribe({
      next: () => {

        this.savingPreventiveReminder = false;

        this.preventiveReminderSuccess =
          'Maintenance reminder scheduled successfully.';

        this.showPreventiveReminderForm = false;
        this.reminderTask = null;

        this.preventiveReminderForm = {
          title: '',
          message: '',
          dueDate: '',
          scheduledAt: '',
          channel: 'IN_APP'
        };
      },

      error: error => {

        this.savingPreventiveReminder = false;

        this.preventiveReminderError = this.getErrorMessage(
          error,
          'Unable to schedule the preventive maintenance reminder.'
        );
      }
    });
}

}
