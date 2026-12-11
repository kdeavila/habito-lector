import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  type AbstractControl,
  FormBuilder,
  type FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthRequestError, AuthService } from '../../auth/auth.service';

type AccessMode = 'entrar' | 'crear';

function safeReturnUrl(value: string | null): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return '/inicio';
  }

  try {
    const base = 'https://habito-lector.invalid';
    const url = new URL(value, base);
    if (url.origin !== base) return '/inicio';
    if (url.pathname === '/acceso') return '/inicio';
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return '/inicio';
  }
}

function messageFor(error: unknown): string {
  const code = error instanceof AuthRequestError ? error.code : 'auth_error';

  switch (code) {
    case 'invalid_credentials':
      return 'El correo o la contraseña no coinciden.';
    case 'email_taken':
      return 'Ese correo ya tiene una cuenta. Entra con él o usa otro.';
    case 'invalid_input':
      return 'Revisa los datos e inténtalo de nuevo.';
    case 'forbidden':
      return 'Este correo no está autorizado para entrar.';
    case 'rate_limited':
      return 'Demasiados intentos. Espera un momento y vuelve a probar.';
    case 'network':
    case 'upstream_unavailable':
      return 'No pudimos conectar con el servicio. Inténtalo de nuevo.';
    default:
      return 'No pudimos completar la operación. Inténtalo de nuevo.';
  }
}

@Component({
  selector: 'app-acceso',
  imports: [ReactiveFormsModule],
  templateUrl: './acceso.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccesoPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly injector = inject(Injector);

  protected readonly mode = signal<AccessMode>(
    this.route.snapshot.queryParamMap.get('modo') === 'crear' ? 'crear' : 'entrar',
  );
  protected readonly submitting = signal(false);
  protected readonly submitted = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  private readonly returnUrl = safeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl'));
  private readonly titleRef = viewChild<ElementRef<HTMLHeadingElement>>('pageTitle');

  protected readonly title = computed(() =>
    this.mode() === 'entrar' ? 'Vuelve a tu biblioteca.' : 'Crea tu cuenta.',
  );

  protected readonly lead = computed(() =>
    this.mode() === 'entrar'
      ? 'Entra para continuar con tu lectura.'
      : 'Solo necesitas tu nombre, correo y contraseña.',
  );

  protected readonly noticeMessage = computed(() => {
    switch (this.auth.notice()) {
      case 'expired':
        return 'Tu sesión venció. Vuelve a entrar.';
      case 'signed-out':
        return 'Sesión cerrada.';
      default:
        return null;
    }
  });

  protected readonly signInForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  protected readonly signUpForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(80)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  protected isInvalid(control: AbstractControl): boolean {
    return control.invalid && (control.touched || this.submitted());
  }

  protected submitSignIn(): void {
    if (this.submitting()) return;

    this.submitted.set(true);
    this.errorMessage.set(null);
    this.auth.clearNotice();

    if (this.signInForm.invalid) {
      this.signInForm.markAllAsTouched();
      this.focusFirstInvalid(this.signInForm, 'signin');
      return;
    }

    const { email, password } = this.signInForm.getRawValue();
    this.submitting.set(true);

    this.auth
      .signIn({ email: email.trim(), password })
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: () => {
          void this.router.navigateByUrl(this.returnUrl);
        },
        error: (error: unknown) => {
          this.errorMessage.set(messageFor(error));
        },
      });
  }

  protected submitSignUp(): void {
    if (this.submitting()) return;

    this.submitted.set(true);
    this.errorMessage.set(null);
    this.auth.clearNotice();

    if (this.signUpForm.invalid) {
      this.signUpForm.markAllAsTouched();
      this.focusFirstInvalid(this.signUpForm, 'signup');
      return;
    }

    const { name, email, password } = this.signUpForm.getRawValue();
    this.submitting.set(true);

    this.auth
      .signUp({ name: name.trim(), email: email.trim(), password })
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: () => {
          void this.router.navigateByUrl(this.returnUrl);
        },
        error: (error: unknown) => {
          this.errorMessage.set(messageFor(error));
        },
      });
  }

  private focusFirstInvalid(form: FormGroup, prefix: string): void {
    const first = Object.entries(form.controls).find(([, control]) => control.invalid)?.[0];

    if (first) {
      document.getElementById(`${prefix}-${first}`)?.focus();
    }
  }

  protected switchMode(next: AccessMode): void {
    if (this.mode() === next) return;

    const email =
      this.mode() === 'entrar'
        ? this.signInForm.controls.email.value
        : this.signUpForm.controls.email.value;

    this.mode.set(next);
    this.submitted.set(false);
    this.errorMessage.set(null);
    this.auth.clearNotice();

    if (email) {
      const target = next === 'entrar' ? this.signInForm : this.signUpForm;
      target.controls.email.setValue(email);
    }

    afterNextRender(
      () => {
        this.titleRef()?.nativeElement.focus();
      },
      { injector: this.injector },
    );
  }
}
