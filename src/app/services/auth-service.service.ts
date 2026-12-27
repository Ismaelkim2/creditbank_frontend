
import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { isPlatformBrowser } from '@angular/common';
import { environment } from '../../environments/environment';

export interface AuthUser {
  name: string;
  role: string;
  nationalId: string;
  email: string;
  phoneNumber?: string;
  imageUrl?: string;
  userImageUrl?: string;
  accountNumber?: string;
  token?: string;
}

export interface PasswordResetRequest {
  email: string;
  nationalId: string;
  newPassword: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {

  private readonly baseUrl = `${environment.apiUrl}/auth`;

  private readonly userKey = 'auth_user';
  private readonly tokenKey = 'auth_token';

  private readonly userSubject =
    new BehaviorSubject<AuthUser | null>(null);

  readonly currentUser$ = this.userSubject.asObservable();

  private readonly isBrowser: boolean;

  constructor(
    private readonly http: HttpClient,
    private readonly router: Router,
    @Inject(PLATFORM_ID) private readonly platformId: Object
  ) {
    this.isBrowser = isPlatformBrowser(this.platformId);

    if (this.isBrowser) {
      const user = this.getStoredUser();

      if (user) {
        this.userSubject.next(user);
      }
    }
  }

  // =====================================================
  // LOGIN
  // =====================================================

  login(credentials: {
    email: string;
    password: string;
  }): Observable<any> {
    return this.http.post(
      `${this.baseUrl}/login`,
      credentials
    );
  }

  // =====================================================
  // SESSION
  // =====================================================

  setSession(user: AuthUser): void {
    if (!this.isBrowser) return;

    try {
      localStorage.setItem(
        this.userKey,
        JSON.stringify(user)
      );

      localStorage.setItem(
        this.tokenKey,
        user.token || ''
      );

      this.userSubject.next(user);

    } catch (error) {
      console.error(
        'Unable to store authentication session:',
        error
      );
    }
  }

  // =====================================================
  // CURRENT USER
  // =====================================================

  getCurrentUser(): AuthUser | null {
    return this.getStoredUser();
  }

  private getStoredUser(): AuthUser | null {
    if (!this.isBrowser) return null;

    try {
      const data = localStorage.getItem(this.userKey);

      return data
        ? JSON.parse(data) as AuthUser
        : null;

    } catch (error) {
      console.error(
        'Unable to read stored user:',
        error
      );

      return null;
    }
  }

  // =====================================================
  // PROFILE IMAGE UPLOAD
  // =====================================================

  uploadProfileImage(file: File): Observable<any> {

    const formData = new FormData();

    formData.append('image', file);

    const headers = new HttpHeaders({
      Authorization: `Bearer ${this.getToken()}`
    });

    return this.http.post(
      `${this.baseUrl}/profile-image`,
      formData,
      { headers }
    );
  }

  updateProfileImage(imageUrl: string): void {

    if (!this.isBrowser) return;

    const currentUser = this.getCurrentUser();

    if (!currentUser) return;

    const updatedUser: AuthUser = {
      ...currentUser,
      userImageUrl: imageUrl,
      imageUrl
    };

    try {

      localStorage.setItem(
        this.userKey,
        JSON.stringify(updatedUser)
      );

      this.userSubject.next(updatedUser);

    } catch (error) {

      console.error(
        'Unable to update stored profile image:',
        error
      );
    }
  }

  // =====================================================
  // ROLE
  // =====================================================

  getRole(): string {
    return this.getCurrentUser()?.role || '';
  }

  // =====================================================
  // TOKEN
  // =====================================================

  getToken(): string {

    if (!this.isBrowser) return '';

    try {
      return localStorage.getItem(this.tokenKey) || '';
    } catch {
      return '';
    }
  }

  isLoggedIn(): boolean {
    return !!this.getToken();
  }

  // =====================================================
  // LOGOUT
  // =====================================================

  logout(): void {

    if (this.isBrowser) {
      localStorage.removeItem(this.userKey);
      localStorage.removeItem(this.tokenKey);
    }

    this.userSubject.next(null);

    this.router.navigate(['/login']);
  }

  // =====================================================
  // COMPATIBILITY HELPERS
  // =====================================================

  getUser(): AuthUser | null {
    return this.getCurrentUser();
  }

  getNationalId(): string {
    return this.getCurrentUser()?.nationalId || '';
  }

  getUsername(): string {
    return this.getCurrentUser()?.name || '';
  }

  // =====================================================
  // OTP
  // =====================================================

  verifyOtp(
    email: string,
    otp: string
  ): Observable<any> {

    return this.http.post(
      `${this.baseUrl}/verify-otp`,
      { email, otp }
    );
  }

  sendOtp(
    phoneNumber: string,
    email: string
  ): Observable<any> {

    return this.http.post(
      `${this.baseUrl}/send-otp`,
      { phoneNumber, email }
    );
  }

  // =====================================================
  // APPLICANT REGISTRATION
  // =====================================================

  register(payload: {
    name: string;
    email: string;
    nationalId: string;
    phoneNumber: string;
    password: string;
  }): Observable<any> {

    return this.http.post(
      `${this.baseUrl}/register`,
      payload
    );
  }

  // =====================================================
  // LOGGED-IN USER
  // =====================================================

  getLoggedInUser(): Observable<AuthUser> {

    return this.http.get<AuthUser>(
      `${this.baseUrl}/me`,
      {
        headers: {
          Authorization: `Bearer ${this.getToken()}`
        }
      }
    ).pipe(
      tap((user: AuthUser) => {

        if (user) {
          this.updateCurrentUser(user);
        }

      })
    );
  }

  // =====================================================
  // UPDATE CURRENT USER CACHE
  // =====================================================

  updateCurrentUser(
    userData: Partial<AuthUser>
  ): void {

    if (!this.isBrowser || !userData) return;

    const currentUser = this.getCurrentUser();

    const updatedUser: AuthUser = {
      ...(currentUser || {} as AuthUser),
      ...userData,
      token: currentUser?.token || this.getToken()
    } as AuthUser;

    try {

      localStorage.setItem(
        this.userKey,
        JSON.stringify(updatedUser)
      );

      this.userSubject.next(updatedUser);

    } catch (error) {

      console.error(
        'Unable to update current user:',
        error
      );
    }
  }

  // =====================================================
  // USER RESOLUTION
  // =====================================================

  resolveCurrentUser(): AuthUser | null {

    const cached = this.userSubject.value;

    if (cached) return cached;

    const stored = this.getStoredUser();

    if (stored) {

      this.userSubject.next(stored);

      return stored;
    }

    return null;
  }

  // =====================================================
  // PASSWORD RESET USING NATIONAL ID
  // =====================================================

  resetPassword(
    data: PasswordResetRequest
  ): Observable<any> {

    const payload: PasswordResetRequest = {
      email: data.email.trim().toLowerCase(),
      nationalId: data.nationalId.trim(),
      newPassword: data.newPassword
    };

    return this.http.post(
      `${this.baseUrl}/forgot-password`,
      payload
    );
  }

  // =====================================================
  // NATIONAL IDENTITY VERIFICATION
  // =====================================================

  verifyNationalId(
    email: string,
    nationalId: string
  ): Observable<any> {

    return this.http.post(
      `${this.baseUrl}/verify-national-id`,
      {
        email: email.trim().toLowerCase(),
        nationalId: nationalId.trim()
      }
    );
  }

  // Backward compatibility for existing components
  // that still call verifyAccount().

  verifyAccount(
    email: string,
    nationalId: string
  ): Observable<any> {

    return this.verifyNationalId(
      email,
      nationalId
    );
  }

  // =====================================================
  // CHANGE PASSWORD — AUTHENTICATED USER
  // =====================================================

  changePassword(
    data: ChangePasswordRequest
  ): Observable<any> {

    const headers = new HttpHeaders({
      Authorization: `Bearer ${this.getToken()}`
    });

    return this.http.put(
      `${this.baseUrl}/change-password`,
      {
        currentPassword: data.currentPassword,
        newPassword: data.newPassword
      },
      { headers }
    );
  }

  // =====================================================
  // STAFF INVITATION
  // =====================================================

  validateStaffInvitation(
    token: string
  ): Observable<any> {

    return this.http.get(
      `${this.baseUrl}/invitations/validate`,
      { params: { token } }
    );
  }

  completeStaffInvitation(
    token: string,
    password: string
  ): Observable<any> {

    return this.http.post(
      `${this.baseUrl}/invitations/complete`,
      {
        token,
        password,
        newPassword: password,
        confirmPassword: password
      }
    );
  }
}
