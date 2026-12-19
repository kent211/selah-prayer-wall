import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { LocalStoragePrayerRepository } from './localStoragePrayerRepository';
import type { PrayerRepository } from './prayerRepository';
import { SupabasePrayerRepository } from './supabasePrayerRepository';

export type ActiveStorageMode = 'supabase' | 'localStorage';

const useSupabase =
  import.meta.env.MODE !== 'test' && isSupabaseConfigured && supabase !== null;

export const activeStorageMode: ActiveStorageMode = useSupabase
  ? 'supabase'
  : 'localStorage';

export const prayerRepository: PrayerRepository = useSupabase
  ? new SupabasePrayerRepository(supabase!)
  : new LocalStoragePrayerRepository({ seedIfEmpty: false });
