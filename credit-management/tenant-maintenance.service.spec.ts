import { TestBed } from '@angular/core/testing';

import { TenantMaintenanceService } from '../src/app/services/tenant-maintenance.service';

describe('TenantMaintenanceService', () => {
  let service: TenantMaintenanceService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(TenantMaintenanceService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
