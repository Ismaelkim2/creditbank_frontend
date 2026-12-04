
import { Injectable } from '@angular/core';
import {
  CanActivate,
  ActivatedRouteSnapshot,
  Router,
  UrlTree
} from '@angular/router';
import { AuthService } from './auth-service.service';

@Injectable({
  providedIn: 'root'
})
export class AuthGuard implements CanActivate {

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  canActivate(route: ActivatedRouteSnapshot): boolean | UrlTree {

    // Public routes should not be protected by this guard.
    // Staff invitation must be declared outside guarded routes.

    if (!this.authService.isLoggedIn()) {
      return this.router.createUrlTree(['/login']);
    }

    const user = this.authService.getCurrentUser();

    if (!user) {
      return this.router.createUrlTree(['/login']);
    }

    const role = (user.role || '')
      .toString()
      .toUpperCase()
      .replace('ROLE_', '');

    const expectedRoles: string[] = route.data['roles'] || [];

    if (
      expectedRoles.length > 0 &&
      !expectedRoles.includes(role)
    ) {
      return this.router.createUrlTree(['/unauthorized']);
    }

    return true;
  }
}
