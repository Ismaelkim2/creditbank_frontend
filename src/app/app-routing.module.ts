
import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

// =====================================================
// GENERAL COMPONENTS
// =====================================================

import { LoanListComponent } from './loan-list/loan-list.component';
import { ReportsComponent } from './reports/reports.component';
import { SettingsComponent } from './settings/settings.component';
import { LoginComponent } from './login/login.component';
import { RegistrationComponent } from './registration/registration.component';
import { RepaymentFormComponent } from './repayment-form/repayment-form.component';
import { UnauthorizedComponent } from './unauthorized/unauthorized.component';
import { AdminApprovalsComponent } from './admin-approvals/admin-approvals.component';
import { AccountRegistrationComponent } from './account-registration/account-registration.component';
import { DebtloansComponent } from './debtloans/debtloans.component';
import { UserStatementComponent } from './user-statement/user-statement.component';
import { PaymentsComponent } from './payment-summary/payment-summary.component';
import { ProfileComponent } from './profile/profile.component';
import { AccountsComponent } from './accounts/accounts.component';
import { TransactionsComponent } from './transactions/transactions.component';
import { LoanApplicationComponent } from './loan-application/loan-application.component';
import { LayoutComponent } from './layout/layout.component';
import { CustomerDetailsComponent } from './customer-details/customer-details.component';
import { AssignStaffComponent } from './assign-staff/assign-staff.component';
import { StaffComponent } from './staff/staff.component';
import { ForgotPasswordComponent } from './forgot-password/forgot-password.component';
import { ApplicantDashboardComponent } from './applicant-dashboard/applicant-dashboard.component';
import { AuthLayoutComponent } from './auth-layout/auth-layout.component';
import { MainDashboardComponent } from './main-dashboard/main-dashboard.component';
import { CustomerInfoComponent } from './customer-info/customer-info.component';

// =====================================================
// AUTHENTICATION AND AUTHORISATION GUARDS
// =====================================================

import { AuthGuard } from './services/auth-guard.service';
import { AdminGuard } from './services/services/AdminGuard.services';
import { DataManagerGuard } from './services/services/DataManagerGuard.service';
import { ApplicantGuard } from './services/services/ApplicantGuard.service';
import { AdminOrDataManagerGuard } from './services/admin-or-data-manager-guard.service';

// =====================================================
// TENANT PROPERTY MANAGEMENT COMPONENTS
// =====================================================

import { TenantAgentDashboardComponent } from './tenant-agent-dashboard/tenant-agent-dashboard.component';
import { TenantPropertyRegistrationComponent } from './tenant-property-registration/tenant-property-registration.component';
import { TenantRegistrationComponent } from './tenant-registration/tenant-registration.component';
import { TenantUnitManagementComponent } from './tenant-unit-management/tenant-unit-management.component';
import { TenantLeaseManagementComponent } from './tenant-lease-management/tenant-lease-management.component';
import { TenantRentManagementComponent } from './tenant-rent-management/tenant-rent-management.component';
import { TenantDirectoryComponent } from './tenant-directory/tenant-directory.component';
import { TenantRemindersComponent } from './tenant-reminders/tenant-reminders.component';
import { TenantCalendarComponent } from './tenant-calendar/tenant-calendar.component';
import { TenantPortfolioActivityComponent } from './tenant-portfolio-activity/tenant-portfolio-activity.component';
import { TenantPortfolioImportsComponent } from './tenant-portfolio-imports/tenant-portfolio-imports.component';
import { TenantOnboardingCentreComponent } from './tenant-onboarding-centre/tenant-onboarding-centre.component';
import { TenantMaintenanceComponent } from './tenant-maintenance/tenant-maintenance.component';
import { TenantFinancialOperationsComponent } from './tenant-financial-operations/tenant-financial-operations.component';

// =====================================================
// PUBLIC ONBOARDING COMPONENTS
// =====================================================

import { StaffInvitationComponent } from './staff-invitation/staff-invitation.component';
import { TenantOnboardingComponent } from './tenant-onboarding/tenant-onboarding.component';

// =====================================================
// PUBLIC CREDICORE WEBSITE COMPONENTS
// =====================================================

