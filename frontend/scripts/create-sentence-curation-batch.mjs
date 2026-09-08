import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

const args = process.argv.slice(2);

function getArg(name, fallback = null) {
  const index = args.indexOf(name);

  if (index === -1) {
    return fallback;
  }

  return args[index + 1] ?? fallback;
}

const topic = getArg("--topic");
const limit = Number(getArg("--limit", "25"));

const validTopics = new Set([
  "daily",
  "wh-question",
  "conditional",
  "wish",
]);

if (!topic) {
  console.error("Thiếu --topic");
  console.error(
    "Ví dụ: node scripts/create-sentence-curation-batch.mjs --topic daily --limit 25"
  );
  process.exit(1);
}

if (!validTopics.has(topic)) {
  console.error(`Topic không hợp lệ: ${topic}`);
  process.exit(1);
}

if (!Number.isInteger(limit) || limit <= 0) {
  console.error("--limit phải là số nguyên > 0");
  process.exit(1);
}

const sourcePath = path.join(
  root,
  "data",
  "v2",
  "sentences",
  `${topic}.json`
);

const curationDir = path.join(
  root,
  "data",
  "v2",
  "curation",
  "sentences"
);

await fs.mkdir(curationDir, {
  recursive: true,
});

let dataset;

try {
  dataset = JSON.parse(
    await fs.readFile(sourcePath, "utf8")
  );
} catch {
  console.error(
    `Không đọc được dataset: ${sourcePath}`
  );
  process.exit(1);
}

if (
  dataset.schemaVersion !== 2 ||
  dataset.contentType !== "sentence"
) {
  console.error(
    "Dataset không phải Sentence V2 hợp lệ."
  );
  process.exit(1);
}

const existingFiles = (
  await fs.readdir(curationDir)
)
  .filter(
    (file) =>
      file.startsWith(`${topic}-batch-`) &&
      file.endsWith(".json")
  )
  .sort();

const alreadyBatchedIds = new Set();

for (const file of existingFiles) {
  try {
    const existing = JSON.parse(
      await fs.readFile(
        path.join(curationDir, file),
        "utf8"
      )
    );

    if (Array.isArray(existing.items)) {
      existing.items.forEach((item) => {
        if (item?.id) {
          alreadyBatchedIds.add(item.id);
        }
      });
    }
  } catch {
    console.error(
      `Không đọc được curation batch: ${file}`
    );
    process.exit(1);
  }
}

const drafts = dataset.items.filter(
  (item) => item.status === "draft"
);

const candidates = drafts.filter(
  (item) => !alreadyBatchedIds.has(item.id)
);

if (candidates.length === 0) {
  console.log(
    `Topic ${topic} không còn draft chưa được đưa vào batch.`
  );
  process.exit(0);
}

const batchItems = candidates
  .slice(0, limit)
  .map((item) => ({
    id: item.id,

    currentText: item.text,

    currentMeaningVi: item.meaningVi,

    currentIpa:
      item.pronunciations
        ?.default
        ?.ipa ?? null,

    currentStructure:
      item.structure ?? null,

    currentExamples:
      item.examples.map(
        (example) => example.text
      ),

    review: {
      text: item.text,

      meaningVi: item.meaningVi,

      ipa:
        item.pronunciations
          ?.default
          ?.ipa ?? "",

      structure:
        item.structure ?? "",

      examples:
        item.examples.map(
          (example) => example.text
        ),

      cefr: null,

      tags: item.tags ?? [],

      approved: false,

      notes: "",
    },
  }));

const usedBatchNumbers = existingFiles
  .map((file) => {
    const match = file.match(
      /-batch-(\d+)\.json$/
    );

    return match
      ? Number(match[1])
      : 0;
  });

const batchNumber =
  Math.max(
    0,
    ...usedBatchNumbers
  ) + 1;

const batchName =
  `${topic}-batch-${String(
    batchNumber
  ).padStart(2, "0")}.json`;

const outputPath = path.join(
  curationDir,
  batchName
);

const output = {
  schemaVersion: 1,

  contentType: "sentence-curation",

  topicId: topic,

  source:
    `data/v2/sentences/${topic}.json`,

  count: batchItems.length,

  items: batchItems,
};

await fs.writeFile(
  outputPath,
  `${JSON.stringify(output, null, 2)}\n`,
  "utf8"
);

console.log(
  `Created ${batchName}`
);

console.log(
  `Items: ${batchItems.length}`
);

console.log(
  `Total drafts: ${drafts.length}`
);

console.log(
  `Already batched: ${alreadyBatchedIds.size}`
);

console.log(
  `Remaining unbatched drafts: ${
    candidates.length -
    batchItems.length
  }`
);
