import { spawnSync } from 'node:child_process';

function runNpmScript(script: string) {
  const command = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const result = spawnSync(command, ['run', script], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });

  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

const isVercelPreview = process.env.VERCEL === '1' && process.env.VERCEL_ENV !== 'production';
if (isVercelPreview) {
  console.log('Skipping database migrations for this non-production Vercel build.');
} else {
  runNpmScript('db:migrate');
}

runNpmScript('build:app');
