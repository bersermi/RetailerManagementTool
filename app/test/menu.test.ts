import { describe, expect, it } from 'vitest';

import { AL_PIE, estaEn, esPestana, menuDe, sinMenu } from '@/navigation/menu';
import { TABS } from '@/navigation/tabs';

// The menu of a computer's screen (`@/navigation/menu`).
describe('the menu', () => {
  it('keeps the order it shipped with: a new row goes after these, never between them', () => {
    expect(menuDe('owner').map((fila) => fila.route).slice(0, 8)).toEqual([
      '/',
      '/vender',
      '/comprar',
      '/desperdicio',
      '/productos',
      '/proveedores',
      '/numeros',
      '/documentos',
    ]);
    expect(AL_PIE.route).toBe('/ajustes');
  });

  it('opens with the phone’s own tabs, by the same words', () => {
    expect(menuDe('owner').slice(0, TABS.length).map((fila) => fila.label)).toEqual(TABS.map((tab) => tab.label));
  });

  it('leaves out what an Empleado may not open, and keeps the rest in order', () => {
    const todo = menuDe('owner').map((fila) => fila.route);
    const suyo = menuDe('staff').map((fila) => fila.route);
    expect(suyo).not.toContain('/numeros');
    expect(suyo).toEqual(todo.filter((route) => suyo.includes(route)));
  });

  it('says where she is from a room’s inner screens, and Inicio only on Inicio', () => {
    const [inicio] = menuDe('owner');
    const productos = menuDe('owner').find((fila) => fila.route === '/productos');
    expect(inicio && estaEn(inicio, '/vender')).toBe(false);
    expect(productos && estaEn(productos, '/ficha/abc')).toBe(true);
  });

  it('knows a tab from a room, and stands aside for the story', () => {
    expect(esPestana('/')).toBe(true);
    expect(esPestana('/productos')).toBe(false);
    expect(sinMenu('/recorrido')).toBe(true);
  });
});
