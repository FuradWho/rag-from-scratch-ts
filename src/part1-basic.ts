import * as dotenv from "dotenv";
import { recursiveChunker, sentenceChunker } from "./lib/chunker.js";
import { VectorStore } from "./lib/vector-store.js";
import { GoogleGenerativeAI, TaskType, type EmbedContentRequest } from "@google/generative-ai";
dotenv.config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
// 默认用兼容 v1beta 的老 embedding 模型，允许通过环境变量覆盖
const EMBEDDING_MODEL = process.env.GEMINI_EMBEDDING_MODEL ?? "gemini-embedding-001";

export async function buildIndex(text: string): Promise<VectorStore> {
    console.log("📄 切片中...");
    const chunks = sentenceChunker(text, {
        sentencesPerChunk: 3,
        overlap: 1
    });
    console.log(`   生成了 ${chunks.length} 个 chunk`);

    console.log("🔢 Embedding 中...");
    // 批量 embedding，比逐条调用更高效
    const model = genAI.getGenerativeModel({ model: EMBEDDING_MODEL });

    const requests: EmbedContentRequest[] = chunks.map((c) => ({
        content: {
            role: "content",
            parts: [{ text: c.content }]
        },
        // 经过优化以评估文本相似度的嵌入
        taskType: TaskType.SEMANTIC_SIMILARITY
    }));
    const embeddings = await model.batchEmbedContents({ requests });

    const store = new VectorStore();
    for (const [index, chunk] of chunks.entries()) {
        store.add(chunk, embeddings.embeddings[index]!.values);
    }
    console.log(`向量库大小: ${store.size()}`);

    return store;
}
