import { TestBed } from '@angular/core/testing';

import { TenantCommunicationService } from '../src/app/services/tenant-communication.service';

describe('TenantCommunicationService', () => {
  let service: TenantCommunicationService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(TenantCommunicationService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
