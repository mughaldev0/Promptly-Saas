/** Public API barrel for the context & history engine. */

export * from "./types";
export { createId } from "./ids";
export { DEFAULT_CONFIG, makeBudgetPlan, type ContextConfig } from "./config";
export { contextBus, EventBus, type ContextEvents } from "./events";
export { getTokenCounter, setTokenCounter, estimateCounter, estimateTokens, makeTokenCounter, type TokenCounter } from "./tokens";
export {
  getStore,
  setStore,
  resetStore,
  MemoryConversationStore,
  LocalConversationStore,
  migrate,
  CURRENT_SCHEMA_VERSION,
  type ConversationStore,
  type MemoryFact,
  type StoredConversation,
} from "./store";
export { ConversationHistory, type AppendInput } from "./history/history";
export { getConversation, peekConversation, persist, unloadConversation } from "./history/manager";
export { getPath, childrenOf, descendantsOf, naturalLeaf } from "./history/tree";
export {
  getStrategy,
  slidingWindowStrategy,
  summarizeStrategy,
  hybridStrategy,
  mockSummarizer,
  toUnits,
  unitSignature,
  type HistoryUnit,
  type TrimInput,
  type TrimResult,
  type TrimStrategy,
} from "./strategies";
export { buildSystemText, buildSystemLayer, type SystemLayerResult } from "./layers/system";
export { renderProjectLayer, type ProjectFacts } from "./layers/project";
export { renderChainLayer, serializeNode, relevanceScore } from "./layers/chain";
export { renderMemoryLayer } from "./layers/memory";
export { renderRetrievalLayer, type RetrievedSnippet } from "./layers/retrieval";
export { buildContext, type BuildContextInput } from "./builder/context-builder";
export { explainContext, type ExplainReport } from "./builder/explain";
export { truncateToCap } from "./builder/budget";
export { toLangChainMessages, toOpenAIMessages, toAnthropicMessages } from "./serialize";
export type { OpenAIMessage, AnthropicRequest, AnthropicMessage, AnthropicContentBlock } from "./serialize";
export { MockChatModel, type MockModelOptions } from "./model/mock";
export { fromLangChainModel } from "./model/langchain";
export { getModel, setModel, resetModel } from "./model/registry";
export type { ChatModel, ModelChunk, ModelResult } from "./model/types";
export {
  composeMiddleware,
  runRequest,
  isDuplicate,
  resetPipelineState,
  redactText,
  isRetryable,
  mergeSignals,
  type RunningRequest,
  type Middleware,
  type PipelineEvent,
  type PipelineState,
  type RequestResult,
  type RunRequestInput,
} from "./pipeline";
