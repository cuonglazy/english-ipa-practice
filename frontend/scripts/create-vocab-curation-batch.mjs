import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))

const root = path.resolve(here, '..')

const args = process.argv.slice(2)

function getArg(name, fallback = null) {
    const index = args.indexOf(name)

    if (index === -1) {
        return fallback
    }

    return args[index + 1] ?? fallback
}

const topic = getArg('--topic')

const limit = Number(getArg('--limit', '25'))

if (!topic) {
    console.error('Thiếu --topic')

    console.error('Ví dụ:')

    console.error(
        'node scripts/create-vocab-curation-batch.mjs --topic daily-life --limit 25'
    )

    process.exit(1)
}

if (!Number.isInteger(limit) || limit <= 0) {
    console.error('--limit phải là số nguyên > 0')

    process.exit(1)
}

const sourcePath = path.join(root, 'data', 'v2', 'vocabulary', `${topic}.json`)

const curationDir = path.join(root, 'data', 'v2', 'curation')

await fs.mkdir(curationDir, {
    recursive: true,
})

let dataset

try {
    dataset = JSON.parse(await fs.readFile(sourcePath, 'utf8'))
} catch {
    console.error(`Không đọc được dataset: ${sourcePath}`)

    process.exit(1)
}

if (dataset.schemaVersion !== 2 || dataset.contentType !== 'vocabulary') {
    console.error('Dataset không phải Vocabulary V2 hợp lệ.')

    process.exit(1)
}

const candidates = dataset.items.filter((item) => item.status === 'draft')

if (candidates.length === 0) {
    console.log(`Topic ${topic} không còn item draft.`)

    process.exit(0)
}

const batchItems = candidates.slice(0, limit).map((item) => ({
    id: item.id,

    term: item.term,

    currentMeaningVi: item.meaningVi,

    currentIpa: item.pronunciations?.default?.ipa ?? null,

    currentExamples: item.examples.map((example) => example.text),

    review: {
        canonicalTerm: item.term,

        alternativeForms: item.alternativeForms ?? [],

        cefr: null,

        partOfSpeech: null,

        definitionEn: '',

        collocations: [],

        tags: [],

        approved: false,

        notes: '',
    },
}))

const existingFiles = (await fs.readdir(curationDir)).filter((file) =>
    file.startsWith(`${topic}-batch-`)
)

const batchNumber = existingFiles.length + 1

const batchName = `${topic}-batch-${String(batchNumber).padStart(2, '0')}.json`

const outputPath = path.join(curationDir, batchName)

const output = {
    schemaVersion: 1,

    topicId: topic,

    source: `data/v2/vocabulary/${topic}.json`,

    count: batchItems.length,

    items: batchItems,
}

await fs.writeFile(outputPath, `${JSON.stringify(output, null, 2)}\n`, 'utf8')

console.log(`Created ${batchName}`)

console.log(`Items: ${batchItems.length}`)

console.log(`Remaining drafts: ${candidates.length - batchItems.length}`)