import { HomeComponent } from './public-website/home/home.component';
import { ProductsComponent } from './public-website/products/products.component';
import { FeaturesComponent } from './public-website/features/features.component';
import { PricingComponent } from './public-website/pricing/pricing.component';
import { AboutComponent } from './public-website/about/about.component';
import { ContactComponent } from './public-website/contact/contact.component';
import { PropertyManagementKenyaComponent } from './public-website/property-management-kenya/property-management-kenya.component';
import { RentCollectionReconciliationComponent } from './public-website/rent-collection-reconciliation/rent-collection-reconciliation.component';
import { BlogComponent } from './public-website/blog/blog.component';
import { BlogArticleComponent } from './public-website/blog-article/blog-article.component';

// =====================================================
// ROUTE CONFIGURATION
// =====================================================

const routes: Routes = [

  // =====================================================
  // 1. PUBLIC CREDICORE MARKETING WEBSITE
  // Canonical domain: https://credicore.co.ke
  // These pages are intended for search indexing.
  // =====================================================

  {
    path: '',
    component: HomeComponent,
    pathMatch: 'full',
    data: {
      seo: {
        title: 'CrediCore PropertyHub | Property Management Software in Kenya',
        description:
          'Manage rental properties in Kenya with CrediCore PropertyHub. Organise units, tenants and leases, track rent payments and arrears, and streamline property operations.',
        robots: 'index, follow'
      }
    }
  },

  {
    path: 'products',
    component: ProductsComponent,
    data: {
      seo: {
        title: 'Property Management Software | CrediCore PropertyHub',
        description:
          'Explore CrediCore PropertyHub, a digital property management platform for organising rental properties, units, tenants, leases and rental operations in Kenya.',
        robots: 'index, follow'
      }
    }
  },

  {
    path: 'features',
    component: FeaturesComponent,
    data: {
      seo: {
        title: 'Property Management Features | CrediCore PropertyHub',
        description:
          'Explore property management features including property records, unit occupancy, tenant onboarding, lease management, rent payments, arrears and reporting.',
        robots: 'index, follow'
      }
    }
  },

  {
    path: 'pricing',
    component: PricingComponent,
    data: {
      seo: {
        title: 'Property Management Software Pricing in Kenya | CrediCore',
        description:
          'Explore CrediCore PropertyHub subscription plans in Kenyan shillings. Start with a 30-day free trial and choose a plan that suits your rental portfolio.',
        robots: 'index, follow'
      }
    }
  },

  {
    path: 'about',
    component: AboutComponent,
    data: {
      seo: {
        title: 'About CrediCore Technologies | PropertyHub',
        description:
          'Learn about CrediCore Technologies and PropertyHub, a digital platform focused on making property and rental management more organised.',
        robots: 'index, follow'
      }
    }
  },

  {
    path: 'contact',
    component: ContactComponent,
    data: {
      seo: {
        title: 'Contact CrediCore | PropertyHub Support and Enquiries',
        description:
          'Contact CrediCore Technologies for PropertyHub product information, subscription enquiries and property management software support.',
        robots: 'index, follow'
      }
    }
  },

  {
    path: 'property-management-software-kenya',
    component: PropertyManagementKenyaComponent,
    data: {
      seo: {
        title: 'Property Management Software in Kenya for Landlords & Agents | CrediCore',
        description:
          'Manage rental properties, units, tenants, leases, rent records and maintenance in one organised workspace. Discover CrediCore PropertyHub for landlords and property managers in Kenya.',
        robots: 'index, follow'
      }
    }
  },

  {
    path: 'rent-collection-payment-reconciliation-kenya',
    component: RentCollectionReconciliationComponent,
    data: {
      seo: {
        title: 'Rent Collection & Payment Reconciliation Software in Kenya | CrediCore',
        description:
          'Automate rent collection in Kenya with CrediCore PropertyHub. Reconcile M-Pesa, Equity and KCB payments against tenant accounts and automatically email digital rent receipts.',
        robots: 'index, follow'
      }
    }
  },

  // =====================================================
  // 2. PUBLIC STAFF INVITATION
  // Must remain accessible without authentication.
  // =====================================================

  {
    path: 'blog/manage-rental-properties-kenya',
    component: BlogArticleComponent,
    data: { seo: { title: 'How to Manage Rental Properties in Kenya: A Practical Landlord Guide | CrediCore', description: 'Learn how to manage rental properties in Kenya, from tenant screening and lease tracking to rent collection, arrears, maintenance and financial records.', robots: 'index, follow' } }
  },
  {
    path: 'blog',
    component: BlogComponent,
    data: { seo: { title: 'Property Management Guides for Kenyan Landlords | CrediCore Blog', description: 'Practical property management guides for landlords and property managers in Kenya. Learn about tenants, leases, rent collection, arrears and rental operations.', robots: 'index, follow' } }
  },

  {
    path: 'staff-invitation',
    component: StaffInvitationComponent
  },

  // =====================================================
  // 3. PUBLIC TENANT ONBOARDING
  // Must remain accessible without authentication.
  // =====================================================

  {
    path: 'tenant-onboarding',
    component: TenantOnboardingComponent
  },

  // =====================================================
  // 4. PUBLIC AUTHENTICATION
  // =====================================================

  {
    path: '',
    component: AuthLayoutComponent,
    children: [
      {
        path: 'login',
        component: LoginComponent
      },
      {
        path: 'register',
        component: RegistrationComponent
      },
      {
        path: 'forgot-password',
        component: ForgotPasswordComponent
      }
    ]
  },

  // =====================================================
  // 5. UNAUTHORIZED ACCESS
  // =====================================================

  {
    path: 'unauthorized',
    component: UnauthorizedComponent
  },

  // =====================================================
  // 6. PROTECTED APPLICATION
  // =====================================================

  {
    path: 'app',
    component: LayoutComponent,
    canActivate: [AuthGuard],
    children: [

      // Default application destination.
      {
        path: '',
        redirectTo: 'applicant',
        pathMatch: 'full'
      },

      // =================================================
      // GENERAL DASHBOARDS
      // =================================================

      {
        path: 'dashboard',
        component: MainDashboardComponent,
        canActivate: [AdminOrDataManagerGuard]
      },

      {
        path: 'tenant-agent-dashboard',
        component: TenantAgentDashboardComponent,
        canActivate: [AuthGuard],
        data: {
          roles: ['TENANT_AGENT']
        }
      },

      // =================================================
      // TENANT PROPERTY AND UNIT DIRECTORY
      // =================================================

      {
        path: 'tenant/properties',
        component: TenantDirectoryComponent,
        canActivate: [AuthGuard],
        data: {
          roles: ['TENANT_AGENT', 'ADMIN'],
          directory: 'properties'
        }
      },

      {
        path: 'tenant/properties/register',
        component: TenantPropertyRegistrationComponent,
        canActivate: [AuthGuard],
        data: {
          roles: ['TENANT_AGENT']
        }
      },

      {
        path: 'tenant/units/directory',
        component: TenantDirectoryComponent,
        canActivate: [AuthGuard],
        data: {
          roles: ['TENANT_AGENT', 'ADMIN'],
          directory: 'units'
        }
      },

      {
        path: 'tenant/units',
        component: TenantUnitManagementComponent,
        canActivate: [AuthGuard],
        data: {
          roles: ['TENANT_AGENT', 'ADMIN']
        }
      },

      {
        path: 'tenant/tenants',
        component: TenantDirectoryComponent,
        canActivate: [AuthGuard],
        data: {
          roles: ['TENANT_AGENT', 'ADMIN'],
          directory: 'tenants'
        }
      },

      // =================================================
      // TENANT ONBOARDING CENTRE
      // =================================================

      {
        path: 'tenant/onboarding-centre',
        component: TenantOnboardingCentreComponent,
        canActivate: [AuthGuard],
        data: {
          roles: ['TENANT_AGENT', 'ADMIN']
        }
      },

      {
        path: 'tenant/register',
        component: TenantRegistrationComponent,
        canActivate: [AuthGuard],
        data: {
          roles: ['TENANT_AGENT', 'ADMIN']
        }
      },

      // =================================================
      // TENANT LEASE AND RENT MANAGEMENT
      // =================================================

      {
        path: 'tenant/leases',
        component: TenantLeaseManagementComponent,
        canActivate: [AuthGuard],
        data: {
          roles: ['TENANT_AGENT', 'ADMIN']
        }
      },

      {
        path: 'tenant/rent',
        component: TenantRentManagementComponent,
        canActivate: [AuthGuard],
        data: {
          roles: ['TENANT_AGENT', 'ADMIN']
        }
      },

      {
        path: 'tenant/financial-operations',
        component: TenantFinancialOperationsComponent,
        canActivate: [AuthGuard],
        data: {
          roles: ['TENANT_AGENT', 'ADMIN']
        }
      },

      // =================================================
      // TENANT MAINTENANCE AND OPERATIONS
      // =================================================

      {
        path: 'tenant/maintenance',
        component: TenantMaintenanceComponent,
        canActivate: [AuthGuard],
        data: {
          roles: ['TENANT_AGENT', 'ADMIN']
        }
      },

      {
        path: 'tenant/reminders',
        component: TenantRemindersComponent,
        canActivate: [AuthGuard],
        data: {
          roles: ['TENANT_AGENT', 'ADMIN'],
          directory: 'reminders'
        }
      },

      {
        path: 'tenant/calendar',
        component: TenantCalendarComponent,
        canActivate: [AuthGuard],
        data: {
          roles: ['TENANT_AGENT', 'ADMIN']
        }
      },

      {
        path: 'tenant/portfolio-activity',
        component: TenantPortfolioActivityComponent,
        canActivate: [AuthGuard],
        data: {
          roles: ['TENANT_AGENT', 'ADMIN']
        }
      },

      {
        path: 'tenant/portfolio-imports',
        component: TenantPortfolioImportsComponent,
        canActivate: [AuthGuard],
        data: {
          roles: ['TENANT_AGENT', 'ADMIN']
        }
      },

      // =================================================
      // ADMIN AND DATA MANAGER ROUTES
      // =================================================

      {
        path: 'accountsopening',
        component: AccountRegistrationComponent,
        canActivate: [AdminOrDataManagerGuard]
      },

      {
        path: 'loans',
        component: LoanListComponent,
        canActivate: [AdminOrDataManagerGuard]
      },

      {
        path: 'accounts',
        component: AccountsComponent,
        canActivate: [AdminOrDataManagerGuard]
      },

      {
        path: 'customer-info/:accountNumber',
        component: CustomerInfoComponent,
        canActivate: [AdminOrDataManagerGuard]
      },

      {
        path: 'loanApplication',
        component: LoanApplicationComponent,
        canActivate: [AdminOrDataManagerGuard]
      },

      {
        path: 'transactions',
        component: TransactionsComponent,
        canActivate: [AdminOrDataManagerGuard]
      },

      {
        path: 'statement',
        component: UserStatementComponent,
        canActivate: [AdminOrDataManagerGuard]
      },

      {
        path: 'user-profile',
        component: ProfileComponent,
        canActivate: [AuthGuard],
        data: {
          roles: ['TENANT_AGENT', 'ADMIN']
        }
      },

      // =================================================
      // ADMIN-ONLY ROUTES
      // =================================================

      {
        path: 'staff',
        component: StaffComponent,
        canActivate: [AdminGuard]
      },

      {
        path: 'management',
        component: AdminApprovalsComponent,
        canActivate: [AdminGuard]
      },

      {
        path: 'reports',
        component: ReportsComponent,
        canActivate: [AdminGuard]
      },

      {
        path: 'settings',
        component: SettingsComponent,
        canActivate: [AdminGuard]
      },

      {
        path: 'customer-details',
        component: CustomerDetailsComponent,
        canActivate: [AdminGuard]
      },

      {
        path: 'assign-staff',
        component: AssignStaffComponent,
        canActivate: [AdminGuard]
      },

      // =================================================
      // DATA MANAGER-ONLY ROUTES
      // =================================================

      {
        path: 'account-registration',
        component: AccountRegistrationComponent,
        canActivate: [DataManagerGuard]
      },

      // =================================================
      // APPLICANT ROUTES
      // =================================================

      {
        path: 'applicant',
        component: ApplicantDashboardComponent,
        canActivate: [ApplicantGuard]
      },

      {
        path: 'loan-application',
        component: LoanApplicationComponent,
        canActivate: [ApplicantGuard]
      },

      {
        path: 'debtloans',
        component: DebtloansComponent,
        canActivate: [ApplicantGuard]
      },

      {
        path: 'payments',
        component: PaymentsComponent,
        canActivate: [ApplicantGuard]
      },

      {
        path: 'repayment-form',
        component: RepaymentFormComponent,
        canActivate: [AuthGuard]
      },

      // =================================================
      // UNKNOWN APPLICATION ROUTES
      // =================================================

      {
        path: '**',
        redirectTo: 'unauthorized'
      }
    ]
  },

  // =====================================================
  // 7. GLOBAL FALLBACK
  // =====================================================

  {
    path: '**',
    redirectTo: 'login'
  }
];

// =====================================================
// ROUTING MODULE
// =====================================================

@NgModule({
  imports: [
    RouterModule.forRoot(routes, {
      onSameUrlNavigation: 'reload',
      scrollPositionRestoration: 'enabled'
    })
  ],
  exports: [RouterModule]
})
export class AppRoutingModule {}

