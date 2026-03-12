import { sentenceChunker } from "./lib/chunker.js";
import { buildIndex } from "./part1-basic.js";

const text = `
第一段：Task Decomposition 是将复杂任务分解为子任务的技术。
在 LLM agent 中非常常见。

第二段：Tree of Thoughts 是 Task Decomposition 的扩展。
它维护多个思考分支，并用搜索算法找最优路径。

第三段：ReAct 让 LLM 交替进行推理和行动。
先推理，再选择行动，再观察结果，再继续推理。
`.trim();

const chunks = sentenceChunker(text, {
    sentencesPerChunk: 3,
    overlap: 1
});

console.log(chunks);

const store = await buildIndex(text);
console.log(store.getAll());
