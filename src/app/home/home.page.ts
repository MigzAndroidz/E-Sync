import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { UpperCasePipe } from '@angular/common';
import { Router } from '@angular/router';
import { FormGroup, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { IonContent, IonIcon, IonInput, IonSpinner, ViewWillLeave } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline,
  cardOutline,
  eyeOffOutline,
  eyeOutline,
  lockClosedOutline,
  logInOutline,
  logOutOutline,
  mailOutline,
  personAddOutline,
  personOutline,
  schoolOutline,
  shieldCheckmarkOutline
} from 'ionicons/icons';
import { AuthService } from '../core/services/auth.service';
import { FeedbackService } from '../core/services/feedback.service';

/** Student numbers look like 20-1234 (2-digit year, dash, 4-6 digits). */
export const STUDENT_NUMBER_PATTERN = /^\d{2}-\d{4,6}$/;
export const MIN_PASSWORD_LENGTH = 8;

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UpperCasePipe, ReactiveFormsModule, IonContent, IonIcon, IonInput, IonSpinner]
})
export class HomePage implements ViewWillLeave {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly feedback = inject(FeedbackService);

  readonly minPasswordLength = MIN_PASSWORD_LENGTH;
  readonly currentUser = this.auth.user;
  readonly authMode = signal<'login' | 'register'>('login');
  readonly isLoading = signal(false);
  readonly showLoginPassword = signal(false);
  readonly showSignUpPassword = signal(false);
  readonly loginSubmitted = signal(false);
  readonly signUpSubmitted = signal(false);

  readonly loginForm = this.fb.group({
    identifier: ['', [Validators.required]],
    password: ['', [Validators.required]]
  });

  readonly signUpForm = this.fb.group({
    firstName: ['', [Validators.required, Validators.minLength(2)]],
    lastName: ['', [Validators.required, Validators.minLength(2)]],
    studentNumber: ['', [Validators.required, Validators.pattern(STUDENT_NUMBER_PATTERN)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(MIN_PASSWORD_LENGTH)]]
  });

  constructor() {
    addIcons({
      arrowBackOutline,
      cardOutline,
      eyeOffOutline,
      eyeOutline,
      lockClosedOutline,
      logInOutline,
      logOutOutline,
      mailOutline,
      personAddOutline,
      personOutline,
      schoolOutline,
      shieldCheckmarkOutline
    });
  }

  ionViewWillLeave(): void {
    (document.activeElement as HTMLElement | null)?.blur();
  }

  setAuthMode(mode: 'login' | 'register'): void {
    this.authMode.set(mode);
    this.loginSubmitted.set(false);
    this.signUpSubmitted.set(false);
  }

  isFieldInvalid(form: FormGroup, fieldName: string, isSubmitted: boolean): boolean {
    const control = form.get(fieldName);
    if (!control) return false;
    return control.invalid && (control.dirty || control.touched || isSubmitted);
  }

  async onLogin(): Promise<void> {
    this.loginSubmitted.set(true);
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }
    const { identifier, password } = this.loginForm.getRawValue();
    this.isLoading.set(true);
    try {
      const user = await this.auth.signIn(identifier, password);
      await this.feedback.toast(`Welcome back, ${user.firstName}!`);
      this.loginForm.reset();
      this.loginSubmitted.set(false);
      (document.activeElement as HTMLElement | null)?.blur();
      await this.router.navigateByUrl(this.auth.homeRouteFor(user));
    } catch (err) {
      await this.feedback.error(err, 'Sign-in failed. Please check your credentials.');
    } finally {
      this.isLoading.set(false);
    }
  }

  async onSignUp(): Promise<void> {
    this.signUpSubmitted.set(true);
    if (this.signUpForm.invalid) {
      this.signUpForm.markAllAsTouched();
      return;
    }
    const data = this.signUpForm.getRawValue();
    this.isLoading.set(true);
    try {
      const user = await this.auth.register(data);
      await this.feedback.toast(`Registration successful! Welcome to E-Sync, ${user.firstName}.`);
      this.signUpForm.reset();
      this.signUpSubmitted.set(false);
      await this.router.navigateByUrl(this.auth.homeRouteFor(user));
    } catch (err) {
      await this.feedback.error(err, 'Registration failed. Please try again.');
    } finally {
      this.isLoading.set(false);
    }
  }

  async onForgotPassword(): Promise<void> {
    const identifier = this.loginForm.controls.identifier.value.trim();
    if (!identifier) {
      this.loginForm.controls.identifier.markAsTouched();
      await this.feedback.toast('Enter your email or Student ID first, then tap "Forgot password".', 'warning');
      return;
    }
    await this.feedback.run(
      () => this.auth.sendPasswordReset(identifier),
      'If an account exists for that ID, a password reset email is on its way.'
    );
  }

  onLogoError(event: Event): void {
    const target = event.target as HTMLImageElement | null;
    if (target && !target.src.endsWith('assets/logo.png')) target.src = 'assets/logo.png';
  }

  async onLogout(): Promise<void> {
    await this.feedback.run(() => this.auth.signOut(), 'You have signed out of E-Sync.');
  }

  async goToDashboard(): Promise<void> {
    (document.activeElement as HTMLElement | null)?.blur();
    await this.router.navigateByUrl(this.auth.homeRouteFor(this.currentUser()));
  }
}
