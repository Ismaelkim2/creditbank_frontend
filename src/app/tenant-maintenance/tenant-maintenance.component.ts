
import { Component } from '@angular/core';

type MaintenanceStatus =
  | 'REPORTED'
  | 'PENDING'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'ON_HOLD'
  | 'COMPLETED'
  | 'CANCELLED';

type MaintenancePriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'EMERGENCY';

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
  unit: string;
  tenant: string;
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

@Component({
  selector: 'app-maintenance',
  templateUrl: './tenant-maintenance.component.html',
  styleUrls: ['./tenant-maintenance.component.css']
})
export class TenantMaintenanceComponent {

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

  emptyForm() {
    return {
      title: '',
      description: '',
      property: '',
      unit: '',
      tenant: '',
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

  get filteredRequests(): MaintenanceRequest[] {
    const term = this.searchTerm.trim().toLowerCase();

    return this.maintenanceRequests.filter(request => {

      const matchesSearch =
        !term ||
        request.reference.toLowerCase().includes(term) ||
        request.title.toLowerCase().includes(term) ||
        request.property.toLowerCase().includes(term) ||
        request.unit.toLowerCase().includes(term) ||
        request.tenant.toLowerCase().includes(term) ||
        request.assignedTo.toLowerCase().includes(term);

      const matchesStatus =
        this.statusFilter === 'ALL' ||
        request.status === this.statusFilter;

      const matchesPriority =
        this.priorityFilter === 'ALL' ||
        request.priority === this.priorityFilter;

      const matchesCategory =
        this.categoryFilter === 'ALL' ||
        request.category === this.categoryFilter;

      return matchesSearch &&
        matchesStatus &&
        matchesPriority &&
        matchesCategory;
    }).sort((a, b) =>
      b.reportedDate.localeCompare(a.reportedDate)
    );
  }

  get totalRequests(): number {
    return this.maintenanceRequests.length;
  }

  get openRequests(): number {
    return this.maintenanceRequests.filter(r =>
      !['COMPLETED', 'CANCELLED'].includes(r.status)
    ).length;
  }

  get inProgressRequests(): number {
    return this.maintenanceRequests.filter(r =>
      r.status === 'IN_PROGRESS'
    ).length;
  }

  get completedRequests(): number {
    return this.maintenanceRequests.filter(r =>
      r.status === 'COMPLETED'
    ).length;
  }

  get overdueRequests(): number {
    const today = this.today();

    return this.maintenanceRequests.filter(r =>
      r.dueDate &&
      r.dueDate < today &&
      !['COMPLETED', 'CANCELLED'].includes(r.status)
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

  get upcomingPreventiveTasks(): PreventiveTask[] {
    return this.preventiveTasks.filter(task =>
      task.status !== 'OVERDUE'
    );
  }

  get overduePreventiveTasks(): number {
    return this.preventiveTasks.filter(
      task => task.status === 'OVERDUE'
    ).length;
  }

  today(): string {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  openNewRequest(): void {
    this.isEditing = false;
    this.selectedRequest = null;
    this.requestForm = this.emptyForm();
    this.showRequestForm = true;
  }

  editRequest(request: MaintenanceRequest): void {
    this.isEditing = true;
    this.selectedRequest = request;

    this.requestForm = {
      title: request.title,
      description: request.description,
      property: request.property,
      unit: request.unit,
      tenant: request.tenant,
      category: request.category,
      priority: request.priority,
      status: request.status,
      dueDate: request.dueDate,
      assignedTo: request.assignedTo,
      estimatedCost: request.estimatedCost,
      actualCost: request.actualCost,
      notes: request.notes
    };

    this.showDetails = false;
    this.showRequestForm = true;
  }

  saveRequest(): void {
    if (
      !this.requestForm.title.trim() ||
      !this.requestForm.property.trim() ||
      !this.requestForm.description.trim()
    ) {
      return;
    }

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

  closeRequestForm(): void {
    this.showRequestForm = false;
    this.requestForm = this.emptyForm();
    this.selectedRequest = null;
    this.isEditing = false;
  }

  viewDetails(request: MaintenanceRequest): void {
    this.selectedRequest = request;
    this.showDetails = true;
  }

  closeDetails(): void {
    this.showDetails = false;
    this.selectedRequest = null;
  }

  updateStatus(
    request: MaintenanceRequest,
    status: MaintenanceStatus
  ): void {
    request.status = status;
  }

  setTab(tab: 'requests' | 'preventive'): void {
    this.activeTab = tab;
  }

  clearFilters(): void {
    this.searchTerm = '';
    this.statusFilter = 'ALL';
    this.priorityFilter = 'ALL';
    this.categoryFilter = 'ALL';
  }

  isOverdue(request: MaintenanceRequest): boolean {
    return !!request.dueDate &&
      request.dueDate < this.today() &&
      !['COMPLETED', 'CANCELLED'].includes(request.status);
  }

  getStatusLabel(status: string): string {
    return status.replace(/_/g, ' ');
  }

  getPriorityLabel(priority: string): string {
    return priority.charAt(0) + priority.slice(1).toLowerCase();
  }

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
}
