
import {
  Component,
  OnInit,
  OnDestroy,
  ChangeDetectionStrategy
} from '@angular/core';

import { HttpClient, HttpHeaders } from '@angular/common/http';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';

import {
  Subject,
  Observable,
  debounceTime,
  takeUntil,
  interval
} from 'rxjs';

import { Router } from '@angular/router';

import { environment } from '../../environments/environment.prod';

// ==========================================
// ACCOUNT INTERFACE
// ==========================================

export interface Account {
  id: number;
  accountNumber: string;
  [key: string]: any;
}

// ==========================================
// USER INTERFACE
// MATCHES AdminUserResponse
// ==========================================

export interface User {
  id: number;
  name: string;
  email: string;

  nationalId: string | null;
  phoneNumber: string | null;

  role: string;
  status: string;

  userImageUrl: string | null;

  registrationCompleted: boolean | null;
  registrationCompletedAt: string | null;

  // Login activity
  lastLoginAt: string | null;
  daysSinceLastLogin: number | null;

  // Optional linked account information
  account?: Account | null;
}

type UserAction = 'delete' | 'suspend' | 'reactivate';

// ==========================================
// COMPONENT
// ==========================================

@Component({
  selector: 'app-admin-approvals',
  templateUrl: './admin-approvals.component.html',
  styleUrls: ['./admin-approvals.component.css'],
  changeDetection: ChangeDetectionStrategy.Default,
  standalone: false
})
export class AdminApprovalsComponent implements OnInit, OnDestroy {

  private readonly baseUrl = `${environment.apiUrl}/auth`;

  private readonly destroy$ = new Subject<void>();

  // ==========================================
  // AUTOMATIC REFRESH CONFIGURATION
  // ==========================================

  private readonly refreshIntervalMs = 5000;

  private pendingUsersRequestInFlight = false;
  private allUsersRequestInFlight = false;

  private autoRefreshStarted = false;

  // ==========================================
  // USER DATA
  // ==========================================

  pendingUsers: User[] = [];
  allUsers: User[] = [];
  staffUsers: User[] = [];
  customers: User[] = [];

  // ==========================================
  // FILTERED DATA
  // ==========================================

  filteredPending: User[] = [];
  filteredStaff: User[] = [];
  filteredCustomers: User[] = [];

  // ==========================================
  // MESSAGES
  // ==========================================

  approvalMessage = '';
  successMessage = '';
  errorMessage = '';

  // ==========================================
  // LOADING AND PROCESSING
  // ==========================================

  // Used only for the initial pending-users load.
  // Background refreshes never activate this.
  isLoading = false;

  isSavingUser = false;

  processingUserId: number | null = null;

  // ==========================================
  // EDIT FORM
  // ==========================================

  editUserForm!: FormGroup;

  selectedUserId: number | null = null;

  // ==========================================
  // USER DETAILS
  // ==========================================

  selectedUser: User | null = null;

  // ==========================================
  // SEARCH
  // ==========================================

  searchSubject = new Subject<string>();

  searchTerm = '';

  constructor(
    private http: HttpClient,
    private fb: FormBuilder,
    private modalService: NgbModal,
    private router: Router
  ) {}

  // ==========================================
  // INITIALIZATION
  // ==========================================

  ngOnInit(): void {

    this.initForm();

    this.initSearch();

    // Initial data loading.
    this.loadPendingUsers();

    this.loadAllUsers();

    // Start automatic silent background refreshing.
    this.startAutomaticRefresh();

  }

  // ==========================================
  // DESTROY COMPONENT
  // ==========================================

  ngOnDestroy(): void {

    this.destroy$.next();

    this.destroy$.complete();

    this.searchSubject.complete();

  }

  // ==========================================
  // AUTOMATIC SILENT REFRESH
  // ==========================================

