import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TenantFinancialOperationsComponent } from './tenant-financial-operations.component';

describe('TenantFinancialOperationsComponent', () => {
  let component: TenantFinancialOperationsComponent;
  let fixture: ComponentFixture<TenantFinancialOperationsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TenantFinancialOperationsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TenantFinancialOperationsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
