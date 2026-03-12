import { cosineSimilarity, topK } from "./utils.js";
import type { Chunk } from "./chunker.js";

/**
 * 存储的 chunk
 * @property embedding - 向量
 * @property id - 唯一标识
 */
export interface StoredChunk extends Chunk {
    embedding: number[];
    id: string;
}

/**
 * 搜索结果
 * @property chunk - 存储的 chunk
 * @property score - 相似度分数
 */
export interface SearchResult {
    chunk: StoredChunk;
    score: number;
}

export class VectorStore {
    private store: StoredChunk[] = [];
    private idCounter: number = 0;

    // 添加单个 chunk（带 embedding）
    add(chunk: Chunk, embedding: number[]): number {
        const id = this.idCounter++;
        this.store.push({
            ...chunk,
            embedding,
            id: id.toString()
        });
        return id;
    }

    /**
     * 核心检索：计算查询向量和所有存储向量的相似度，返回 top-k
     * @param queryEmbedding - 查询向量
     * @param k
     */
    search(queryEmbedding: number[], k: number = 5): SearchResult[] {
        if (this.store.length === 0) return [];

        const scores = this.store.map((chunk) => cosineSimilarity(queryEmbedding, chunk.embedding));
        return topK(this.store, scores, k).map(({ item, score }) => ({
            chunk: item,
            score
        }));
    }

    /**
     * 基于 MMR 的检索：返回多样性更高的结果
     * @param queryEmbedding - 查询向量
     * @param k - 返回的 chunk 数量
     * @param fetchK - 候选集数量
     * @param lambda - MMR 参数
     * @returns - 搜索结果
     */
    searchMMR(queryEmbedding: number[], k: number = 5, fetchK: number = 20, lambda: number = 0.5): SearchResult[] {
        if (this.store.length === 0) return [];

        // 1. 选出候选集
        const candidates = this.search(queryEmbedding, fetchK);
        if (candidates.length <= k) return candidates;

        const selected: SearchResult[] = []; // 已选集合 S
        const remaining = [...candidates]; // 候选池 C\S

        // ── 第一步：直接选相关性最高的那个
        remaining.sort((a, b) => b.score - a.score);
        selected.push(remaining.shift()!);

        /**
         * 
         * 已知：候选池 C（全部检索到的 chunk），已选集合 S（初始为空），要选 k 个
            （1）第一步：
                从候选池里选出和 query 最相似的那个 chunk，直接放进 S。

            （2）第二步（循环 k-1 次）：
                对候选池里剩下的每个 chunk，计算一个"MMR 分数"：

                    MMR 分数 = λ × 和 query 的相似度
                            - (1-λ) × 和已选集合S中最相似chunk的相似度

                选 MMR 分数最高的那个放进 S，从候选池移除。

            （3）第三步：
                重复第二步，直到选满 k 个。
         * 
         */

        // ── 第二步：循环选剩余 k-1 个
        while (selected.length < k && remaining.length > 0) {
            let bestScore = -Infinity;
            let bestIdx = 0;

            // 计算每个候选 chunk 的 MMR 分数
            for (let i = 0; i < remaining.length; i++) {
                const candidate = remaining[i]!;

                // 如果已选集合中已包含该 chunk，则跳过
                if (selected.some((s) => s.chunk.id === candidate.chunk.id)) continue;

                // 计算和已选集合中最相似的那个的相似度（冗余度）
                const maxRedundancy = Math.max(...selected.map((s) => cosineSimilarity(candidate.chunk.embedding, s.chunk.embedding)));

                // MMR 分数
                const mmrScore =
                    lambda * candidate.score - // 相关性项
                    (1 - lambda) * maxRedundancy; // 多样性惩罚项

                if (mmrScore > bestScore) {
                    bestScore = mmrScore;
                    bestIdx = i;
                }
            }
            // 把分数最高的移入已选集合
            selected.push(remaining[bestIdx]!);
            remaining.splice(bestIdx, 1);
        }

        return selected;
    }

    // 获取所有文档（调试用）
    getAll(): StoredChunk[] {
        return [...this.store];
    }

    size(): number {
        return this.store.length;
    }
}
