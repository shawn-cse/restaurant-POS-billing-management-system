import { execFileSync } from 'node:child_process';
import { finished } from 'node:stream/promises';
import {
  createWriteStream,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
  linkSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import archiver from 'archiver';
import { assertSafeUploadsArchive } from './safe-tar';

describe('assertSafeUploadsArchive', () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'safe-tar-'));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  const make = (build: (root: string) => void) => {
    const src = path.join(dir, 'src');
    mkdirSync(path.join(src, 'uploads'), { recursive: true });
    build(path.join(src, 'uploads'));
    const archive = path.join(dir, 'a.tar.gz');
    execFileSync('tar', ['-czf', archive, '-C', src, 'uploads']);
    return archive;
  };

  const archiveWithPath = (sourceDir: string, entryName: string) => {
    const archive = path.join(dir, 'path.tar.gz');
    const bytes = execFileSync('tar', ['--format=ustar', '-cf', '-', '-C', sourceDir, 'x']);
    // Replace the path in the first USTAR header and update its checksum.
    bytes.fill(0, 0, 100);
    bytes.write(entryName, 0, 100);
    bytes.fill(0x20, 148, 156);
    const checksum = bytes.subarray(0, 512).reduce((sum, byte) => sum + byte, 0);
    bytes.write(`${checksum.toString(8).padStart(6, '0')}\0 `, 148, 8);
    writeFileSync(archive, gzipSync(bytes));
    return archive;
  };

  it('accepts ordinary files and folders under the expected root', async () => {
    const a = make((r) => {
      writeFileSync(path.join(r, 'a.png'), 'x');
      mkdirSync(path.join(r, 'sub'));
      writeFileSync(path.join(r, 'sub', 'b.jpg'), 'y');
    });
    await expect(
      assertSafeUploadsArchive(a, 'uploads'),
    ).resolves.toBeUndefined();
  });
  it('refuses a symlink (it can redirect a later entry outside the target)', async () => {
    const a = path.join(dir, 'symlink.tar.gz');
    const archive = archiver('tar', { gzip: true });
    const output = createWriteStream(a);
    archive.pipe(output);
    archive.symlink('uploads/escape', '../outside');
    await Promise.all([archive.finalize(), finished(output)]);
    await expect(assertSafeUploadsArchive(a, 'uploads')).rejects.toThrow(
      /link or special/,
    );
  });
  it('refuses a hard link', async () => {
    const a = make((r) => {
      writeFileSync(path.join(r, 'a'), 'x');
      linkSync(path.join(r, 'a'), path.join(r, 'b'));
    });
    await expect(assertSafeUploadsArchive(a, 'uploads')).rejects.toThrow(
      /link or special/,
    );
  });
  it('refuses paths that climb out or sit outside the expected root', async () => {
    const src = path.join(dir, 'evil');
    mkdirSync(src);
    writeFileSync(path.join(src, 'x'), 'x');
    for (const name of ['uploads/../../x', 'x', '/tmp/x']) {
      const archive = archiveWithPath(src, name);
      await expect(assertSafeUploadsArchive(archive, 'uploads')).rejects.toThrow(
        /unsafe path/,
      );
    }
  });
});
