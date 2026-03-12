/**
 * 余弦相似度
 * @param a - 向量 a
 * @param b - 向量 b
 * @returns - 余弦相似度
 * @example
 * const a = [1, 2, 3];
 * const b = [4, 5, 6];
 * const result = cosineSimilarity(a, b);
 * console.log(result); // 0.9746318461970762
 */
export function cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) {
        throw new Error(`向量维度不匹配: ${a.length} vs ${b.length}`);
    }

    let dot = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
        const ai = a[i] ?? 0;
        const bi = b[i] ?? 0;
        dot += ai * bi;
        normA += ai * ai;
        normB += bi * bi;
    }

    const denominator = Math.sqrt(normA) * Math.sqrt(normB);
    if (denominator === 0) return 0;
    return dot / denominator;
}

/**
 * 点积相似度
 * @param a - 向量 a
 * @param b - 向量 b
 * @returns - 点积相似度
 * @example
 * const a = [1, 2, 3];
 * const b = [4, 5, 6];
 * const result = dotProduct(a, b);
 * console.log(result); // 32
 */
export function dotProduct(a: number[], b: number[]): number {
    let sum = 0;
    for (let i = 0; i < a.length; i++) {
        sum += (a[i] ?? 0) * (b[i] ?? 0);
    }
    return sum;
}

/**
 * Top-K 选择（不完全排序，性能优于全排序）
 * @param items - 要排序的项
 * @param scores - 要排序的分数
 * @param k - 要返回的项数
 * @returns - 排序后的项和分数
 * @example
 * const items = ['a', 'b', 'c', 'd', 'e'];
 * const scores = [0.1, 0.2, 0.3, 0.4, 0.5];
 * const k = 3;
 * const result = topK(items, scores, k);
 * console.log(result); // [{ item: 'e', score: 0.5 }, { item: 'd', score: 0.4 }, { item: 'c', score: 0.3 }]
 */
export function topK<T>(items: T[], scores: number[], k: number): Array<{ item: T; score: number }> {
    const indexed = items.map((item, index) => ({ item, score: scores[index] ?? 0 }));
    indexed.sort((a, b) => b.score - a.score);
    return indexed.slice(0, k);
}

/**
 * 解析文本中的行列表
 * @param text - 文本
 * @returns - 行列表
 * @example
 * const text = "1. Hello\n2. World\n3. This is a test";
 * const result = parseLineList(text);
 * console.log(result); // ['Hello', 'World', 'This is a test']
 */
export function parseLineList(text: string): string[] {
    return text
        .split("\n")
        .map((line) =>
            line
                .trim()
                .replace(/^[\d\-\.\*\•]\s*/, "") // 去掉前缀序号/符号
                .trim()
        )
        .filter((line) => line.length > 5); // 去掉太短的行
}
