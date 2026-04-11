import { execSync } from 'child_process';
import { existsSync } from 'fs';
import { join } from 'path';

export async function GET() {
  try {
    const projectRoot = process.cwd();
    const gitDir = join(projectRoot, '.git');
    const isGit = existsSync(gitDir);

    if (!isGit) {
      // Initialize git
      execSync('git init', { cwd: projectRoot });
      execSync('git config user.email "rupesh@srdn.in"', { cwd: projectRoot });
      execSync('git config user.name "Rupesh Sinha"', { cwd: projectRoot });
      execSync('git add .', { cwd: projectRoot });
      execSync('git commit -m "Initial commit - SRDN Unified IT Intelligence Platform v1.0"', { cwd: projectRoot });
      return json({ success: true, message: 'Git initialized and initial commit created!' });
    }

    // Already initialized — just show status
    const status = execSync('git status --short', { cwd: projectRoot }).toString();
    const log    = execSync('git log --oneline -5', { cwd: projectRoot }).toString();
    return json({ success: true, already_init: true, status, log });

  } catch (e) {
    return json({ success: false, error: e.message }, 500);
  }
}

export async function POST({ request }) {
  try {
    const { message } = await request.json();
    const projectRoot = process.cwd();

    execSync('git add .', { cwd: projectRoot });
    execSync(`git commit -m "${message || 'Update'}"`, { cwd: projectRoot });
    const log = execSync('git log --oneline -3', { cwd: projectRoot }).toString();

    return json({ success: true, log });
  } catch (e) {
    return json({ success: false, error: e.message }, 500);
  }
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status, headers: { 'Content-Type': 'application/json' }
  });
}
