import {
    isSentenceItem,
    loadCatalog,
    sentenceTopics,
    vocabularyTopics,
    type LearningContentType,
    type LearningItem,
    type SkillId,
} from '../catalog'
import type { CefrLevel } from '../roadmap'

export interface ResolvedLearningContent {
    contentId: string
    contentType: LearningContentType
    topicId: string
    topicLabel: string
    item: LearningItem
}

let catalogIndexPromise: Promise<Map<string, ResolvedLearningContent>> | null = null

async function buildCatalogIndex() {
    const sources = [
        ...vocabularyTopics.map((topic) => ({
            contentType: 'vocabulary' as const,
            skill: 'vocabulary' as const,
            topic,
        })),
        ...sentenceTopics.map((topic) => ({
            contentType: 'sentence' as const,
            skill: 'listening' as const,
            topic,
        })),
    ]

    const catalogs = await Promise.all(
        sources.map(async (source) => ({
            source,
            items: await loadCatalog(source.skill, source.topic.value),
        }))
    )
    const index = new Map<string, ResolvedLearningContent>()

    for (const { source, items } of catalogs) {
        for (const item of items) {
            if (!item.id) continue
            if (index.has(item.id)) {
                throw new Error(`Duplicate learning content ID: ${item.id}`)
            }
            index.set(item.id, {
                contentId: item.id,
                contentType: source.contentType,
                topicId: source.topic.value,
                topicLabel: source.topic.label,
                item,
            })
        }
    }

    return index
}

export function getCatalogIndex() {
    catalogIndexPromise ??= buildCatalogIndex()
    return catalogIndexPromise
}

export async function resolveLearningContent(contentId: string) {
    return (await getCatalogIndex()).get(contentId) ?? null
}

export async function resolveLearningContents(contentIds: Iterable<string>) {
    const index = await getCatalogIndex()
    return [...contentIds].flatMap((contentId) => {
        const resolved = index.get(contentId)
        return resolved ? [resolved] : []
    })
}

export async function listLearningContentIds(contentType: LearningContentType) {
    const index = await getCatalogIndex()
    return [...index.values()]
        .filter((entry) => entry.contentType === contentType)
        .map((entry) => entry.contentId)
}

export function displayText(item: LearningItem) {
    return isSentenceItem(item) ? item.sentence : item.word
}

export const catalogRepository = {
    loadTopic(skill: SkillId, topicId: string, level?: CefrLevel) {
        return loadCatalog(skill, topicId, level)
    },
    listTopics(skill: SkillId) {
        return skill === 'vocabulary' ? vocabularyTopics : sentenceTopics
    },
    async count(skill: SkillId, topicId: string, level?: CefrLevel) {
        return (await loadCatalog(skill, topicId, level)).length
    },
    resolveById: resolveLearningContent,
    resolveMany: resolveLearningContents,
}
