# 🎓 Presentation Study Guide
## "Retrieval-Augmented Hyperparameter Inference System for BERT Fine-Tuning Papers"
### Your Sections: Paper 1, 2, 3 | System Architecture | Gantt Chart | Applications

---

# 📌 QUICK ORIENTATION — What is This Project?

The project solves a real problem: **many AI research papers don't fully report the hyperparameters they used when fine-tuning BERT** (settings like learning rate, batch size, optimizer, etc.). Without these, you can't reproduce their results. The team built an **automated system** that:
1. Reads a research paper PDF
2. Detects what's missing
3. Searches a database of 300 verified papers to find similar experiments
4. **Infers** the missing values using statistics
5. Validates the inferred values against known BERT rules
6. Outputs a ready-to-run Jupyter Notebook

---

# 📚 SECTION 1: YOUR THREE LITERATURE SURVEY PAPERS

---

## 📄 PAPER 1 — "LLM-Based Information Extraction to Support Scientific Literature Research and Publication Workflows"
**Authors:** Samy Ateia, Udo Kruschwitz, et al. | **Published:** TPDL 2025, Springer CCIS

### What Problem Does It Solve?
Scientific publications are growing at a massive rate (59% growth globally per year). It's nearly impossible for researchers to read everything in their field. Important knowledge gets buried. The paper asks: *Can LLMs automatically extract key concepts from papers to make them more discoverable?*

### What Did They Do?
- Built a system where you upload a paper and ask predefined or custom questions
- The LLM reads the paper and returns a **structured JSON answer** with reasoning, context, and answer
- Used **zero-shot** (no examples given) and **few-shot** (3 examples given) learning
- Tested 4 models: Qwen-2.5-72B, Llama-3.3-70B, Gemini 1.5 Flash, Gemini 1.5 Flash 8B

### Dataset & Evaluation
- **122 papers** from Business Process Management (BPM) conferences (2019–2023)
- **Three types of metrics:**
  - *Categorical targets* (Yes/No/specific): ExactAcc — Jaccard similarity ≥ 0.8
  - *Binary targets*: BinF1 (macro-averaged F1)
  - *Free-text targets*: BERTScore (semantic similarity)

### Key Results (Table 1 from paper)
| Model | ExactAcc | BinF1 | BERT_F1 | Overall |
|-------|----------|-------|---------|---------|
| Qwen-2.5-72B (3-shot) | 0.249 | 0.594 | 0.863 | **0.569** |
| Llama-3.3-70B (0-shot) | 0.212 | 0.556 | 0.877 | 0.548 |
| Gemini Flash (0-shot) | 0.183 | 0.390 | 0.883 | 0.486 |

- **BERTScore ≈ 0.90** → models understand the meaning of text well
- **ExactAcc < 0.25** → models struggle with exact structured extraction
- Few-shot improves categorical outputs but can hurt binary classification (class bias)
- Open-weight models (Qwen, Llama) outperformed commercial Gemini models tested

