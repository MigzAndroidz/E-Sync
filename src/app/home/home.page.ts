import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import {
  ReactiveFormsModule,
  FormBuilder,
  FormGroup,
  Validators
} from '@angular/forms';
import {
  IonContent,
  IonIcon,
  IonInput,
  IonSpinner,
  LoadingController,
  ToastController,
  ViewWillLeave
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  eyeOutline,
  eyeOffOutline,
  personOutline,
  lockClosedOutline,
  mailOutline,
  cardOutline,
  schoolOutline,
  shieldCheckmarkOutline,
  arrowBackOutline,
  logInOutline,
  personAddOutline,
  sparklesOutline,
  logOutOutline
} from 'ionicons/icons';
import { AuthService, SafeUser } from '../services/auth';
import { environment } from '../../environments/environment';

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    IonContent,
    IonIcon,
    IonInput,
    IonSpinner
  ]
})
export class HomePage implements OnInit, ViewWillLeave {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private router = inject(Router);
  private loadingCtrl = inject(LoadingController);
  private toastCtrl = inject(ToastController);
  private cdr = inject(ChangeDetectorRef);

  authMode: 'login' | 'register' = 'login';
  readonly isDevMode = !environment.production;

  loginForm!: FormGroup;
  signUpForm!: FormGroup;

  showLoginPassword = false;
  showSignUpPassword = false;

  isLoading = false;
  loginSubmitted = false;
  signUpSubmitted = false;

  currentUser: SafeUser | null = null;

  constructor() {
    addIcons({
      eyeOutline,
      eyeOffOutline,
      personOutline,
      lockClosedOutline,
      mailOutline,
      cardOutline,
      schoolOutline,
      shieldCheckmarkOutline,
      arrowBackOutline,
      logInOutline,
      personAddOutline,
      sparklesOutline,
      logOutOutline
    });
  }

  ngOnInit(): void {
    this.initForms();
    this.authService.restoreSession();
    this.subscribeToSession();
  }

  ionViewWillLeave(): void {
    (document.activeElement as HTMLElement)?.blur();
  }

  private initForms(): void {
    this.loginForm = this.fb.group({
      identifier: ['', [Validators.required]],
      password: ['', [Validators.required, Validators.minLength(6)]]
    });

    this.signUpForm = this.fb.group({
      firstName: ['', [Validators.required, Validators.minLength(2)]],
      lastName: ['', [Validators.required, Validators.minLength(2)]],
      studentNumber: ['', [Validators.required]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]]
    });
  }

  private subscribeToSession(): void {
    this.authService.currentUser$.subscribe((user) => {
      this.currentUser = user;
      this.cdr.markForCheck();
    });
  }

  setAuthMode(mode: 'login' | 'register'): void {
    this.authMode = mode;
    this.loginSubmitted = false;
    this.signUpSubmitted = false;
  }

  toggleLoginPassword(): void {
    this.showLoginPassword = !this.showLoginPassword;
  }

  toggleSignUpPassword(): void {
    this.showSignUpPassword = !this.showSignUpPassword;
  }

  isFieldInvalid(form: FormGroup, fieldName: string, isSubmitted: boolean): boolean {
    const control = form.get(fieldName);
    if (!control) return false;
    return control.invalid && (control.dirty || control.touched || isSubmitted);
  }

  /**
   * Unified authentication: AuthService resolves role automatically
   */
  async onLogin(): Promise<void> {
    this.loginSubmitted = true;

    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      await this.showWarningToast('Please enter your Student ID / Email and password.');
      return;
    }

    const { identifier, password } = this.loginForm.value;

    const loading = await this.loadingCtrl.create({
      message: 'Signing into E-Sync...',
      spinner: 'crescent'
    });
    await loading.present();
    this.isLoading = true;

    this.authService.login({ identifier, password }).subscribe({
      next: async (res) => {
        this.isLoading = false;
        await loading.dismiss();
        await this.showSuccessToast(res.message);

        this.loginSubmitted = false;
        this.loginForm.reset();

        (document.activeElement as HTMLElement)?.blur();
        const target =
          res.user.role === 'admin' ? '/admin-dashboard' : '/student-dashboard';
        await this.router.navigateByUrl(target);
      },
      error: async (err) => {
        this.isLoading = false;
        await loading.dismiss();
        await this.showErrorToast(
          err.message || 'Authentication failed. Please check credentials.'
        );
      }
    });
  }

  /**
   * Register new student participant
   */
  async onSignUp(): Promise<void> {
    this.signUpSubmitted = true;

    if (this.signUpForm.invalid) {
      this.signUpForm.markAllAsTouched();
      await this.showWarningToast('Please complete all fields with valid information.');
      return;
    }

    const { firstName, lastName, studentNumber, email, password } =
      this.signUpForm.value;

    const loading = await this.loadingCtrl.create({
      message: 'Registering participant for ITlympics...',
      spinner: 'crescent'
    });
    await loading.present();
    this.isLoading = true;

    this.authService
      .register({
        firstName,
        lastName,
        studentNumber,
        email,
        password,
        role: 'student'
      })
      .subscribe({
        next: async (res) => {
          this.isLoading = false;
          await loading.dismiss();
          await this.showSuccessToast(res.message);

          this.signUpForm.reset();
          this.signUpSubmitted = false;
          this.loginForm.patchValue({ identifier: studentNumber || email });
          this.authMode = 'login';
        },
        error: async (err) => {
          this.isLoading = false;
          await loading.dismiss();
          await this.showErrorToast(
            err.message || 'Registration failed. Please try again.'
          );
        }
      });
  }

  /**
   * 1-Click quick fill helpers for testing
   */
  fillSampleStudent(): void {
    this.authMode = 'login';
    this.loginForm.patchValue({
      identifier: '20-1234',
      password: '01/01/2005'
    });
    this.showSuccessToast('Prefilled Student: 20-1234 / 01/01/2005');
  }

  fillSampleAdmin(): void {
    this.authMode = 'login';
    this.loginForm.patchValue({
      identifier: 'admin@vits.edu.ph',
      password: 'admin123'
    });
    this.showSuccessToast('Prefilled Admin: admin@vits.edu.ph / admin123');
  }

  onLogoError(event: Event): void {
    const target = event.target as HTMLImageElement | null;
    if (target) {
      target.src = 'assets/logo.png';
    }
  }

  async onLogout(): Promise<void> {
    this.authService.logout().subscribe(async (res) => {
      await this.showWarningToast(res.message);
    });
  }

  async goToDashboard(): Promise<void> {
    (document.activeElement as HTMLElement)?.blur();
    const target =
      this.currentUser?.role === 'admin' ? '/admin-dashboard' : '/student-dashboard';
    await this.router.navigateByUrl(target);
  }

  private async showToast(
    message: string,
    color: 'success' | 'warning' | 'danger'
  ): Promise<void> {
    const toast = await this.toastCtrl.create({
      message,
      duration: 2500,
      position: 'top',
      color,
      buttons: [{ text: '✕', role: 'cancel' }]
    });
    await toast.present();
  }

  async showSuccessToast(msg: string): Promise<void> {
    return this.showToast(msg, 'success');
  }

  async showWarningToast(msg: string): Promise<void> {
    return this.showToast(msg, 'warning');
  }

  async showErrorToast(msg: string): Promise<void> {
    return this.showToast(msg, 'danger');
  }
}
