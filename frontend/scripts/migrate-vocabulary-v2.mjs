import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here =
  path.dirname(fileURLToPath(import.meta.url));

const root =
  path.resolve(here, "..");

const inputDir =
  path.join(root, "data", "vocabulary");

const outputDir =
  path.join(root, "data", "v2", "vocabulary");

const force =
  process.argv.includes("--force");

function normalizePartOfSpeech(value) {
  if (!value || typeof value !== "string") {
    return null;
  }

  const normalized =
    value.trim().toLowerCase();

  const aliases = {
    n: "noun",
    noun: "noun",

    v: "verb",
    verb: "verb",

    adj: "adjective",
    adjective: "adjective",

    adv: "adverb",
    adverb: "adverb",

    "phrasal verb": "phrasal-verb",
    "phrasal-verb": "phrasal-verb",

    idiom: "idiom",
    phrase: "phrase",
  };

  return aliases[normalized] ?? "other";
}

function pad(value) {
  return String(value).padStart(4, "0");
}

await fs.mkdir(
  outputDir,
  { recursive: true }
);

const files =
  (await fs.readdir(inputDir))
    .filter((name) => name.endsWith(".json"))
    .sort();

let total = 0;

for (const file of files) {
  const topicId =
    file.replace(/\.json$/i, "");

  const targetPath =
    path.join(outputDir, file);

  try {
    await fs.access(targetPath);

    if (!force) {
      throw new Error(
        `Refusing to overwrite ${targetPath}. ` +
        `Dùng --force chỉ khi muốn tạo lại toàn bộ V2.`
      );
    }
  } catch (error) {
    if (error?.code !== "ENOENT") {
      throw error;
    }
  }

  const inputPath =
    path.join(inputDir, file);

  const raw =
    JSON.parse(
      await fs.readFile(inputPath, "utf8")
    );

  const items =
    raw.map((item, index) => {

      const id =
        `vocab-${topicId}-${pad(index + 1)}`;

      return {
        id,

        type: "vocabulary",

        term: item.word,

        cefr: null,

        topicIds: [
          topicId
        ],

        partOfSpeech:
          normalizePartOfSpeech(
            item.partOfSpeech
          ),

        meaningVi:
          item.meaning,

        pronunciations:
          item.ipa
            ? {
                default: {
                  ipa: item.ipa
                }
              }
            : {},

        examples:
          Array.isArray(item.examples)
            ? item.examples.map(
                (text, exampleIndex) => ({
                  id:
                    `${id}-ex-${String(
                      exampleIndex + 1
                    ).padStart(2, "0")}`,

                  text
                })
              )
            : [],

        collocations: [],

        tags: [],

        status: "draft",

        source: {
          kind: "legacy-import",

          reference:
            `data/vocabulary/${file}`
        }
      };
    });

  const dataset = {
    schemaVersion: 2,

    contentType: "vocabulary",

    topicId,

    items
  };

  await fs.writeFile(
    targetPath,
    `${JSON.stringify(dataset, null, 2)}\n`,
    "utf8"
  );

  total += items.length;

  console.log(
    `${file}: ${items.length} items`
  );
}

console.log(
  `Migrated ${total} vocabulary items ` +
  `to data/v2/vocabulary as draft data.`
);