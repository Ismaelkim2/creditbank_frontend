import { TestBed } from '@angular/core/testing';

import { TenantOnboardingService } from '../src/app/services/tenant-onboarding.service';

describe('TenantOnboardingService', () => {
  let service: TenantOnboardingService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(TenantOnboardingService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
