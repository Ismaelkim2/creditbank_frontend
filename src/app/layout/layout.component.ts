
import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { AuthService } from '../services/auth-service.service';

@Component({
    selector: 'app-layout',
    templateUrl: './layout.component.html',
    styleUrls: ['./layout.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class LayoutComponent implements OnInit {

  isMobileSidebarActive = false;

  constructor(public authService: AuthService) {}

  ngOnInit(): void {}

  get role(): string {
    return (this.authService.getRole() ?? '')
      .trim()
      .replace(/^ROLE_/i, '')
      .toUpperCase();
  }

  get showMainSidebar(): boolean {
    return ['ADMIN', 'DATA_MANAGER', 'TENANT_AGENT'].includes(this.role);
  }

  toggleSidebarMobile(): void {
    this.isMobileSidebarActive = !this.isMobileSidebarActive;
  }

  closeSidebarMobile(): void {
    this.isMobileSidebarActive = false;
  }
}
