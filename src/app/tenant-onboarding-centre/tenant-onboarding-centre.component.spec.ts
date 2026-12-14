import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TenantOnboardingCentreComponent } from './tenant-onboarding-centre.component';

describe('TenantOnboardingCentreComponent', () => {
  let component: TenantOnboardingCentreComponent;
  let fixture: ComponentFixture<TenantOnboardingCentreComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TenantOnboardingCentreComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TenantOnboardingCentreComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
