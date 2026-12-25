import { Component, ChangeDetectionStrategy } from '@angular/core';

@Component({
  selector: 'app-property-management-kenya',
  templateUrl: './property-management-kenya.component.html',
  styleUrls: ['./property-management-kenya.component.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class PropertyManagementKenyaComponent {
  currentYear = new Date().getFullYear();
  mobileMenuOpen = false;

  toggleMobileMenu(): void {
    this.mobileMenuOpen = !this.mobileMenuOpen;
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen = false;
  }
}
