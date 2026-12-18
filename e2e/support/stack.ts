import { execSync } from 'node:child_process';
import path from 'node:path';

export interface StackEnv {
  SUPABASE_URL: string;
  SERVICE_ROLE_KEY: string;
  DATABASE_URL: string;
}

export function readStackEnv(): StackEnv {
  const script = path.resolve(import.meta.dirname, '../../scripts/stack-env.sh');
  const output = execSync(`bash ${script}`, { encoding: 'utf8' });
  const env: Record<string, string> = {};
  for (const line of output.split('\n')) {
    const match = line.match(/^export (\w+)=(.*)$/);
    if (match) env[match[1]] = match[2];
  }
  return env as unknown as StackEnv;
}
