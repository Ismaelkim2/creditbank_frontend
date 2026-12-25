
import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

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
import { AuthGuard } from './services/auth-guard.service';
import { AdminGuard } from './services/services/AdminGuard.services';
import { DataManagerGuard } from './services/services/DataManagerGuard.service';
import { ApplicantGuard } from './services/services/ApplicantGuard.service';
import { AdminOrDataManagerGuard } from './services/admin-or-data-manager-guard.service';

import { MainDashboardComponent } from './main-dashboard/main-dashboard.component';
import { CustomerInfoComponent } from './customer-info/customer-info.component';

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

import { StaffInvitationComponent } from './staff-invitation/staff-invitation.component';
import { TenantOnboardingComponent } from './tenant-onboarding/tenant-onboarding.component';
import { TenantOnboardingCentreComponent } from './tenant-onboarding-centre/tenant-onboarding-centre.component';

// PUBLIC WEBSITE
import { HomeComponent } from '../../credit-management/public-website/home/home.component';
import { ProductsComponent } from '../../credit-management/public-website/products/products.component';
import { FeaturesComponent } from '../../credit-management/public-website/features/features.component';
import { PricingComponent } from '../../credit-management/public-website/pricing/pricing.component';
import { AboutComponent } from '../../credit-management/public-website/about/about.component';
import { ContactComponent } from '../../credit-management/public-website/contact/contact.component';
import { PropertyManagementKenyaComponent } from '../../credit-management/public-website/property-management-kenya/property-management-kenya.component';
import { RentCollectionReconciliationComponent } from '../../credit-management/public-website/rent-collection-reconciliation/rent-collection-reconciliation.component';
import { TenantMaintenanceComponent } from './tenant-maintenance/tenant-maintenance.component';
import { TenantFinancialOperationsComponent } from './tenant-financial-operations/tenant-financial-operations.component';

const routes: Routes = [


// =====================================================
// PUBLIC CREDICORE WEBSITE
// PRIMARY DOMAIN: https://credicore.co.ke
// =====================================================

{
  path: '',
  component: HomeComponent,
  pathMatch: 'full',
  data: {
    seo: {
      title: 'CrediCore PropertyHub | Property Management Software in Kenya',
      description:
        'Discover CrediCore PropertyHub, property management software for landlords, property agents and property managers in Kenya. Manage properties, units, tenants, leases and rent operations in one platform.',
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
  path: 'property-management-software-kenya',
  component: PropertyManagementKenyaComponent,
  data: {
    seo: {
      title: 'Property Management Software in Kenya for Landlords & Agents | CrediCore',
      description: 'Manage rental properties, units, tenants, leases, rent records and maintenance in one organised workspace. Discover CrediCore PropertyHub for landlords and property managers in Kenya.',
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
        description: 'Automate rent collection in Kenya with CrediCore PropertyHub. Reconcile M-Pesa, Equity and KCB payments against tenant accounts and automatically email digital rent receipts.',
        robots: 'index, follow'
      }
    }
  },

  {  path: 'pricing',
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


  // =====================================================
  // PUBLIC STAFF INVITATION
  // Keep outside AuthLayoutComponent and AuthGuard.
  // =====================================================
  {
    path: 'staff-invitation',
    component: StaffInvitationComponent
  },

  {
  path: 'pricing',
  component: PricingComponent
},

{
  path: 'about',
  component: AboutComponent
},
{
  path: 'contact',
  component: ContactComponent
},

  // =====================================================
  // PUBLIC TENANT ONBOARDING
  // Keep outside AuthGuard.
  // =====================================================
  {
    path: 'tenant-onboarding',
    component: TenantOnboardingComponent
  },

  // =====================================================
  // PUBLIC AUTHENTICATION ROUTES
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
  // UNAUTHORIZED
  // =====================================================
  {
    path: 'unauthorized',
    component: UnauthorizedComponent
  },

  // =====================================================
  // PROTECTED APPLICATION
  // =====================================================
  {
    path: 'app',
    component: LayoutComponent,
    canActivate: [AuthGuard],
    children: [

      // Default application route
      {
        path: '',
        redirectTo: 'applicant',
        pathMatch: 'full'
      },

      // =====================================================
      // GENERAL DASHBOARDS
      // =====================================================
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

      // =====================================================
      // TENANT / PROPERTY DIRECTORY ROUTES
      // =====================================================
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
        path: 'tenant/reminders',
        component: TenantRemindersComponent,
        canActivate: [AuthGuard],
        data: {
          roles: ['TENANT_AGENT', 'ADMIN'],
          directory: 'reminders'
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

      // =====================================================
      // TENANT ONBOARDING CENTRE
      // =====================================================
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


            {
        path: 'tenant/maintenance',
        component: TenantMaintenanceComponent,
        canActivate: [AuthGuard],
        data: {
          roles: ['TENANT_AGENT', 'ADMIN']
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

      // =====================================================
      // ADMIN + DATA MANAGER ROUTES
      // =====================================================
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

      // =====================================================
      // ADMIN-ONLY ROUTES
      // =====================================================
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

      // =====================================================
      // DATA MANAGER-ONLY ROUTES
      // =====================================================
      {
        path: 'account-registration',
        component: AccountRegistrationComponent,
        canActivate: [DataManagerGuard]
      },

      // =====================================================
      // APPLICANT ROUTES
      // =====================================================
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

      // =====================================================
      // UNKNOWN APPLICATION ROUTE
      // =====================================================
      {
        path: '**',
        redirectTo: 'unauthorized'
      }
    ]
  },

  // =====================================================
  // GLOBAL FALLBACK
  // =====================================================
  {
    path: '**',
    redirectTo: 'login'
  }
];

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
