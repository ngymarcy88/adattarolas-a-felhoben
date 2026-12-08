import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';

const exec = promisify(execFile);
const detectDecoder = String.raw`
const fs = require('node:fs');
const deadline = Date.now() + 30000;
const timer = setInterval(() => {
  for (const pid of fs.readdirSync('/proc').filter(entry => /^\d+$/.test(entry))) {
    try {
      const args = fs.readFileSync('/proc/' + pid + '/cmdline', 'utf8').split('\0');
      if (args.some(arg => arg.endsWith('/thumbnail-child.cjs')) && args.includes('image-metadata')) {
        process.kill(Number(pid), 'SIGSTOP');
        console.log(pid);
        clearInterval(timer);
        return;
      }
    } catch (error) {
      if (!['ENOENT', 'ESRCH', 'EACCES'].includes(error.code)) throw error;
    }
  }
  if (Date.now() >= deadline) { clearInterval(timer); process.exitCode = 1; }
}, 10);
`;

export async function recreateWorker(origin, fileCount, snapshot) {
  const project = process.env.BENCHMARK_COMPOSE_PROJECT;
  assert(project && /^[a-z0-9][a-z0-9_-]+$/.test(project), 'Name the isolated BENCHMARK_COMPOSE_PROJECT');
  const docker = async (args, timeout = 15000) => {
    try {
      return (await exec(process.env.CLOUDVAULT_DOCKER_CLI || 'docker', args, { timeout })).stdout.trim();
    } catch {
      throw Error('Docker benchmark operation failed: ' + args[0]);
    }
  };
  const container = async (service) => {
    const id = await docker([
      'ps',
      '-q',
      '--filter',
      'label=com.docker.compose.project=' + project,
      '--filter',
      'label=com.docker.compose.service=' + service,
    ]);
    assert.match(id, /^[a-f0-9]{12,64}$/, 'Exactly one running ' + service + ' is required');
    return id;
  };
  const frontend = await container('frontend');
  assert.equal(
    await docker(['port', frontend, '8080/tcp']),
    new URL(origin).host,
    'Benchmark origin must belong to the selected project',
  );
  const worker = await container('thumbnail-worker');
  const startedAt = await docker(['inspect', '--format', '{{.State.StartedAt}}', worker]);

  // Freeze only the synthetic run's decoder so its in-progress job can be observed before SIGKILL.
  const pid = await docker(['exec', worker, 'node', '-e', detectDecoder], 35000);
  assert.match(pid, /^\d+$/);
  let killed = false;
  let started = false;
  try {
    const { completedOriginals, jobs } = await snapshot();
    const active = jobs.filter((job) => job.processing === 'RUNNING');
    assert.equal(active.length, 1, 'Expected one running metadata job owned by this benchmark');
    assert.equal(active[0].processor, 'image-metadata');
    assert(completedOriginals > 0 && completedOriginals < fileCount, 'Fault must happen during the batch');
    const before = performance.now();
    await docker(['kill', '--signal=SIGKILL', worker]);
    killed = true;
    const exitCode = Number(await docker(['inspect', '--format', '{{.State.ExitCode}}', worker]));
    assert.equal(exitCode, 137);
    await docker(['start', worker]);
    started = true;
    const nextStart = await docker(['inspect', '--format', '{{.State.StartedAt}}', worker]);
    assert.notEqual(startedAt, nextStart);
    return { exitCode, completedOriginals, restartMs: Math.round(performance.now() - before), jobs };
  } finally {
    if (!killed) await docker(['exec', worker, 'kill', '-CONT', pid]).catch(() => undefined);
    if (!started) await docker(['start', worker]).catch(() => undefined);
  }
}
