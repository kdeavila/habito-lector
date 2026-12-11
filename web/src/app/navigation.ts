export interface NavItem {
  readonly label: string;
  readonly path: string;
}

export interface NavGroup {
  readonly label: string;
  readonly items: readonly NavItem[];
}

export const NAV_GROUPS: readonly NavGroup[] = [
  {
    label: 'Mi espacio',
    items: [
      { label: 'Inicio', path: '/inicio' },
      { label: 'Biblioteca', path: '/biblioteca' },
      { label: 'Mi actividad', path: '/actividad' },
      { label: 'Logros', path: '/logros' },
    ],
  },
  {
    label: 'Nuestro espacio',
    items: [
      { label: 'En pareja', path: '/pareja' },
      { label: 'Duelos', path: '/duelos' },
    ],
  },
];

export const SETTINGS_ITEM: NavItem = {
  label: 'Configuración',
  path: '/configuracion',
};
