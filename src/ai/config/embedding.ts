import { Embeddings, type EmbeddingsParams } from "@langchain/core/embeddings";

const GEMINI_EMBEDDING_MODEL = "gemini-embedding-2";

/** Gemini embedding dimension (matches existing 1024-dim vector index; MRL supports up to 3072). */
export const EMBEDDING_DIMENSION = 1024;

type GeminiEmbeddingResponse = {
  embedding?: { values?: number[] };
  embeddings?: { values?: number[] }[];
};

class GeminiEmbeddings extends Embeddings {
  constructor(fields: EmbeddingsParams = {}) {
    super(fields);
  }

  async embedQuery(text: string): Promise<number[]> {
    const vector = await this.requestEmbedding(
      `task: search result | query: ${text}`,
    );
    return vector;
  }

  async embedDocuments(documents: string[]): Promise<number[][]> {
    if (documents.length === 0) return [];

    return this.requestBatch(
      documents.map((document) => `title: none | text: ${document}`),
    );
  }

  private async requestEmbedding(text: string): Promise<number[]> {
    const data = await this.post<GeminiEmbeddingResponse>("embedContent", {
      content: { parts: [{ text }] },
      outputDimensionality: EMBEDDING_DIMENSION,
    });

    const values = data.embedding?.values ?? [];
    if (values.length !== EMBEDDING_DIMENSION) {
      throw new Error(
        `Gemini embedding returned ${values.length} dimensions, expected ${EMBEDDING_DIMENSION}`,
      );
    }
    return values;
  }

  private async requestBatch(texts: string[]): Promise<number[][]> {
    const data = await this.post<GeminiEmbeddingResponse>("batchEmbedContents", {
      requests: texts.map((text) => ({
        model: `models/${GEMINI_EMBEDDING_MODEL}`,
        content: { parts: [{ text }] },
        outputDimensionality: EMBEDDING_DIMENSION,
      })),
    });

    const vectors = (data.embeddings ?? []).map((item) => item.values ?? []);
    const invalid = vectors.find((vector) => vector.length !== EMBEDDING_DIMENSION);
    if (vectors.length !== texts.length || invalid) {
      throw new Error("Gemini batch embedding returned an unexpected vector size");
    }
    return vectors;
  }

  private async post<T>(method: string, body: unknown): Promise<T> {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not set");
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_EMBEDDING_MODEL}:${method}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(body),
      },
    );

    if (!response.ok) {
      const details = await response.text();
      throw new Error(
        `Gemini embeddings failed (${response.status}): ${details}`,
      );
    }

    return (await response.json()) as T;
  }
}

const embeddings = new GeminiEmbeddings();

export default embeddings;