  private startAutomaticRefresh(): void {

    if (this.autoRefreshStarted) {
      return;
    }

    this.autoRefreshStarted = true;

    interval(this.refreshIntervalMs)
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {

        this.refreshUsersSilently();

      });

  }

  // ==========================================
  // SILENT BACKGROUND REFRESH
  // ==========================================

  private refreshUsersSilently(): void {

    // Do not refresh while an administrative action
    // or user update is being submitted.
    if (
      this.processingUserId !== null ||
      this.isSavingUser
    ) {
      return;
    }

    // These methods prevent overlapping HTTP requests.
    this.loadPendingUsers(true);

    this.loadAllUsers(true);

  }

  // ==========================================
  // HTTP HEADERS
  // ==========================================

  private getHeaders(): HttpHeaders {

    const token = sessionStorage.getItem('token');

    let headers = new HttpHeaders();

    if (token) {

      headers = headers.set(
        'Authorization',
        `Bearer ${token}`
      );

    }

    return headers;

  }

  // ==========================================
  // STATISTICS
  // ==========================================

  get suspendedUsersCount(): number {

    return this.allUsers.filter(
      user => user.status === 'SUSPENDED'
    ).length;

  }

  // ==========================================
  // FORM
  // ==========================================

  private initForm(): void {

    this.editUserForm = this.fb.group({

      name: ['', [
        Validators.required,
        Validators.minLength(2)
      ]],

      email: ['', [
        Validators.required,
        Validators.email
      ]],

      role: ['', Validators.required],

      status: ['', Validators.required]

    });

  }

  // ==========================================
  // SEARCH
  // ==========================================

  private initSearch(): void {

    this.searchSubject
      .pipe(
        debounceTime(300),
        takeUntil(this.destroy$)
      )
      .subscribe(term => {

        this.searchTerm = (term || '')
          .trim()
          .toLowerCase();

        this.applyFilter();

      });

  }

  onSearch(event: Event): void {

    const input = event.target as HTMLInputElement;

    this.searchSubject.next(input.value || '');

  }

  // ==========================================
  // FILTERING
  // ==========================================

  private matchesSearch(
    user: User,
    term: string
  ): boolean {

    if (!term) {
      return true;
    }

    return (

      (user.name || '').toLowerCase().includes(term) ||

      (user.email || '').toLowerCase().includes(term) ||

      (user.nationalId || '').toLowerCase().includes(term) ||

      (user.phoneNumber || '').toLowerCase().includes(term) ||

      (user.role || '').toLowerCase().includes(term) ||

      (user.status || '').toLowerCase().includes(term)

    );

  }

  applyFilter(): void {

    const term = this.searchTerm;

    this.filteredPending = this.pendingUsers.filter(user =>
      this.matchesSearch(user, term)
    );

    this.filteredStaff = this.staffUsers.filter(user =>
      this.matchesSearch(user, term)
    );

    // Pending customers appear in Pending Approvals only.
    this.filteredCustomers = this.customers.filter(user =>

      user.status !== 'PENDING' &&

      this.matchesSearch(user, term)

    );

  }

  // ==========================================
  // LOAD PENDING USERS
  // SILENT REFRESH SUPPORTED
  // ==========================================

  loadPendingUsers(silent = false): void {

    // Prevent duplicate requests.
    if (this.pendingUsersRequestInFlight) {
      return;
    }

    this.pendingUsersRequestInFlight = true;

    // Only show loading during the initial load.
    if (!silent && this.pendingUsers.length === 0) {

      this.isLoading = true;

    }

    this.http.get<any>(
      `${this.baseUrl}/users/pending`,
      {
        headers: this.getHeaders()
      }
    )
    .pipe(takeUntil(this.destroy$))
    .subscribe({

      next: response => {

        const users: User[] = Array.isArray(response)
          ? response
          : response?.pendingUsers || [];

        // Replace the data only after a successful response.
        // Never clear the existing array before loading.
        this.pendingUsers = users;

        this.applyFilter();

        this.pendingUsersRequestInFlight = false;

        this.isLoading = false;

      },

      error: error => {

        console.error(
          'Failed to load pending users:',
          error
        );

        // Preserve existing data during background failures.
        // Do not clear the table.
        if (!silent) {

          this.approvalMessage =
            error?.error?.message ||
            'Unable to load pending users.';

        }

        this.pendingUsersRequestInFlight = false;

        this.isLoading = false;

      }

    });

  }

  // ==========================================
  // LOAD ALL USERS
  // SILENT REFRESH SUPPORTED
  // ==========================================

  loadAllUsers(silent = false): void {

    // Prevent overlapping requests.
    if (this.allUsersRequestInFlight) {
      return;
    }

    this.allUsersRequestInFlight = true;

    this.http.get<any>(
      `${this.baseUrl}/users/all`,
      {
        headers: this.getHeaders()
      }
    )
    .pipe(takeUntil(this.destroy$))
    .subscribe({

      next: response => {

        const users: User[] = Array.isArray(response)
          ? response
          : response?.users || response?.data || [];

        // Preserve the existing interface.
        // Replace data only when the server responds successfully.
        this.allUsers = users;

        this.staffUsers = users.filter(user =>

          [
            'ADMIN',
            'DATA_MANAGER',
            'TENANT_AGENT'
          ].includes(user.role)

        );

        this.customers = users.filter(user =>
          user.role === 'APPLICANT'
        );

        // Update an open user profile with fresh server data.
        this.updateSelectedUserFromLatestData(users);

        // Keep the current search term and filters.
        this.applyFilter();

        this.allUsersRequestInFlight = false;

      },

      error: error => {

        console.error(
          'Failed to load users:',
          error
        );

        // Important:
        // Do not empty allUsers, staffUsers or customers.
        // Existing table data remains visible.

        if (!silent) {

          this.approvalMessage =
            error?.error?.message ||
            'Unable to load user accounts.';

        }

        this.allUsersRequestInFlight = false;

      }

    });

  }

  // ==========================================
  // UPDATE OPEN USER PROFILE
  // ==========================================

  private updateSelectedUserFromLatestData(
    users: User[]
  ): void {

    if (!this.selectedUser) {
      return;
    }

    const latestUser = users.find(
      user => user.id === this.selectedUser?.id
    );

    if (latestUser) {

      // Update the selected object without closing
      // the details modal.
      this.selectedUser = {
        ...this.selectedUser,
        ...latestUser
      };

    }

  }

  // ==========================================
  // STATUS BADGES
  // ==========================================

  getStatusClass(status: string): string {

    switch (status) {

      case 'APPROVED':
        return 'bg-success';

      case 'PENDING':
        return 'bg-warning text-dark';

      case 'SUSPENDED':
        return 'bg-danger';

      case 'REJECTED':
        return 'bg-secondary';

      default:
        return 'bg-light text-dark';

    }

  }

  // ==========================================
  // APPROVE USER
  // ==========================================

  approveUser(user: User): void {

    if (this.processingUserId !== null || this.isSavingUser) {
      return;
    }

    const confirmed = confirm(
      `Approve the account belonging to ${user.name}?`
    );

    if (!confirmed) {
      return;
    }

    this.processingUserId = user.id;

    this.approvalMessage = '';

    this.http.put<any>(
      `${this.baseUrl}/approve/${user.id}`,
      {},
      {
        headers: this.getHeaders()
      }
    )
    .pipe(takeUntil(this.destroy$))
    .subscribe({

      next: response => {

        this.approvalMessage =
          response?.message ||
          'User approved successfully.';

        this.refreshUsers();

      },

      error: error => {

        console.error(
          'Approval failed:',
          error
        );

        this.approvalMessage =
          error?.error?.message ||
          'Failed to approve user.';

        this.processingUserId = null;

      }

    });

  }

  // ==========================================
  // SUSPEND USER
  // ==========================================

  suspendUser(user: User): void {

    if (this.processingUserId !== null || this.isSavingUser) {
      return;
    }

    const confirmed = confirm(
      `Suspend ${user.name}?\n\n` +
      'The user will no longer be able to log in.'
    );

    if (!confirmed) {
      return;
    }

    this.executeUserAction(
      user,
      'suspend',
      'User account suspended successfully.'
    );

  }

  // ==========================================
  // REACTIVATE USER
  // ==========================================

  reactivateUser(user: User): void {

    if (this.processingUserId !== null || this.isSavingUser) {
      return;
    }

    const confirmed = confirm(
      `Reactivate ${user.name}?\n\n` +
      'Confirm that the outstanding subscription payment has been received.'
    );

    if (!confirmed) {
      return;
    }

    this.executeUserAction(
      user,
      'reactivate',
      'User account reactivated successfully.'
    );

  }

  // ==========================================
  // DELETE USER
  // ==========================================

  deleteUser(user: User): void {

    if (this.processingUserId !== null || this.isSavingUser) {
      return;
    }

    const confirmed = confirm(
      `PERMANENT DELETION\n\n` +
      `Are you sure you want to permanently delete ${user.name}?\n\n` +
      'This action cannot be undone. Accounts linked to financial records may not be deleted.'
    );

    if (!confirmed) {
      return;
    }

    this.executeUserAction(
      user,
      'delete',
      'User permanently deleted successfully.'
    );

  }

  // ==========================================
  // COMMON USER ACTION
  // ==========================================

  private executeUserAction(
    user: User,
    action: UserAction,
    successText: string
  ): void {

    if (this.processingUserId !== null || this.isSavingUser) {
      return;
    }

    this.processingUserId = user.id;

    this.approvalMessage = '';

    let request: Observable<any>;

    if (action === 'delete') {

      request = this.http.delete<any>(
        `${this.baseUrl}/delete/${user.id}`,
        {
          headers: this.getHeaders()
        }
      );

    } else {

      request = this.http.put<any>(
        `${this.baseUrl}/${action}/${user.id}`,
        {},
        {
          headers: this.getHeaders()
        }
      );

    }

    request
      .pipe(takeUntil(this.destroy$))
      .subscribe({

        next: response => {

          this.approvalMessage =
            response?.message || successText;

          // Update immediately after successful operation.
          this.refreshUsers();

        },

        error: error => {

          console.error(
            `Failed to ${action} user:`,
            error
          );

          this.approvalMessage =
            error?.error?.message ||
            `Failed to ${action} user. Please try again.`;

          this.processingUserId = null;

        }

      });

  }

  // ==========================================
  // REFRESH USERS AFTER ADMIN ACTION
  // ==========================================

  private refreshUsers(): void {

    this.processingUserId = null;

    // Silent refresh: no loading screen or table clearing.
    this.loadPendingUsers(true);

    this.loadAllUsers(true);

  }

  // ==========================================
  // EDIT USER
  // ==========================================

  openEditModal(user: User, content: any): void {

    this.selectedUserId = user.id;

    this.successMessage = '';

    this.errorMessage = '';

    this.editUserForm.reset();

    this.editUserForm.patchValue({

      name: user.name,

      email: user.email,

      role: user.role,

      status: user.status

    });

    this.modalService.open(content, {

      size: 'lg',

      centered: true,

      backdrop: 'static',

      keyboard: false

    });

  }

  // ==========================================
  // SAVE USER
  // ==========================================

  saveUser(modal: any): void {

    if (!this.selectedUserId) {

      this.errorMessage = 'No user selected.';

      return;

    }

    if (this.editUserForm.invalid) {

      this.editUserForm.markAllAsTouched();

      return;

    }

    if (this.isSavingUser || this.processingUserId !== null) {
      return;
    }

    this.isSavingUser = true;

    this.successMessage = '';

    this.errorMessage = '';

    this.http.put<any>(
      `${this.baseUrl}/edit/${this.selectedUserId}`,
      this.editUserForm.getRawValue(),
      {
        headers: this.getHeaders()
      }
    )
    .pipe(takeUntil(this.destroy$))
    .subscribe({

      next: response => {

        this.successMessage =
          response?.message ||
          'User updated successfully.';

        this.isSavingUser = false;

        this.approvalMessage = this.successMessage;

        modal.close();

        this.selectedUserId = null;

        // Refresh without clearing visible data.
        this.refreshUsers();

      },

      error: error => {

        console.error(
          'User update failed:',
          error
        );

        this.errorMessage =
          error?.error?.message ||
          'Unable to update user. Please try again.';

        this.isSavingUser = false;

      }

    });

  }

  // ==========================================
  // USER DETAILS MODAL
  // ==========================================

  viewUserDetails(user: User, content: any): void {

    this.selectedUser = user;

    this.modalService.open(content, {

      size: 'xl',

      centered: true,

      backdrop: 'static',

      keyboard: true,

      scrollable: true

    });

  }

  // ==========================================
  // DISPLAY HELPERS
  // ==========================================

  displayValue(
    value: string | number | null | undefined
  ): string {

    if (
      value === null ||
      value === undefined ||
      value === ''
    ) {

      return 'Not provided';

    }

    return String(value);

  }

  // ==========================================
  // USER INITIALS
  // ==========================================

  getUserInitials(
    name: string | null | undefined
  ): string {

    if (!name || !name.trim()) {
      return 'U';
    }

    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(part => part.charAt(0).toUpperCase())
      .join('');

  }

  // ==========================================
  // LAST LOGIN DISPLAY
  // ==========================================

  getLastLoginLabel(user: User): string {

    if (!user.lastLoginAt) {
      return 'Never logged in';
    }

    const days = user.daysSinceLastLogin;

    if (days === null || days === undefined) {
      return 'Login recorded';
    }

    if (days === 0) {
      return 'Today';
    }

    if (days === 1) {
      return '1 day ago';
    }

    return `${days} days ago`;

  }

  getLastLoginDate(user: User): string {

    if (!user.lastLoginAt) {
      return 'No login recorded';
    }

    const date = new Date(user.lastLoginAt);

    if (isNaN(date.getTime())) {
      return 'Invalid date';
    }

    return date.toLocaleString('en-KE', {

      day: '2-digit',

      month: 'short',

      year: 'numeric',

      hour: '2-digit',

      minute: '2-digit',

      hour12: true

    });

  }

  // ==========================================
  // CUSTOMER ONBOARDING
  // ==========================================

  openOnboardUser(): void {

    this.router.navigate([
      '/app/accountsopening'
    ]);

  }

  // ==========================================
  // STAFF ONBOARDING
  // ==========================================

  openOnboardStaff(): void {

    this.router.navigate(
      ['/app/assign-staff'],
      {
        queryParams: {
          mode: 'onboard'
        }
      }
    );

  }

}
