/**
 * 文本块
 * @param content - 文本内容
 * @param metadata - 元数据
 * @property index - chunk 在原文中的序号
 * @property startChar - 在原文中的起始字符位置
 * @property endChar - 结束字符位置
 * @property [key: string]: unknown - 允许附加额外元数据
 */
export interface Chunk {
    content: string;
    metadata: {
        index: number; // chunk 在原文中的序号
        startChar: number; // 在原文中的起始字符位置
        endChar: number; // 结束字符位置
        [key: string]: unknown; // 允许附加额外元数据
    };
}

/**
 * 核心切片算法：递归字符切分
 * @param text - 文本
 * @param options - 选项
 * @property chunkSize - 每个 chunk 的目标字符数
 * @property chunkOverlap - 相邻 chunk 的重叠字符数
 * @property separators - 分隔符列表（优先级从高到低）
 * @property metadata - 附加给所有 chunk 的元数据
 * @returns - 文本块列表
 * @example
 * const text = "Hello, world!";
 * const chunks = recursiveChunker(text, { chunkSize: 10, chunkOverlap: 2 });
 * console.log(chunks); // [{ content: 'Hello, world!', metadata: { index: 1, startChar: 0, endChar: 12, [key: string]: unknown } }]
 */
export function recursiveChunker(
    text: string,
    options: {
        chunkSize?: number;
        chunkOverlap?: number;
        separators?: string[];
        metadata?: Record<string, unknown>;
    } = {}
): Chunk[] {
    const { chunkSize = 1000, chunkOverlap = 200, separators = ["\n\n", "\n", "。", ".", "！", "!", "？", "?", "，", ",", " "], metadata = {} } = options;

    if (chunkOverlap >= chunkSize) {
        throw new Error(`chunkOverlap(${chunkOverlap}) 必须小于 chunkSize(${chunkSize})`);
    }

    // ── 第一阶段：把文本拆散成尽量小的段落 ──────────────────
    // 你的逻辑：逐个分隔符尝试，能切就切，最终 merged 是最细粒度的片段数组
    let merged: string[] = [];
    for (const sep of separators) {
        if (merged.length === 0) {
            if (sep !== "" && !text.includes(sep)) {
                continue;
            }
            // 用第一个有效分隔符做初次切分
            merged = sep === "" ? text.split("") : text.split(sep);
            continue; // 注意：初次切完要 continue，不能再对自己切一次
        }

        // 对已有的每个段落，尝试用当前分隔符继续细切
        const newMerged: string[] = [];
        for (const part of merged) {
            if (part.length > chunkSize && part.includes(sep)) {
                // 这一段还是太大，而且包含当前分隔符 → 继续切
                const parts = sep === "" ? part.split("") : part.split(sep);
                newMerged.push(...parts);
            } else {
                // 够小了，或者没有这个分隔符 → 保持原样
                newMerged.push(part);
            }
        }
        merged = newMerged;

        // 如果所有段落都已经 <= chunkSize，提前结束，不必继续切
        if (merged.every((p) => p.length <= chunkSize)) break;
    }

    // 清理：过滤空字符串和纯空白
    const segments = merged.map((s) => s.trim()).filter((s) => s.length > 0);

    // ── 第二阶段：把小段重新拼合成 chunk ─────────────────────
    // 规则：
    //   - 一直往 current 里追加，直到放不下为止
    //   - 放不下时保存 current，然后带着 overlap 开始新的 current
    const rawChunks: string[] = [];
    let current = "";

    for (const seg of segments) {
        // 试着把当前段拼进来
        const candidate = current.length > 0 ? current + " " + seg : seg;

        if (candidate.length <= chunkSize) {
            // 放得下，继续拼
            current = candidate;
        } else {
            // 放不下了
            if (current.length > 0) {
                rawChunks.push(current);

                // ── overlap 处理 ──────────────────────────────
                // 从 current 的尾部取 chunkOverlap 个字符作为下一个 chunk 的开头
                // 目的：避免信息在切割边界处断裂
                //
                // 例子（chunkOverlap=20）：
                //   current = "...非常擅长写代码，他曾经"
                //   overlap  =         "，他曾经"         ← 这部分会出现在下一个 chunk 的开头
                //   next    = "，他曾经 + 新内容..."
                const overlap = chunkOverlap > 0 ? current.slice(-chunkOverlap) : "";
                current = overlap.length > 0 ? overlap + " " + seg : seg;
            } else {
                // current 是空的但单个 seg 本身就超过 chunkSize
                // 没办法，只能硬放进去（保证不丢内容）
                rawChunks.push(seg);
                current = "";
            }
        }
    }

    // 别忘了最后还剩在 current 里没存的部分
    if (current.trim().length > 0) {
        rawChunks.push(current.trim());
    }

    // ── 第三阶段：计算每个 chunk 在原文中的位置，组装返回值 ──
    let cursor = 0;
    return rawChunks.map((content, index) => {
        // 从 cursor 开始在原文中找这段内容的位置
        const startChar = text.indexOf(content.trim(), cursor);
        // indexOf 找不到（理论上不应该）就用 cursor 兜底
        const resolvedStart = startChar === -1 ? cursor : startChar;
        const endChar = resolvedStart + content.length;
        cursor = resolvedStart + 1; // 下次从这里继续找，避免重复匹配

        return {
            content: content.trim(),
            metadata: {
                ...metadata,
                index,
                startChar: resolvedStart,
                endChar
            }
        };
    });
}

/**
 * 句子切分器（更细粒度的文本块）
 * @param text - 文本
 * @param options - 选项
 * @property sentencesPerChunk - 每个 chunk 的句子数
 * @property overlap - 重叠句子数
 * @returns - 文本块列表
 * @example
 * const text = "Hello, world! This is a test.";
 * const chunks = sentenceChunker(text, { sentencesPerChunk: 5, overlap: 1 });
 * console.log(chunks); // [{ content: 'Hello, world! This is a test.', metadata: { index: 1, startChar: 0, endChar: 27, sentenceStart: 0, sentenceEnd: 27 } }]
 */
export function sentenceChunker(
    text: string,
    options: {
        sentencesPerChunk?: number;
        overlap?: number; // 重叠句子数
    } = {}
): Chunk[] {
    const { sentencesPerChunk = 5, overlap = 1 } = options;

    if (overlap >= sentencesPerChunk) {
        throw new Error(`overlap(${overlap}) 必须小于 sentencesPerChunk(${sentencesPerChunk})`);
    }

    // 简单的句子分割（支持中英文）
    const sentences = text
        .split(/(?<=[。！？.!?])\s+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 0);

    const chunks: Chunk[] = [];
    let startIndex: number = 0;
    for (let i = 0; i < sentences.length; i += sentencesPerChunk - overlap) {
        const slice = sentences.slice(i, i + sentencesPerChunk);
        const realSlice = slice.slice(0, sentencesPerChunk - overlap);
        const content = slice.join(" ");

        chunks.push({
            content,
            metadata: {
                index: chunks.length,
                startChar: startIndex,
                endChar: startIndex + content.length,
                sentenceStart: i,
                sentenceEnd: i + slice.length
            }
        });
        startIndex = startIndex + realSlice.join(" ").length;
    }
    return chunks;
}
