
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { Title, Meta } from '@angular/platform-browser';

@Component({
    selector: 'app-about',
    templateUrl: './about.component.html',
    styleUrl: './about.component.css',
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class AboutComponent {

  currentYear = new Date().getFullYear();

  constructor(
    private title: Title,
    private meta: Meta
  ) {
    this.title.setTitle(
      'About CrediCore | Intelligent Property Management in Kenya'
    );

    this.meta.updateTag({
      name: 'description',
      content:
        'Discover CrediCore PropertyHub, a modern property management platform designed to simplify rental operations, tenant management, leases and rent tracking.'
    });
  }

  readonly values = [
    {
      icon: 'fa-solid fa-lightbulb',
      title: 'Innovation',
      description:
        'We embrace practical technology to simplify property operations and improve the way rental businesses are managed.'
    },
    {
      icon: 'fa-solid fa-shield-halved',
      title: 'Trust & Accountability',
      description:
        'We value transparency, responsible information management and dependable tools that support informed decisions.'
    },
    {
      icon: 'fa-solid fa-users',
      title: 'Customer Focus',
      description:
        'We put landlords, property managers and tenants at the centre of the experience we build.'
    },
    {
      icon: 'fa-solid fa-chart-line',
      title: 'Continuous Improvement',
      description:
        'We continually refine our platform to make property management more organised, efficient and accessible.'
    }
  ];

  readonly capabilities = [
    'Property and unit management',
    'Tenant registration and onboarding',
    'Lease management',
    'Rent tracking and payment records',
    'Arrears and outstanding balance monitoring',
    'Management reports and summaries'
  ];

  mobileMenuOpen = false;

toggleMobileMenu(): void {
  this.mobileMenuOpen = !this.mobileMenuOpen;
}

closeMobileMenu(): void {
  this.mobileMenuOpen = false;
}
}
