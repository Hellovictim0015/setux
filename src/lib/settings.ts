import { execute, query } from './db';

export type Settings = Record<string, string>;

export const SETTING_DEFAULTS: Settings = {
  app_name: 'SetuX',
  tagline: 'सरकारी परीक्षा MCQ अभ्यास',
  logo: '',
  support_email: '',
  support_phone: '',
  support_address: '',
  play_store_url: '',
  min_app_version: '1.0.0',
  maintenance: '0',
  registration_open: '1',
  default_duration: '60',
  default_marks: '2',
  default_negative: '0.5',
  policy_privacy: '',
  policy_terms: '',
  policy_refund: '',
  policy_payment: '',
  review_phone: '',
  review_otp: '',
};

let cache: { at: number; v: Settings } | null = null;

/** Cached for 5 s: nearly every request reads settings. */
export async function getSettings(): Promise<Settings> {
  if (cache && Date.now() - cache.at < 5000) return { ...cache.v };
  try {
    const rows = await query<{ key: string; value: string | null }>('SELECT `key`, `value` FROM settings');
    const s: Settings = { ...SETTING_DEFAULTS };
    for (const r of rows) if (r.key !== 'razorpay_key_secret') s[r.key] = r.value ?? '';
    cache = { at: Date.now(), v: s };
    return s;
  } catch {
    return { ...SETTING_DEFAULTS };
  }
}

export async function setSettings(values: Settings) {
  cache = null;
  for (const [k, v] of Object.entries(values)) {
    await execute('INSERT INTO settings (`key`, `value`) VALUES (?, ?) ON DUPLICATE KEY UPDATE `value` = VALUES(`value`)', [k, v]);
  }
}
