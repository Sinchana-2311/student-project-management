import { isSupabaseConfigured } from '../config/env.js';
import { sqliteRepository } from './sqliteRepository.js';
import { supabaseRepository } from './supabaseRepository.js';

export const dataService = isSupabaseConfigured ? supabaseRepository : sqliteRepository;
