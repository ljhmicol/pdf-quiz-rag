"""In-memory TF-IDF vectorization + numpy cosine similarity.
No external embedding API call needed -> retrieval works identically in MOCK_MODE and
real-LLM mode, and costs nothing per request."""
import re
import numpy as np

_TOKEN_RE = re.compile(r"[a-zA-Z0-9가-힣]+")


def tokenize(text: str) -> list[str]:
    return _TOKEN_RE.findall(text.lower())


class TfidfIndex:
    def __init__(self, chunks: list[dict]):
        self.chunks = chunks
        self.vocab: dict[str, int] = {}
        docs_tokens = [tokenize(c["text"]) for c in chunks]

        for tokens in docs_tokens:
            for t in set(tokens):
                if t not in self.vocab:
                    self.vocab[t] = len(self.vocab)

        n_docs = len(chunks)
        n_terms = len(self.vocab)
        df = np.zeros(n_terms)
        tf_matrix = np.zeros((n_docs, n_terms), dtype=np.float32)

        for i, tokens in enumerate(docs_tokens):
            if not tokens:
                continue
            counts: dict[str, int] = {}
            for t in tokens:
                counts[t] = counts.get(t, 0) + 1
            for t, c in counts.items():
                idx = self.vocab[t]
                tf_matrix[i, idx] = c / len(tokens)
            for t in counts:
                df[self.vocab[t]] += 1

        idf = np.log((1 + n_docs) / (1 + df)) + 1.0
        self.idf = idf
        tfidf = tf_matrix * idf
        norms = np.linalg.norm(tfidf, axis=1, keepdims=True)
        norms[norms == 0] = 1.0
        self.matrix = tfidf / norms

    def _vectorize_query(self, query: str) -> np.ndarray:
        tokens = tokenize(query)
        vec = np.zeros(len(self.vocab), dtype=np.float32)
        if not tokens:
            return vec
        counts: dict[str, int] = {}
        for t in tokens:
            if t in self.vocab:
                counts[t] = counts.get(t, 0) + 1
        for t, c in counts.items():
            idx = self.vocab[t]
            vec[idx] = (c / len(tokens)) * self.idf[idx]
        norm = np.linalg.norm(vec)
        if norm > 0:
            vec = vec / norm
        return vec

    def search(self, query: str, top_k: int) -> list[dict]:
        if self.matrix.shape[0] == 0 or self.matrix.shape[1] == 0:
            return self.chunks[:top_k]
        qvec = self._vectorize_query(query)
        if not np.any(qvec):
            # fallback: no overlapping vocab terms, just return first chunks spread across doc
            return self.chunks[:top_k]
        sims = self.matrix @ qvec
        top_idx = np.argsort(-sims)[:top_k]
        return [self.chunks[i] for i in top_idx]


def _dedup_key(c: dict) -> tuple:
    return (c["page"], c["text"][:30])


def select_context_chunks(chunks: list[dict], top_k: int, num_buckets: int = 6) -> list[dict]:
    """균등 샘플링 검색: 문서를 페이지 순서대로 num_buckets개 구간(초반~후반)으로 나누고
    각 구간에서 할당량만큼 대표 청크를 뽑는다.

    순수 top-K TF-IDF만 쓰면 특정 키워드가 몰린 몇 페이지(예: p.12~14)로 결과가 쏠리는
    문제가 생긴다 -- 37페이지 문서에서 실제로 관찰됨. 페이지 구간별로 할당량을 먼저
    고정해두면, 그 쏠림이 구조적으로 불가능해진다. 구간 내부에서는 그 구간을 대표하는
    청크를 고르기 위해 TF-IDF 유사도를 그대로 사용한다."""
    if not chunks:
        return []
    if len(chunks) <= top_k:
        return chunks

    pages = sorted({c["page"] for c in chunks})
    n_pages = len(pages)
    num_buckets = max(1, min(num_buckets, top_k, n_pages))

    # 페이지를 순서대로 num_buckets개 구간으로 분할 (각 페이지가 정확히 한 구간에 속함)
    bucket_of_page = {p: min(num_buckets - 1, (i * num_buckets) // n_pages) for i, p in enumerate(pages)}

    buckets: list[list[dict]] = [[] for _ in range(num_buckets)]
    for c in chunks:
        buckets[bucket_of_page[c["page"]]].append(c)

    base_quota = top_k // num_buckets
    extra = top_k - base_quota * num_buckets
    quotas = [base_quota + (1 if i < extra else 0) for i in range(num_buckets)]

    selected: list[dict] = []
    seen: set[tuple] = set()
    leftover_quota = 0
    for bucket_chunks, quota in zip(buckets, quotas):
        quota += leftover_quota
        leftover_quota = 0
        if not bucket_chunks or quota <= 0:
            leftover_quota = quota
            continue
        if len(bucket_chunks) <= quota:
            picked = bucket_chunks
        else:
            # 구간 내부에서는 그 구간 자체를 대표하는 청크를 TF-IDF로 고른다
            index = TfidfIndex(bucket_chunks)
            query = " ".join(c["text"] for c in bucket_chunks)[:4000]
            picked = index.search(query, quota)
        for c in picked:
            key = _dedup_key(c)
            if key not in seen:
                seen.add(key)
                selected.append(c)
        leftover_quota = quota - len(picked)

    # 뒤쪽까지 다 채웠는데도 할당량이 남으면(앞 구간이 텅 비었던 경우 등) 전체 청크에서 보충
    if len(selected) < top_k:
        for c in chunks:
            if len(selected) >= top_k:
                break
            key = _dedup_key(c)
            if key not in seen:
                seen.add(key)
                selected.append(c)

    return selected[:top_k]
