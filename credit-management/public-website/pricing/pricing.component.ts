import { Component, ChangeDetectionStrategy } from '@angular/core';

type BillingCycle = 'monthly' | 'annual';

@Component({
    selector: 'app-pricing',
    templateUrl: './pricing.component.html',
    styleUrls: ['./pricing.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class PricingComponent {

  currentYear = new Date().getFullYear();

  billingCycle: BillingCycle = 'monthly';

  mobileMenuOpen = false;

  setBillingCycle(cycle: BillingCycle): void {
    this.billingCycle = cycle;
  }

  get isAnnual(): boolean {
    return this.billingCycle === 'annual';
  }

  toggleMobileMenu(): void {
    this.mobileMenuOpen = !this.mobileMenuOpen;
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen = false;
  }

  scrollToSection(sectionId: string): void {
    document.getElementById(sectionId)?.scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    });

    this.closeMobileMenu();
  }
}