
import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { HttpClient, HttpHeaders, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable, tap, catchError, throwError } from 'rxjs';
import { isPlatformBrowser } from '@angular/common';
import { environment } from '../../environments/environment';

// =====================================================
// AUTHENTICATED USER MODEL
// =====================================================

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

// =====================================================
// API ERROR RESPONSE
// Matches GlobalExceptionHandler.ApiErrorResponse
// =====================================================

export interface ApiErrorResponse {
  timestamp?: string;
  status?: number;
  error?: string;
  message?: string;
  fieldErrors?: Record<string, string>;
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

@Injectable({
  providedIn: 'root'
})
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
  // CENTRALIZED HTTP ERROR HANDLING
  //
  // Preserves meaningful messages returned by the backend.
  // Does not replace backend authentication errors with
  // generic frontend messages.
  // =====================================================

  private handleApiError(error: HttpErrorResponse): Observable<never> {

    let message = 'An unexpected error occurred. Please try again later.';

    const backendError = error.error as ApiErrorResponse | string | null;

    if (typeof backendError === 'string' && backendError.trim()) {

      message = backendError;

    } else if (
      backendError &&
      typeof backendError === 'object' &&
      backendError.message
    ) {

      message = backendError.message;

    } else {

      switch (error.status) {

        case 0:
          message = 'Unable to connect to CrediCore. Please check your internet connection and try again.';
          break;

        case 400:
          message = 'The submitted information is invalid. Please check your details and try again.';
          break;

        case 401:
          message = 'We can\'t recognise your login credentials. Please check your email and password, then try again. If you continue experiencing difficulties, please contact the administrator for technical support.';
          break;

        case 403:
          message = 'You do not have permission to perform this action.';
          break;

        case 404:
          message = 'The requested resource could not be found.';
          break;

        case 409:
          message = 'The request could not be completed because some information conflicts with an existing record.';
          break;

        case 413:
          message = 'The uploaded file exceeds the maximum permitted size.';
          break;

        case 500:
          message = 'An unexpected server error occurred. Please try again later.';
          break;

        case 503:
          message = 'CrediCore is temporarily unavailable. Please try again shortly.';
          break;

        default:
          message = error.message || message;
          break;
      }
    }

    // Return a new error while preserving the original HTTP response.
    const enhancedError = {
      ...error,
      message,
      userMessage: message,
      status: error.status,
      backendResponse: backendError
    };

    return throwError(() => enhancedError);
  }

  // =====================================================
  // LOGIN
  // =====================================================

  login(credentials: {
    email: string;
    password: string;
  }): Observable<any> {

    const payload = {
      email: credentials.email?.trim().toLowerCase() || '',
      password: credentials.password || ''
    };

    return this.http.post(
      `${this.baseUrl}/login`,
      payload
    ).pipe(
      catchError((error: HttpErrorResponse) =>
        this.handleApiError(error)
      )
    );
  }

  // =====================================================
  // SESSION
  // =====================================================

  setSession(user: AuthUser): void {

    if (!this.isBrowser || !user) return;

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
    ).pipe(
      catchError((error: HttpErrorResponse) =>
        this.handleApiError(error)
      )
    );
  }

  // =====================================================
  // UPDATE PROFILE IMAGE
  // =====================================================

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

  // =====================================================
  // AUTHENTICATION STATUS
  // =====================================================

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
  // OTP VERIFICATION
  // =====================================================

  verifyOtp(
    email: string,
    otp: string
  ): Observable<any> {

    return this.http.post(
      `${this.baseUrl}/verify-otp`,
      { email, otp }
    ).pipe(
      catchError((error: HttpErrorResponse) =>
        this.handleApiError(error)
      )
    );
  }

  // =====================================================
  // SEND OTP
  // =====================================================

  sendOtp(
    phoneNumber: string,
    email: string
  ): Observable<any> {

    return this.http.post(
      `${this.baseUrl}/send-otp`,
      { phoneNumber, email }
    ).pipe(
      catchError((error: HttpErrorResponse) =>
        this.handleApiError(error)
      )
    );
  }

  // =====================================================
  // PUBLIC TENANT AGENT REGISTRATION
  // Backend determines the role.
  // =====================================================

  register(payload: {
    name: string;
    email: string;
    nationalId: string;
    phoneNumber: string;
    password: string;
  }): Observable<any> {

    const registrationPayload = {
      name: payload.name?.trim(),
      email: payload.email?.trim().toLowerCase(),
      nationalId: payload.nationalId?.trim(),
      phoneNumber: payload.phoneNumber?.trim(),
      password: payload.password
    };

    return this.http.post(
      `${this.baseUrl}/register`,
      registrationPayload
    ).pipe(
      catchError((error: HttpErrorResponse) =>
        this.handleApiError(error)
      )
    );
  }

  // =====================================================
  // LOGGED-IN USER
  // =====================================================

  getLoggedInUser(): Observable<AuthUser> {

    const headers = new HttpHeaders({
      Authorization: `Bearer ${this.getToken()}`
    });

    return this.http.get<AuthUser>(
      `${this.baseUrl}/me`,
      { headers }
    ).pipe(

      tap((user: AuthUser) => {

        if (user) {
          this.updateCurrentUser(user);
        }

      }),

      catchError((error: HttpErrorResponse) =>
        this.handleApiError(error)
      )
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
    ).pipe(
      catchError((error: HttpErrorResponse) =>
        this.handleApiError(error)
      )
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
    ).pipe(
      catchError((error: HttpErrorResponse) =>
        this.handleApiError(error)
      )
    );
  }

  // =====================================================
  // BACKWARD COMPATIBILITY
  // =====================================================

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
    ).pipe(
      catchError((error: HttpErrorResponse) =>
        this.handleApiError(error)
      )
    );
  }

  // =====================================================
  // STAFF INVITATION VALIDATION
  // =====================================================

  validateStaffInvitation(
    token: string
  ): Observable<any> {

    const params = new HttpParams().set('token', token);

    return this.http.get(
      `${this.baseUrl}/invitations/validate`,
      { params }
    ).pipe(
      catchError((error: HttpErrorResponse) =>
        this.handleApiError(error)
      )
    );
  }

  // =====================================================
  // COMPLETE STAFF INVITATION
  // =====================================================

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
    ).pipe(
      catchError((error: HttpErrorResponse) =>
        this.handleApiError(error)
      )
    );
  }

}
