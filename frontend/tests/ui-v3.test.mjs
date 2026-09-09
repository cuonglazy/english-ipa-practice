import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const cache = new Map();
function load(path) {
  const url = new URL(path, root);
  if (cache.has(url.href)) return cache.get(url.href);
  const source = readFileSync(url, "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
  const compiled = { exports: {} };
  const nativeRequire = createRequire(url);
  const require = (name) => name.startsWith(".") ? load(new URL(name + (name.endsWith("activity") ? ".ts" : ".tsx"), url).href) : nativeRequire(name);
  new Function("require", "module", "exports", code)(require, compiled, compiled.exports);
  cache.set(url.href, compiled.exports);
  return compiled.exports;
}
const { DailyLessonPreview } = load("components/ui/DailyLessonPreview.tsx");
const { Progress } = load("components/ui/Primitives.tsx");
const { WeeklyActivity } = load("components/ui/WeeklyActivity.tsx");
const { buildActivityDays } = load("components/ui/activity.ts");
const lesson = { title: "Family & Everyday Life", objective: "Nói về gia đình và ôn 3 nội dung đã học.", level: "A1", minutes: 7, activityCount: 10, current: 0, completed: false };
const render = (props) => renderToStaticMarkup(React.createElement(DailyLessonPreview, { lesson, ready: true, onRetry() {}, ...props }));

test("V3 lesson preview presents topic/time first and one primary action; no empty progress ring", () => {
  const html = render();
  assert.match(html, /Family &amp; Everyday Life/);
  assert.match(html, /~7 phút/);
  assert.match(html, /10 hoạt động/);
  assert.match(html, /Bắt đầu bài học/);
  assert.equal((html.match(/class="btn-primary"/g) ?? []).length, 1);
  assert.ok(!html.includes("<progress"));
  assert.match(html, /href="\/learn\/daily"/);
  for (const stage of ["Learn", "Use", "Remember"]) assert.ok(html.includes(stage));
});

test("V3 resumed/completed previews reflect the existing session, not simulated percentages", () => {
  const resumed = render({ lesson: { ...lesson, current: 6 } });
  assert.match(resumed, /Học tiếp/);
  assert.match(resumed, /<progress max="10" value="6"/);
  const complete = { ...lesson, current: 10, completed: true };
  assert.match(render({ lesson: complete }), /href="\/review"/);
  assert.match(render({ lesson: complete, compact: true }), /Ôn lại bài hôm nay/);
  assert.match(render({ lesson: complete, compact: true }), /href="\/learn\/daily"/);
  assert.ok(!render({ lesson: complete }).includes("<progress"));
});

test("V3 loading and error states never present a fake lesson or live start link", () => {
  const loading = render({ ready: false });
  assert.match(loading, /role="status"/);
  assert.ok(!loading.includes(lesson.title));
  assert.ok(!loading.includes('href="/learn/daily"'));
  const failed = render({ ready: false, error: true });
  assert.match(failed, /role="alert"/);
  assert.match(failed, /Thử lại/);
  assert.ok(!failed.includes('href="/learn/daily"'));
});

test("V3 progress primitive exposes a bounded accessible native progress value", () => {
  const html = renderToStaticMarkup(React.createElement(Progress, { value: 90, total: 10, label: "Hoạt động đã hoàn thành" }));
  assert.match(html, /max="10" value="10"/);
  assert.match(html, /aria-label="Hoạt động đã hoàn thành"/);
});

test("weekly consistency uses real local calendar days including month boundaries, without mutating inputs", () => {
  const now = new Date(2026, 8, 2, 10);
  const timestamps = [new Date(2026, 7, 30, 23, 59).getTime(), new Date(2026, 8, 2, 0, 1).getTime(), now.getTime() + 86400000, NaN];
  const history = ["2026-08-29", "2026-08-29", "2026-08-01"];
  const before = [...timestamps];
  const days = buildActivityDays(timestamps, history, now);
  assert.deepEqual(timestamps, before);
  assert.equal(days.length, 7);
  assert.equal(days[0].date, "2026-08-27");
  assert.equal(days[6].date, "2026-09-02");
  assert.deepEqual(days.filter((day) => day.active).map((day) => day.date), ["2026-08-29", "2026-08-30", "2026-09-02"]);
  assert.equal(days.filter((day) => day.today).length, 1);
  const html = renderToStaticMarkup(React.createElement(WeeklyActivity, { days }));
  assert.match(html, /aria-current="date"/);
  assert.match(html, /đã học/);
  assert.match(html, /chưa có hoạt động/);
});

test("Part A surfaces are read-only consumers and keep the existing lookup API", () => {
  for (const file of ["Dashboard", "LearnHub", "MeHub"]) {
    const source = read(`components/${file}.tsx`);
    assert.doesNotMatch(source, /localStorage\.(setItem|removeItem|clear)|saveContentProgress|saveDailyLessonSession|recordPracticeResult|fetch\(/);
  }
  const shell = read("components/AppShell.tsx");
  assert.match(shell, /href="#main-content"/);
  assert.match(shell, /aria-current=\{active \? "page"/);
  assert.match(shell, /<QuickTranslate request=\{lookupEnabled \? lookupRequest : null\} ownerId=\{user\?\.id \?\? "guest"\}/);
  assert.match(shell, /onClick=\{signOut\} label="Đăng xuất"/);
  assert.doesNotMatch(shell, /speechSynthesis|translationProvider\.translate|lookupProvider\.lookup/);
});

test("V3 stylesheet establishes bounded layouts, safe areas, touch targets and reduced motion", () => {
  const css = read("app/ui-v3.css");
  for (const contract of ["--type-display:", "--type-page:", "--type-section:", "--density-compact:", "--density-comfortable:", "--density-spacious:", "--content-width: 1100px", "env(safe-area-inset-top)", "env(safe-area-inset-bottom)", "--control-height: 44px", "prefers-reduced-motion", "focus-visible", 'html[data-theme="light"]']) assert.ok(css.includes(contract), contract);
  assert.match(read("app/layout.tsx"), /viewportFit: "cover"/);
});

test("V3 normal-size text and primary actions meet AA contrast in both palettes", () => {
  const css = read("app/ui-v3.css");
  const tokens = (block) => Object.fromEntries([...block.matchAll(/(--color-[\w-]+):\s*(#[\da-f]{3,6});/gi)].map((match) => [match[1], match[2]]));
  const dark = tokens(css.match(/:root\s*\{([^}]+)\}/)[1]);
  const light = { ...dark, ...tokens(css.match(/html\[data-theme="light"\]\s*\{([^}]+)\}/)[1]) };
  const luminance = (hex) => {
    const full = hex.length === 4 ? hex.slice(1).split("").map((value) => value + value).join("") : hex.slice(1);
    const [red, green, blue] = full.match(/../g).map((value) => parseInt(value, 16) / 255).map((value) => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
    return .2126 * red + .7152 * green + .0722 * blue;
  };
  for (const palette of [dark, light]) {
    for (const [text, background] of [["text", "canvas"], ["supporting", "surface"], ["supporting", "elevated"], ["accent", "surface"], ["on-accent", "accent-solid"]]) {
      const values = [luminance(palette[`--color-${text}`]), luminance(palette[`--color-${background}`])].sort((a, b) => b - a);
      assert.ok((values[0] + .05) / (values[1] + .05) >= 4.5, `${text}/${background} must meet 4.5:1`);
    }
  }
});
