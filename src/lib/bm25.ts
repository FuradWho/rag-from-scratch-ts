// ──────────────────────────────────────────────────────────
// BM25 算法原理：
//
// 给定查询 q 和文档 d，BM25 分数：
// score(d, q) = Σᵢ IDF(qᵢ) × (tf(qᵢ,d) × (k1+1)) / (tf(qᵢ,d) + k1×(1-b+b×|d|/avgdl))
//
// IDF：逆文档频率，出现在越多文档中的词，权重越低（如 "the"）
// tf：词频，词在文档中出现越多，得分越高
// k1：控制词频饱和度（一般取 1.2~2.0）
// b：控制文档长度归一化程度（一般取 0.75）
// ──────────────────────────────────────────────────────────

export class BM25 {
    private docs: string[][] = []; // 分词后的文档
    private df: Map<string, number>; // 文档频率
    private avgdl: number = 0; // 平均文档长度
    private N: number = 0; // 文档总数

    constructor(
        private readonly k1: number = 1.5,
        private readonly b: number = 0.75
    ) {
        this.df = new Map();
    }

    // 简单分词（支持中英文）
    private tokenize(text: string): string[] {
        return (
            text
                .toLowerCase()
                // 中文按字切分，英文按单词切分
                .replace(/[\u4e00-\u9fa5]/g, (char) => ` ${char} `)
                .split(/\s+/)
                .filter((t) => t.length > 0)
        );
    }

    // 建立索引
    index(texts: string[]): void {
        this.N = texts.length;
        this.docs = texts.map((t) => this.tokenize(t));
        this.df = new Map();

        let totalLen = 0;
        for (const doc of this.docs) {
            totalLen += doc.length;
            // 计算每个词在多少个文档中出现（用 Set 去重）
            const seen = new Set(doc);
            for (const term of seen) {
                this.df.set(term, (this.df.get(term) ?? 0) + 1);
            }
        }

        this.avgdl = totalLen / this.N;
    }

    // 计算 IDF（逆文档频率）
    private idf(term: string): number {
        const df = this.df.get(term) ?? 0;
        // 经典 BM25 IDF 公式（加平滑防止除零）
        return Math.log((this.N - df + 0.5) / (df + 0.5) + 1);
    }

    // 对单个文档计算 BM25 分数
    private scoreDoc(docTokens: string[], queryTokens: string[]): number {
        const docLen = docTokens.length;
        // 计算文档中每个词的词频
        const tf = new Map<string, number>();
        for (const token of docTokens) {
            tf.set(token, (tf.get(token) ?? 0) + 1);
        }

        let score = 0;
        for (const term of queryTokens) {
            const termTF = tf.get(term) ?? 0;
            if (termTF === 0) continue; // 文档中没有这个词

            const idf = this.idf(term);
            // BM25 词频归一化公式
            const numerator = termTF * (this.k1 + 1);
            const denominator = termTF + this.k1 * (1 - this.b + this.b * (docLen / this.avgdl));
            score += idf * (numerator / denominator);
        }
        return score;
    }

    // 检索：返回 top-k 最相关文档的下标和分数
    search(query: string, k: number = 5): Array<{ index: number; score: number }> {
        const queryTokens = this.tokenize(query);
        const scores = this.docs.map((doc, index) => ({
            index,
            score: this.scoreDoc(doc, queryTokens)
        }));

        return scores
            .filter((s) => s.score > 0) // 只返回有分数的
            .sort((a, b) => b.score - a.score)
            .slice(0, k);
    }
}
