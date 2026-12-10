import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = path.resolve(process.cwd());

function walkFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

test('源码层隔离守卫：apps/h5 源码绝不引用 apps/admin 或 /api/admin 后台路由', () => {
  const h5SourceDir = path.join(ROOT, 'apps', 'h5');
  const files = walkFiles(h5SourceDir).filter((f) => /\.(ts|tsx|html|css)$/.test(f));
  assert.ok(files.length > 0, 'apps/h5 源码必须存在');

  const forbiddenPatterns = [
    /\/api\/admin/i,
    /#\/admin/i,
    /AdminApp/,
    /AdminPage/,
    /apps\/admin/,
    /验收留资后台/,
    /留资&漏斗后台/,
    /5 次核心跳转全链路进度/,
    /累计路由跳转/,
    /当前路由：/,
    /C 端体验快捷切换/,
    /模拟演示：官方公众号推文/,
    /全链路已完成/,
  ];

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf-8');
    for (const pattern of forbiddenPatterns) {
      assert.equal(
        pattern.test(content),
        false,
        `C 端 H5 源码 ${path.relative(ROOT, file)} 不得包含管理后台标识 ${pattern}`,
      );
    }
  }
});

test('构建产物物理隔离守卫：若 dist/h5 与 dist/admin 已构建，H5 产物不得泄露任何管理代码或接口', () => {
  const h5Dist = path.join(ROOT, 'dist', 'h5');
  const adminDist = path.join(ROOT, 'dist', 'admin');

  if (!fs.existsSync(h5Dist)) {
    return;
  }

  assert.ok(fs.existsSync(path.join(h5Dist, 'index.html')), 'dist/h5/index.html 必须存在');
  if (fs.existsSync(adminDist)) {
    assert.ok(fs.existsSync(path.join(adminDist, 'index.html')), 'dist/admin/index.html 必须存在');
  }

  const h5BuiltFiles = walkFiles(h5Dist).filter((f) => /\.(js|html|css)$/.test(f));
  const forbiddenInBundle = [
    /\/api\/admin/,
    /#\/admin/,
    /运营管理后台/,
    /AdminApp/,
    /5 次核心跳转全链路进度/,
    /累计路由跳转/,
    /C 端体验快捷切换/,
  ];

  for (const file of h5BuiltFiles) {
    const content = fs.readFileSync(file, 'utf-8');
    for (const pattern of forbiddenInBundle) {
      assert.equal(
        pattern.test(content),
        false,
        `C 端构建产物 ${path.relative(ROOT, file)} 泄露了管理后台代码 ${pattern}`,
      );
    }
  }
});
