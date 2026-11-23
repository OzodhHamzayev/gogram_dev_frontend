import { apiService } from './remote';
import { demoService } from './demo';
import type { MessagingService } from './types';

export const appMode = import.meta.env.VITE_APP_MODE === 'api' ? 'api' : 'demo';
export const service: MessagingService = appMode === 'api' ? apiService : demoService;
export * from './types';
