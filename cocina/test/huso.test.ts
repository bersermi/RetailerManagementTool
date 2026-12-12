import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { PLACE_ZONE_COLUMN } from '@/api/place';
import { HUSOS_DE_MEXICO, husoDe, husoDelTelefono } from '@/lib/huso';

// ============================================================================
// HER KITCHEN'S TIME ZONE — `10.5b-vi-h`. The phone's own, Mexico's only.
// ============================================================================

const code = (path: string) => readFileSync(fileURLToPath(new URL(`../src/${path}`, import.meta.url)), 'utf8');

describe('her phone’s time zone, Mexico’s only', () => {
  it('every zone of Mexico is written as the phone reports it', () => {
    for (const huso of [
      'America/Mexico_City',
      'America/Cancun',
      'America/Merida',
      'America/Monterrey',
      'America/Matamoros',
      'America/Chihuahua',
      'America/Ciudad_Juarez',
      'America/Ojinaga',
      'America/Hermosillo',
      'America/Mazatlan',
      'America/Bahia_Banderas',
      'America/Tijuana',
    ]) {
      expect(husoDe(huso), huso).toBe(huso);
    }
    expect(HUSOS_DE_MEXICO).toHaveLength(12);
  });

  it('a legacy name some phones still report is written as the zone it is now', () => {
    expect(husoDe('Mexico/General')).toBe('America/Mexico_City');
    expect(husoDe('Mexico/BajaNorte')).toBe('America/Tijuana');
    expect(husoDe('Mexico/BajaSur')).toBe('America/Mazatlan');
    expect(husoDe('America/Ensenada')).toBe('America/Tijuana');
    expect(husoDe('America/Santa_Isabel')).toBe('America/Tijuana');
  });

  it('a phone abroad, or one that says nothing, writes none — her kitchen keeps the zone it has', () => {
    for (const otro of ['America/Los_Angeles', 'America/Guatemala', 'Europe/Madrid', 'UTC', 'Etc/GMT+6', '', 'america/mexico_city']) {
      expect(husoDe(otro), otro).toBeNull();
    }
    expect(husoDe(undefined)).toBeNull();
    expect(husoDe(42)).toBeNull();
  });

  it('read from the phone with Intl, and a phone whose Intl throws writes none', () => {
    expect(code('lib/huso.ts')).toMatch(/husoDe\(Intl\.DateTimeFormat\(\)\.resolvedOptions\(\)\.timeZone\)/);
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    expect(husoDelTelefono()).toBe(husoDe(tz));
  });
});

describe('where it is written, and from which screens', () => {
  it('the column `0012` added, by the owner’s plain update, asked back so a refusal is not a save', () => {
    expect(PLACE_ZONE_COLUMN).toBe('timezone');
    const calls = code('api/calls.ts');
    expect(calls).toMatch(
      /\.from\(PLACE_TABLE\)\s*\.update\(\{ \[PLACE_ZONE_COLUMN\]: args\.zone \}\)\s*\.eq\('id', args\.placeId\)\s*\.select\('id'\)\s*\.single\(\)/,
    );
    const migracion = readFileSync(fileURLToPath(new URL('../../supabase/migrations/0012_location_timezone.sql', import.meta.url)), 'utf8');
    expect(migracion).toMatch(/add column timezone text not null default 'America\/Mexico_City'/);
  });

  it('the sign-up and *Cambiar dirección* both hand in the phone’s zone', () => {
    expect(code('api/hooks.ts')).toMatch(/makeKitchen\(draft, kitchenCalls, husoDelTelefono\(\)\)/);
    expect(code('app/(cocina)/direccion/index.tsx')).toMatch(/escrituras\(here, valor, google, husoDelTelefono\(\)\)/);
  });
});