### Limitations
- Poor structured extraction accuracy
- No validation mechanism
- Limited traceability (can't trace where the answer came from in the source text)
- User study revealed people want to compare multiple papers, not just extract from one

### How It Connects to YOUR Project (the Gap)
> This paper **only extracts** — it cannot retrieve related papers, infer missing values, or validate what it found. Your project **extends this** with RAG (Retrieval-Augmented Generation), statistical inference, and domain-specific validation.

### 🔥 Tricky Questions You Might Get
**Q: Why did few-shot improve ExactAcc but hurt BinF1?**
A: Few-shot examples introduce a class bias — if 2 out of 3 examples are "yes," the model tends to lean toward "yes" for binary questions. But for free-text and categorical extraction, examples help the model understand the expected *format*.

**Q: Why do open-source models outperform Gemini here?**
A: The Gemini Flash models are likely smaller in parameter count than Qwen/Llama 70B models. Larger models generally have better instruction-following.

**Q: What is BERTScore?**
A: It measures semantic similarity between the predicted text and the correct answer using BERT embeddings — rather than exact word matching. A score of ~0.90 means the meaning is captured even if the exact words differ.

---

## 📄 PAPER 2 — "Structured Information Extraction from Scientific Text with Large Language Models"
**Authors:** John Dagdelen, Alexander Dunn, et al. | **Published:** Nature Communications, 2024

### What Problem Does It Solve?
Traditional NER (Named Entity Recognition) tags individual words (e.g., "LiCoO2" = material). But scientific relationships are *complex and hierarchical* — e.g., "zinc oxide nanoparticles used as a photocatalyst at 350K." You can't break this into simple pairs. The paper asks: *Can we fine-tune LLMs to extract complex, nested, hierarchical relationships in one shot?*

### What Did They Do? (The LLM-NERRE Method)
- Fine-tuned **GPT-3** and **Llama-2** (70B) on ~400–650 annotated text examples
- Input: A research paper abstract or sentence
- Output: A **structured JSON document** capturing entities AND their relationships
- The JSON schema is defined by the user — the LLM learns to fill it in
- Also tested **English sentence** output schemas (more natural language-like)

### Three Tasks in Materials Science
1. **Solid-state Doping:** Find host materials and dopants, and which dopant goes with which host
2. **Metal-Organic Frameworks (MOFs):** Extract MOF name, formula, applications, guest species
3. **General Materials Info:** Extract formula, name, structure/phase, application, description

### Key Results
| Task | Model | F1 (Exact Match) |
|------|-------|----------|
| Doping host-dopant | Llama-2 JSON | **0.821** ✅ (best) |
| General: formula-application | GPT-3 | 0.537 |
| MOF: name-application | GPT-3 | 0.573 |

- **Manual scoring** (human expert evaluates) is much higher: e.g., applications F1 = **0.832** vs exact match 0.537
- Why the gap? Exact match penalizes "Li-ion" vs "lithium-ion" — they're the same thing

### Human-in-the-Loop Annotation
- A partially-trained model pre-fills annotations; human corrects errors
- With 300 training examples, annotation time **drops by 57%** compared to starting from scratch

### Limitations
- LLMs can **hallucinate** (invent formulae not in the text)
- Token limits: long documents may get cut off
- JSON output may be malformed (~1% failure rate)
- Proprietary models (GPT-3) → reproducibility and security concerns

### How It Connects to YOUR Project (the Gap)
> This paper extracts structured info from *individual papers* but has no retrieval step, no inference, and no validation. Your system uses this kind of extraction as its **Module 1** (PDF Input Analyzer), and then adds 6 more modules on top.

### 🔥 Tricky Questions You Might Get
**Q: Why is Llama-2 better than GPT-3 on the doping task but worse on MOF/General?**
A: The doping task is simpler (sentence-level, clear entity types). GPT-3 handles abstract-level, complex hierarchical relationships better. Llama-2 with JSON schema excels at tightly defined, structured tasks.

**Q: What is the difference between exact match and manual scoring?**
A: Exact match penalizes any variation in wording ("silicon" vs "Si"). Manual scoring asks: did the model get the *right information*, regardless of how it was phrased? Manual scoring is more realistic.

**Q: What is NERRE?**
A: Named Entity Recognition and Relation Extraction — recognizing what the entities ARE and how they RELATE to each other, done jointly in one model pass.

**Q: Why use JSON output format?**
A: JSON is machine-readable, hierarchical, and parsable by downstream systems. It allows you to directly feed extracted data into databases, knowledge graphs, or further processing pipelines.

---

## 📄 PAPER 3 — "Dense Text Retrieval Based on Pretrained Language Models: A Survey"
**Authors:** Wayne Xin Zhao, Jing Liu, et al. | **Published:** ACM TOIS, February 2024

### What Problem Does It Solve?
Traditional search (like Ctrl+F or Google's early days) matches exact keywords. If a paper says "learning rate 2e-5" and you search for "training step size," it won't find it. The paper asks: *How can we use pretrained language models to build smarter, meaning-based search systems?*

### Core Concept: Dense Retrieval
- **Sparse Retrieval** (old way): BM25, TF-IDF — counts word matches (fast but dumb)
- **Dense Retrieval** (new way): Encode queries and documents as **dense vectors** in a semantic space, measure cosine similarity — finds meaning, not just words

### Two Main Architectures
1. **Cross-Encoder:** Concatenates query + document and runs them through BERT together. Very accurate but SLOW (can't pre-compute document embeddings)
2. **Bi-Encoder (Dual-Encoder):** Encodes query and document SEPARATELY. Fast — pre-compute all document embeddings offline, query is encoded at search time

In practice: **Bi-encoder for first-pass retrieval → Cross-encoder for reranking**. This is exactly what your system uses!

### Four Key Aspects Covered in the Survey
1. **Architecture:** How to design the network (bi-encoder vs cross-encoder, single vs multi-representation)
2. **Training:** How to train with negatives (in-batch, hard negatives, knowledge distillation)
3. **Indexing:** How to store and search vectors efficiently — **FAISS** (Flat, IVF, HNSW, Product Quantization)
4. **Integration:** How to combine retrieval with reranking in a pipeline

### Training Challenges
- **Large candidate space:** Millions of documents, can't compute similarity against all
- **Limited labeled data:** Few papers have complete relevance judgments
- **Pretraining-finetuning gap:** BERT's [CLS] token wasn't designed to summarize full documents

### Solutions
- **In-batch negatives:** Other documents in the same training batch serve as negatives
- **Hard negatives:** Intentionally pick similar-but-wrong documents to train on
- **Knowledge distillation:** Use a powerful cross-encoder as a "teacher" to improve bi-encoder

### Key Benchmarks
- **MS MARCO:** Web search queries + passages (500K+ training queries)
- **Natural Questions (NQ):** Google search queries + Wikipedia answers
- **BEIR:** Zero-shot benchmark across 18 diverse datasets

### How It Connects to YOUR Project (the Gap)
> This paper is the **theoretical foundation** for your system's retrieval module. Your system uses:
> - **Sentence-Transformer embeddings** (a type of bi-encoder) to embed papers into vectors
> - **FAISS IndexFlatIP** to search the 300-paper corpus with cosine similarity
> - A **4-level adaptive strategy** that progressively broadens search (S1→S2→S3→S4) when confidence is low — extending fixed retrieval with adaptive intelligence

### 🔥 Tricky Questions You Might Get
**Q: Why use FAISS over a regular database like PostgreSQL?**
A: FAISS is specialized for high-dimensional vector similarity search. A SQL database does exact lookups by ID; FAISS does approximate nearest-neighbor search across millions of 768-dimensional vectors in milliseconds.

**Q: What is FAISS IndexFlatIP?**
A: A FAISS index using exact Inner Product (dot product / cosine) similarity — no approximation, just brute-force but GPU-accelerated. "Flat" = no compression or clustering. Suitable for your 300-paper corpus (small enough for exact search).

**Q: Why does dense retrieval fail on zero-shot (BEIR benchmark)?**
A: Dense retrievers learn a specific semantic space from training data. When the domain shifts (e.g., trained on web search, tested on biomedical), the embedding space doesn't generalize. BM25 (sparse) doesn't need training and generalizes better.

**Q: What is the difference between BM25 and sentence-transformer embeddings?**
A: BM25 scores based on term frequency (how often query words appear). Sentence-transformers encode entire sentences as semantic vectors — finding documents that *mean* the same thing even with different words.

---

# 🏗️ SECTION 2: SYSTEM ARCHITECTURE (DEEP DIVE)
*This is your heaviest section — master it thoroughly*

---

## The Big Picture

The system has **8 modules** organized into **Offline Phase** and **Online (Real-time) Phase**.

```
OFFLINE PHASE → Build the knowledge base ONCE
ONLINE PHASE  → Run every time a user uploads a paper
```

---

## MODULE 0 — Corpus Builder (OFFLINE, run once)
**Purpose:** Build the searchable knowledge base

### 5 Steps:
1. **Query APIs** → Query Semantic Scholar for BERT fine-tuning papers using keyword filters → Get 1000+ paper IDs
2. **Download PDFs** → Use PyMuPDF to download top 400 PDFs; extract text + tables using pdfplumber
3. **Two-Pass LLM** → Pass 1: extract JSON of hyperparameters. Pass 2: verify completeness → Keep only 300 clean records
4. **Build FAISS Index** → Embed all 300 papers using Sentence-Transformers → Store as IndexFlatIP (cosine similarity)
5. **Compute R-Scores** → Assign each paper a "Reliability Score" based on completeness, citation count, venue quality → Store in MongoDB

**Output:** 
- **HyperBERT-Corpus** = 300 papers in MongoDB
- **FAISS Index** = 300 semantic vectors ready for similarity search

### Key Terms to Know
- **R-Score:** A weighted quality score for each paper in the corpus (how trustworthy its hyperparameters are)
- **Two-pass LLM:** First pass extracts; second pass verifies (catches errors, flags ambiguity)

---

## MODULE 1 — PDF Input Analyzer
**Purpose:** When user uploads a paper → extract all hyperparameters → flag what's missing

### How It Works:
1. **PDF Text Extraction** using PyMuPDF (body text) + pdfplumber (tables in the paper)
2. **LLM HP Extraction** → Two-pass: first extract JSON of hyperparameters, then verify
3. **JSON Schema Construction** → Fills in: learning_rate, batch_size, epochs, optimizer, weight_decay, warmup_steps, scheduler, etc.
4. **Missing HP Detection** → Any field that is null/vague → flagged → sent to Module 2

**Output:** Structured JSON + a `missing_params` list

### What Hyperparameters Are We Looking For?
- Learning rate (e.g., 2e-5)
- Optimizer (Adam vs AdamW)
- Batch size (e.g., 32)
- Number of epochs (e.g., 3)
- Warmup steps (typically 6–10% of total training steps)
- Weight decay (AdamW → usually non-zero; Adam → 0)
- Scheduler type (linear, cosine)
- Sequence length (e.g., 128 or 512)

---

## MODULE 2 — Completeness Checker & R-Score
**Purpose:** Determine if retrieval is needed

### Decision Logic:
- **Completeness Check:** Are all required hyperparameters present?
- **R-Score Computation:** How reliable are the found values? (based on corpus quality)
- **Decision:**
  - If NO missing params → skip to Module 7 (generate notebook directly)
  - If YES missing params → send to Module 3 (retrieval)

---

## MODULE 3 — Agentic Retrieval Engine ⭐ (CORE — Spend Most Time Here)
**Purpose:** For each missing hyperparameter, retrieve relevant papers and infer values

### ReAct-Style Loop: Thought → Action → Observation

The system follows the ReAct pattern (from Paper 8 in your literature survey):
- **Thought:** "I need the optimizer for a text classification task with BERT-base"
- **Action:** Query FAISS with S1 strategy (Task + Model + Dataset)
- **Observation:** Retrieved 15 papers — confidence is low (only 3 agree)
- **Thought:** "I need more evidence — expand to S2"

### Step 1 — Task-Aware Filter
Before even hitting FAISS, the system uses **SQLite** to pre-filter by task type and model. This narrows the search space so that FAISS retrieves more relevant results.

### Step 2 — FAISS Vector Retrieval
- Encodes the query using Sentence-Transformers
- Searches FAISS (cosine similarity) → returns **Top-K** most similar papers from the filtered corpus

### Step 3 — Metadata Aggregation
- Gathers hyperparameter values from all retrieved papers
- Pools them into a single **evidence pool** (unified collection of candidate values)

### Step 4 — Constraint-Aware Inference
- **Categorical values** (optimizer type, scheduler) → take the **Mode** (most common value)
- **Continuous values** (learning rate, weight decay) → take the **Weighted Median + IQR** (robust to outliers)
- Applies BERT-specific constraints (e.g., learning rate must be between 1e-6 and 5e-4)

### Step 5 — Confidence Calibration
- Calculates: `confidence = f(similarity score, variance of retrieved values, support_count)`
- If confidence ≥ threshold θ → **complete** → send to Module 4
- If confidence < threshold θ → **re-try with broader strategy**

---

## The Adaptive Strategy Loop (S1→S4)

This is the key innovation of the system. Instead of a fixed search, it **adapts**:

| Strategy | What It Searches | When Used |
|----------|-----------------|-----------|
| **S1 Narrow Match** | Task + Model + Dataset | First attempt (most specific) |
| **S2 Relaxed Match** | Task + Model only | If S1 confidence is low |
| **S3 Task Only** | Task dimension only | If S2 confidence is low |
| **S4 Global Fallback** | ALL 300 BERT papers | Last resort |

**Think of it like tightening/loosening a net:** Start with a fine net, catch specific fish. If you don't catch enough, use a bigger net.

---

## Live ArXiv / Semantic Scholar Fetch
- If even S4 gives low confidence AND evidence_count < N → trigger **live web fetch**
- Queries ArXiv or Semantic Scholar API asynchronously
- 60-second timeout
- Results added to the session pool (not permanently stored)

---

## MODULE 4 — Constraint-Aware Inference (Domain Rules)
**Purpose:** Apply BERT-specific knowledge to refine inferences

### Key BERT Rules (Domain Knowledge)
1. **Optimizer-Weight Decay Coupling:**
   - If optimizer = AdamW → Weight Decay > 0 (typically 0.01)
   - If optimizer = Adam → Weight Decay = 0
2. **Linear LR Scaling Rule:** LR2 = LR × (B2/B1) — if batch size doubles, scale learning rate
3. **Warmup Consistency:** Warmup steps = 6–10% of total training steps
4. **SeqLen vs Task:** Classification tasks → SeqLen ≤ 128; QA tasks → SeqLen 384–512

---

## MODULE 5 — Evidence Contradiction Detector
**Purpose:** Detect when retrieved papers disagree strongly

- **Outlier Detection:** IQR-based flagging of anomalous HP values
- **Conflict Surfacing:** Explains disagreements with source attribution
- **Confidence Adjustment:** High spread → lower confidence in the final report

---

## MODULE 6 — Self-Critique Validator
**Purpose:** Final sanity check before output

### 5 BERT Domain Rules Checked:
1. Learning rate must be in [1e-6, 5e-4]
2. Batch size must be a power of 2 (8, 16, 32, 64...)
3. Epochs should be 2–5 for fine-tuning
4. Warmup = 6–10% of total steps
5. Optimizer-WD coupling (as in Module 4)

### Outcomes:
- **PASS** → send to Module 7
- **WARN** → flag in report, continue
- **ERROR** → re-trigger Module 3 retrieval (retry loop)

---

## MODULE 7 — Annotated Notebook Generator
**Purpose:** Generate a ready-to-run Jupyter Notebook

### 5 Phases Generated:
1. **Ph1 Dataset Prep** → load and preprocess the dataset
2. **Ph2 Model Init** → load BERT model and tokenizer
3. **Ph3 Training Config** → inject inferred hyperparameters (annotated with source + confidence)
4. **Ph4 Loop** → training loop with optimizer and scheduler
5. **Ph5 Eval** → evaluation metrics

Each inferred value in the notebook includes:
- The value itself
- Confidence score (e.g., 0.83)
- Supporting papers (citations)
- Reasoning summary

---

## How Data Flows Through the System (Summary)

```
User uploads PDF
    ↓
Module 1: Extract HPs → Structured JSON + missing_params
    ↓
Module 2: Check completeness
    ↓ (if missing params)
Module 3: Retrieve → Infer → Calibrate confidence
    ↓
Module 4: Apply BERT domain constraints
    ↓
Module 5: Check for contradictions
    ↓
Module 6: Validate → PASS/ERROR/WARN
    ↓
Module 7: Generate annotated Jupyter Notebook
    ↓
Output to user
```

---

## 🔥 Tricky Architecture Questions You Might Get

**Q: Why use FAISS and not just a SQL database for retrieval?**
A: SQL does exact keyword matching. FAISS does semantic vector similarity — finding papers that discuss similar experimental setups even if they use different words. We need semantic understanding, not keyword lookup.

**Q: Why does your system use a 4-level adaptive strategy instead of just searching everything?**
A: Precision vs. recall trade-off. Starting narrow (S1) gives you highly relevant, specific results. If confidence is already high, you don't need to broaden — broader search risks introducing noise. The adaptive approach maximizes precision while ensuring sufficient evidence.

**Q: What is a confidence score and why does it matter?**
A: It's a number (0–1) computed from: how similar are the retrieved papers to the query (cosine similarity), how much do they agree (variance), and how many papers support the value (support count). High confidence = reliable inference. Low confidence = need more evidence or user review.

**Q: Why does the system need Module 6 (validator) if Module 4 already applies constraints?**
A: Module 4 applies constraints during inference to guide the process. Module 6 is a post-hoc check on the final inferred value — a "second opinion." It acts as a safety net to catch anything that slipped through.

**Q: What happens if ALL retrieval strategies fail?**
A: The system triggers a live fetch from ArXiv/Semantic Scholar. If that also fails or gives low confidence, the value is flagged as LOW_CONFIDENCE in the notebook — the user is warned, not given a wrong answer.

**Q: Why MongoDB for storage?**
A: MongoDB stores JSON documents natively — perfect for storing structured hyperparameter JSON records with varying fields (not all papers report all hyperparameters). A relational DB would require a rigid fixed schema.

**Q: How is your system different from just asking ChatGPT the missing hyperparameters?**
A: ChatGPT gives black-box suggestions with no source. Your system provides:
- Evidence-grounded inference (specific papers cited)
- Confidence scores (quantified certainty)
- Domain validation (BERT-specific rules)
- Reproducible output (Jupyter Notebook with citations)
- Non-hallucinating (values traced to real verified papers)

---

# 📅 SECTION 3: GANTT CHART

The Gantt chart covers the project timeline (Phase 1). Key phases to know:

| Phase | Activities |
|-------|-----------|
| **Research & Literature** | Reading 10 papers, identifying gaps, problem formulation |
| **System Design** | Architecture design, module specification, tech stack selection |
| **Corpus Building** | API queries, PDF download, LLM extraction, FAISS index creation |
| **Module Development** | Building each of the 7 modules |
| **Integration & Testing** | Connecting modules, end-to-end testing |
| **Evaluation** | Testing with real BERT papers, measuring inference accuracy |
| **Documentation & Report** | Writing project report, preparing slides |

### 🔥 Gantt Questions You Might Get

**Q: What is your current phase?**
A: Phase 1 is complete — we have finalized the system design, literature survey, and architecture. Implementation is the next phase.

**Q: Which module is the most time-consuming to build?**
A: Module 3 (Agentic Retrieval Engine) — it involves integrating FAISS, Sentence-Transformers, the adaptive strategy loop, confidence calibration, and the live-fetch fallback. Most moving parts.

**Q: What is the critical path in your project?**
A: Corpus building (Module 0) must complete before any retrieval module can be tested. It's the prerequisite for everything else.

---

# 💡 SECTION 4: APPLICATIONS

Your slide lists 6 applications. Know each one deeply:

### 1. Accelerates Research Efficiency
Researchers waste weeks running failed experiments because they used the wrong hyperparameters from an incomplete paper. Your system gives them a literature-grounded starting configuration → **fewer failed runs, faster results**.

### 2. Democratizes NLP Development
PhD students at well-funded labs have access to expensive GPUs for hyperparameter search. Students at resource-constrained institutions (like many in India) can't afford this. Your system gives them **reliable defaults without GPU-intensive search**.

### 3. Enhances Research Credibility
Papers that use your system have a documented, evidence-backed configuration. Reviewers can verify the choices. This improves the **reproducibility and transparency** of published AI research.

### 4. Supports Peer Review & Auditing
A journal reviewer can check: "Did the authors use a reasonable learning rate? Is their warmup consistent?" Your system helps auditors verify **experimental completeness and consistency**.

### 5. Reduces Computational Cost
Hyperparameter search (like Bayesian optimization) requires running 50–100 training trials. Each trial can take hours on a GPU. By starting with a good literature-grounded estimate, you reduce the search space → **fewer trials, lower energy consumption, smaller carbon footprint**.

### 6. Industry Relevance
NLP teams in companies need to fine-tune BERT for their specific tasks (customer support, document classification, etc.). Your system helps them **quickly derive reliable configurations** without needing a research team to manually read 50 papers.

### 🔥 Application Questions You Might Get

**Q: This sounds like it only helps BERT. How scalable is it to other models?**
A: The architecture is model-agnostic. The corpus and domain rules (Module 4, 6) are BERT-specific in Phase 1, but the same pipeline can be rebuilt for RoBERTa, GPT-2, T5, or any model by updating the corpus and constraint rules. The retrieval and inference modules are already generic.

**Q: How is this different from Hugging Face's model cards?**
A: Model cards document the *base model* — not the *fine-tuning configuration* for a specific downstream task. Your system reconstructs task-specific training configurations from the research literature, which model cards don't capture.

**Q: Could this be used for domains other than NLP?**
A: Yes. The same RAG + inference + validation pattern applies to any domain where: (a) there are many papers with incomplete reporting, and (b) the hyperparameters follow domain-specific constraints. Computer vision (CNN training), drug discovery, and climate modeling all have this problem.

---

# 🎯 FINAL TIPS FOR PRESENTATION DAY

## When Explaining Papers 1, 2, 3:
- **Always end with the gap** — "This paper doesn't do X, Y, Z — which is what OUR system adds"
- Link each paper to a specific module in your architecture
- Paper 1 → Module 1 (LLM extraction idea)
- Paper 2 → Module 1 + Module 7 (structured JSON output, schema design)
- Paper 3 → Module 3 (dense retrieval theory, FAISS, bi-encoder)

## When Explaining Architecture:
- Start with the big picture: "Two phases — offline corpus building, online inference"
- Then trace ONE example through all 7 modules: "Imagine a user uploads a paper where learning rate is missing..."
- Always explain the "why" — not just "we use FAISS" but "we use FAISS because it finds semantically similar papers, not just keyword matches"

## If You Don't Know an Answer:
- "That's a great question. From what I understand, [partial knowledge]. The detailed implementation is something we're working through in the next phase."
- Never guess a specific number you're not sure about
- It's okay to say "Let me check with the team on the exact implementation detail"

---

# 📊 CHEAT SHEET — Key Numbers to Remember

| Item | Value |
|------|-------|
| Papers in corpus | 300 |
| Papers downloaded initially | 400 |
| Paper IDs queried | 1000+ |
| Paper 1 dataset | 122 BPM papers |
| Paper 1 best overall score | 0.569 (Qwen 3-shot) |
| Paper 1 BERTScore | ~0.90 |
| Paper 2 best F1 | 0.821 (Llama-2, doping) |
| Paper 2 training examples | 413 (doping), 507 (MOF), 634 (general) |
| Paper 3 focus | Survey of 300+ dense retrieval papers |
| Paper 3 top dataset | MS MARCO (500K+ queries) |
| BERT fine-tuning LR range | 1e-6 to 5e-4 |
| Typical BERT epochs | 2–5 |
| Warmup ratio | 6–10% of total steps |
| Annotation time reduction (Paper 2) | 57% with 300 training examples |

---

*Good luck! You've got this. 🚀*
