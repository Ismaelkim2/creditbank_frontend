
import { Component, ChangeDetectionStrategy } from '@angular/core';

@Component({
    selector: 'app-main-layout',
    templateUrl: './main-layout.component.html',
    styleUrls: ['./main-layout.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class MainLayoutComponent {

  isMobileSidebarActive = false;

  toggleSidebarMobile(): void {
    this.isMobileSidebarActive = !this.isMobileSidebarActive;
  }

  closeSidebarMobile(): void {
    this.isMobileSidebarActive = false;
  }
}
