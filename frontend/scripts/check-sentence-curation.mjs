import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

const args = process.argv.slice(2);

function getArg(name) {
  const index = args.indexOf(name);
  return index === -1 ? null : args[index + 1] ?? null;
}

const file = getArg("--file");

if (!file) {
  console.error("Thiếu --file");
  console.error(
    "Ví dụ: node scripts/check-sentence-curation.mjs --file daily-batch-01.json"
  );
  process.exit(1);
}

const curationPath = path.join(
  root,
  "data",
  "v2",
  "curation",
  "sentences",
  file
);

const validCefr = new Set([
  "A1",
  "A2",
  "B1",
  "B2",
  "C1",
  "C2",
]);

let data;

try {
  data = JSON.parse(
    await fs.readFile(curationPath, "utf8")
  );
} catch {
  console.error(
    `Không đọc được curation batch: ${curationPath}`
  );
  process.exit(1);
}

const errors = [];

if (data.schemaVersion !== 1) {
  errors.push("schemaVersion phải bằng 1");
}

if (data.contentType !== "sentence-curation") {
  errors.push(
    "contentType phải là sentence-curation"
  );
}

if (!Array.isArray(data.items)) {
  errors.push("items phải là array");
}

if (errors.length === 0) {
  data.items.forEach((item) => {
    const review = item.review;

    if (!item.id?.trim()) {
      errors.push("Có item thiếu id");
      return;
    }

    if (!review) {
      errors.push(`${item.id}: thiếu review`);
      return;
    }

    // Item chưa duyệt được phép tồn tại.
    if (review.approved !== true) {
      return;
    }

    if (!review.text?.trim()) {
      errors.push(
        `${item.id}: thiếu review.text`
      );
    }

    if (!review.meaningVi?.trim()) {
      errors.push(
        `${item.id}: thiếu review.meaningVi`
      );
    }

    if (!review.ipa?.trim()) {
      errors.push(
        `${item.id}: thiếu review.ipa`
      );
    }

    if (!review.structure?.trim()) {
      errors.push(
        `${item.id}: thiếu review.structure`
      );
    }

    if (!validCefr.has(review.cefr)) {
      errors.push(
        `${item.id}: CEFR không hợp lệ`
      );
    }

    if (!Array.isArray(review.tags)) {
      errors.push(
        `${item.id}: tags không phải array`
      );
    }

    if (
      !Array.isArray(review.examples) ||
      review.examples.length === 0
    ) {
      errors.push(
        `${item.id}: thiếu examples`
      );
    } else {
      review.examples.forEach(
        (example, exampleIndex) => {
          if (
            typeof example !== "string" ||
            !example.trim()
          ) {
            errors.push(
              `${item.id}: example ${exampleIndex + 1} không hợp lệ`
            );
          }
        }
      );
    }
  });
}

if (errors.length > 0) {
  console.error(
    `FAILED: ${errors.length} lỗi`
  );

  errors.forEach((error) =>
    console.error(`- ${error}`)
  );

  process.exit(1);
}

const approved = data.items.filter(
  (item) =>
    item.review?.approved === true
).length;

console.log(
  `OK: ${file}`
);

console.log(
  `Approved: ${approved}/${data.items.length}`
);
