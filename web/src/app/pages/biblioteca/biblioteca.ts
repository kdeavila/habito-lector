import { PageHeader } from '../../ui/page-header/page-header';
import { FormError } from '../../ui/form-error/form-error';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize, Subject, debounceTime, distinctUntilChanged, takeUntil } from 'rxjs';
import { RegistroLecturaService } from '../../core/registro-lectura.service';
import { ParejaService } from '../../core/pareja.service';
import { BookCover } from '../../ui/book-cover/book-cover';
import { ConfirmDialog } from '../../ui/confirm-dialog/confirm-dialog';
import { Drawer } from '../../ui/drawer/drawer';
import { Book, BookInput, BookStatus, BooksService, ReadingAction } from './books.service';

type Filter = 'todos' | 'leyendo' | 'por_leer' | 'terminado' | 'otros';
@Component({
  selector: 'app-biblioteca',
  imports: [FormsModule, BookCover, Drawer, ConfirmDialog, FormError, PageHeader],
  templateUrl: './biblioteca.html',
  styleUrl: './biblioteca.css',
})
export class Biblioteca implements OnDestroy {
  readonly pareja = inject(ParejaService);
  readonly registro = inject(RegistroLecturaService);
  private version = 0;
  private readonly api = inject(BooksService);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly searchChanges = new Subject<string>();
  private readonly destroyed = new Subject<void>();
  private requestId = 0;
  readonly libros = signal<Book[]>([]);
  readonly cargando = signal(true);
  readonly cargaCompletada = signal(false);
  readonly errorLista = signal('');
  readonly archivados = signal(false);
  readonly filtro = signal<Filter>('todos');
  readonly busqueda = signal('');
  readonly menu = signal<string | null>(null);
  readonly drawer = signal(false);
  readonly confirmarDescarte = signal(false);
  readonly confirmarArchivo = signal<Book | null>(null);
  readonly guardando = signal(false);
  readonly errorFormulario = signal('');
  readonly errorAccion = signal('');
  readonly editando = signal<Book | null>(null);
  readonly detalles = signal(false);
  readonly accionPendiente = signal(false);
  titulo = '';
  autor = '';
  portada = '';
  paginas = '';
  private original = '';
  readonly filtros: { id: Filter; label: string }[] = [
    { id: 'todos', label: 'Todos' },
    { id: 'leyendo', label: 'Leyendo' },
    { id: 'por_leer', label: 'Por leer' },
    { id: 'terminado', label: 'Terminados' },
    { id: 'otros', label: 'Otros' },
  ];
  readonly labels: Record<BookStatus, string> = {
    por_leer: 'Por leer',
    leyendo: 'Leyendo',
    en_pausa: 'En pausa',
    abandonado: 'Abandonado',
    terminado: 'Terminado',
  };
  readonly visibles = computed(() =>
    this.libros()
      .filter((libro) => Boolean(libro.archivedAt) === this.archivados())
      .filter(
        (libro) =>
          this.filtro() === 'todos' ||
          (this.filtro() === 'otros'
            ? ['en_pausa', 'abandonado'].includes(libro.reading.status)
            : libro.reading.status === this.filtro()),
      ),
  );
  constructor() {
    this.pareja
      .consultar()
      .pipe(takeUntil(this.destroyed))
      .subscribe({ error: () => undefined });
    effect(() => {
      const version = this.registro.ultimoRegistro();
      if (version !== this.version) {
        this.version = version;
        this.cargar();
      }
    });
    this.searchChanges
      .pipe(debounceTime(250), distinctUntilChanged(), takeUntil(this.destroyed))
      .subscribe(() => this.cargar());
    this.cargar();
  }
  ngOnDestroy(): void {
    this.destroyed.next();
    this.destroyed.complete();
  }
  cargar(): void {
    const id = ++this.requestId;
    this.cargando.set(true);
    this.errorLista.set('');
    this.api
      .listar(this.busqueda().trim(), this.archivados())
      .pipe(takeUntil(this.destroyed))
      .subscribe({
        next: ({ books }) => {
          if (id !== this.requestId) return;
          this.libros.set(books);
          this.cargaCompletada.set(true);
          this.cargando.set(false);
        },
        error: () => {
          if (id !== this.requestId) return;
          this.errorLista.set('No se pudo cargar la biblioteca. Inténtalo de nuevo.');
          this.cargando.set(false);
        },
      });
  }
  buscar(value: string): void {
    this.busqueda.set(value);
    this.searchChanges.next(value);
  }
  cambiarVista(): void {
    this.archivados.update((v) => !v);
    this.filtro.set('todos');
    this.menu.set(null);
    this.cargar();
  }
  acciones(status: BookStatus): { action: ReadingAction; label: string }[] {
    switch (status) {
      case 'por_leer':
        return [{ action: 'start', label: 'Comenzar' }];
      case 'leyendo':
        return [
          { action: 'pause', label: 'Pausar' },
          { action: 'abandon', label: 'Abandonar' },
          { action: 'finish', label: 'Marcar como terminado' },
        ];
      case 'en_pausa':
        return [
          { action: 'resume', label: 'Retomar' },
          { action: 'abandon', label: 'Abandonar' },
          { action: 'finish', label: 'Marcar como terminado' },
        ];
      case 'abandonado':
        return [{ action: 'resume', label: 'Retomar' }];
      default:
        return [];
    }
  }
  abrirMenu(book: Book): void {
    this.errorAccion.set('');
    this.menu.update((id) => (id === book.id ? null : book.id));
  }
  cerrarMenu(foco = true): void {
    const id = this.menu();
    this.menu.set(null);
    if (foco && id)
      this.host.nativeElement.querySelector<HTMLButtonElement>(`[data-book-menu="${id}"]`)?.focus();
  }
  @HostListener('document:click', ['$event']) clickFuera(event: MouseEvent): void {
    if (this.menu() && event.target instanceof Element && !event.target.closest('.book-actions'))
      this.cerrarMenu(false);
  }
  menuKey(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.cerrarMenu();
      return;
    }
    if (!this.menu() || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const menu = event.currentTarget as HTMLElement;
    const botones = Array.from(
      menu.querySelectorAll<HTMLButtonElement>('.book-menu button:not([disabled])'),
    );
    let i = botones.indexOf(document.activeElement as HTMLButtonElement);
    i =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? botones.length - 1
          : event.key === 'ArrowDown'
            ? (i + 1) % botones.length
            : (i - 1 + botones.length) % botones.length;
    botones[i]?.focus();
  }
  mostrarFormulario(book?: Book): void {
    this.cerrarMenu();
    this.editando.set(book ?? null);
    this.titulo = book?.title ?? '';
    this.autor = book?.author ?? '';
    this.portada = book?.coverUrl ?? '';
    this.paginas = book?.totalPages?.toString() ?? '';
    this.original = this.valores();
    this.errorFormulario.set('');
    this.detalles.set(!!(this.portada || this.paginas));
    this.drawer.set(true);
  }
  private valores(): string {
    return JSON.stringify([this.titulo, this.autor, this.portada, this.paginas]);
  }
  pedirCierre(): void {
    if (this.guardando()) return;
    if (this.valores() !== this.original) this.confirmarDescarte.set(true);
    else this.drawer.set(false);
  }
  descartar(): void {
    this.confirmarDescarte.set(false);
    this.drawer.set(false);
  }
  guardar(): void {
    if (this.guardando()) return;
    const title = this.titulo.trim(),
      author = this.autor.trim(),
      url = this.portada.trim(),
      pages = this.paginas.trim();
    if (!title || !author) {
      this.errorFormulario.set('Completa el título y el autor.');
      return;
    }
    if (url) {
      try {
        const u = new URL(url);
        if (!['http:', 'https:'].includes(u.protocol)) throw Error();
      } catch {
        this.errorFormulario.set('La portada debe ser un enlace http o https válido.');
        return;
      }
    }
    if (pages && (!/^\d+$/.test(pages) || Number(pages) < 1 || Number(pages) > 2147483647)) {
      this.errorFormulario.set('El total de páginas debe ser un entero mayor que 0.');
      return;
    }
    const input: BookInput = {
      title,
      author,
      coverUrl: url || null,
      totalPages: pages ? Number(pages) : null,
    };
    this.errorFormulario.set('');
    this.guardando.set(true);
    this.api
      .guardar(input, this.editando()?.id)
      .pipe(
        finalize(() => this.guardando.set(false)),
        takeUntil(this.destroyed),
      )
      .subscribe({
        next: () => {
          this.drawer.set(false);
          this.cargar();
        },
        error: (e: unknown) => this.errorFormulario.set(this.mensaje(e)),
      });
  }
  cambiarEstado(book: Book, action: ReadingAction): void {
    this.cerrarMenu();
    this.operar(this.api.estado(book.id, action));
  }
  restaurar(book: Book): void {
    this.cerrarMenu();
    this.operar(this.api.restaurar(book.id));
  }
  private operar(request: ReturnType<BooksService['estado']>): void {
    if (this.accionPendiente()) return;
    this.accionPendiente.set(true);
    this.errorAccion.set('');
    request
      .pipe(
        finalize(() => this.accionPendiente.set(false)),
        takeUntil(this.destroyed),
      )
      .subscribe({
        next: () => this.cargar(),
        error: (e: unknown) => this.errorAccion.set(this.mensaje(e)),
      });
  }
  pedirArchivo(book: Book): void {
    this.cerrarMenu();
    this.errorAccion.set('');
    this.confirmarArchivo.set(book);
  }
  archivar(): void {
    const book = this.confirmarArchivo();
    if (!book || this.accionPendiente()) return;
    this.accionPendiente.set(true);
    this.errorAccion.set('');
    this.api
      .archivar(book.id)
      .pipe(
        finalize(() => this.accionPendiente.set(false)),
        takeUntil(this.destroyed),
      )
      .subscribe({
        next: () => {
          this.confirmarArchivo.set(null);
          this.cargar();
        },
        error: (e: unknown) => this.errorAccion.set(this.mensaje(e)),
      });
  }
  private mensaje(e: unknown): string {
    if (e instanceof HttpErrorResponse && typeof e.error?.error?.message === 'string')
      return e.error.error.message;
    return 'No se pudo completar la solicitud. Inténtalo de nuevo.';
  }
}
