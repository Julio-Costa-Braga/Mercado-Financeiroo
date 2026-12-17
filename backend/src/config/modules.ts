// Módulos de acesso por usuário.
// Cada funcionário pode ter um conjunto próprio de áreas visíveis (User.modules).
// Quando não configurado explicitamente, vale o default por papel.

export const MODULES = [
  'dashboard',
  'market',
  'research',
  'clients',
  'sales',
  'retention',
  'tasks',
  'reports',
  'assistant',
  'notifications',
  'alerts',
  'integrations',
  'admin',
  'audit',
  'health',
] as const

export type AppModule = (typeof MODULES)[number]

const ALL: string[] = [...MODULES]

export const DEFAULT_MODULES_BY_ROLE: Record<string, string[]> = {
  ADMIN: ALL,
  MANAGER: ALL,
  CRM: ALL,
  SALES: [
    'dashboard', 'market', 'research',
    'clients', 'sales', 'tasks', 'assistant', 'notifications', 'alerts',
  ],
  RETENTION: [
    'dashboard', 'market', 'research',
    'clients', 'retention', 'tasks', 'reports', 'assistant',
    'notifications', 'alerts',
  ],
  RESEARCH: [
    'dashboard', 'market', 'research',
    'reports', 'assistant', 'notifications', 'alerts',
  ],
  COMPLIANCE: [
    'dashboard', 'clients', 'retention', 'reports',
    'notifications', 'alerts', 'audit',
  ],
  CLIENT: [],
}

export function effectiveModules(user: { role: string; modules?: unknown }): string[] {
  const stored = Array.isArray(user.modules) ? (user.modules as string[]).filter((m) => typeof m === 'string') : []
  if (stored.length) {
    return stored.filter((m) => (MODULES as readonly string[]).includes(m))
  }
  return DEFAULT_MODULES_BY_ROLE[user.role] || ALL
}