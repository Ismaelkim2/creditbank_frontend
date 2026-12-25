import { Component, ChangeDetectionStrategy } from '@angular/core';

@Component({
  selector: 'app-rent-collection-reconciliation',
  templateUrl: './rent-collection-reconciliation.component.html',
  styleUrls: ['./rent-collection-reconciliation.component.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class RentCollectionReconciliationComponent {
  currentYear = new Date().getFullYear();
  mobileMenuOpen = false;

  toggleMobileMenu(): void {
    this.mobileMenuOpen = !this.mobileMenuOpen;
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen = false;
  }
}
