'use client';

import { motion, useInView } from 'framer-motion';
import { useRef, useState } from 'react';
import { cinema } from '@/lib/cinemaAudio';
import ProjectsTheatre from './ProjectsTheatre';
import ProjectScreens from './ProjectScreens';

export interface Project {
  id: number;
  name: string;
  description: string;
  github_url: string;
  demo_url?: string;
  language: string;
  topics: string[];
  isOrg?: boolean;
  shelf: 'ai' | 'other';
  bullets: string[];
}

const allProjects: Project[] = [
  {
    id: 1,
    name: 'Legal AI Backend',
    description: 'AI-powered legal document analysis system — processes, understands, and extracts insights from complex legal texts using NLP pipelines and LLM reasoning.',
    github_url: 'https://github.com/venkatramks/legal_ai_backend',
    language: 'Python',
    topics: ['ai', 'legal-tech', 'nlp', 'backend'],
    shelf: 'ai',
    bullets: [
      'NLP pipeline that parses and semantically structures complex legal document formats',
      'LLM-powered clause extraction, risk flagging, and obligation identification engine',
      'FastAPI backend with async processing for concurrent multi-document analysis',
      'Semantic search over legal corpora using dense vector embeddings (pgvector)',
      'Production-ready API with auth, rate limiting, logging, and structured error handling',
    ],
  },
  {
    id: 4,
    name: 'RAG Pipeline',
    description: 'Advanced RAG implementation — semantic chunking, dense retrieval with pgvector, and LLM-powered generation for accurate knowledge-grounded responses.',
    github_url: 'https://github.com/venkatramks/Retrieval-Augmented-Generation',
    language: 'Python',
    topics: ['rag', 'llm', 'ai', 'nlp', 'pgvector'],
    shelf: 'ai',
    bullets: [
      'Semantic chunking strategy that preserves context across document boundaries',
      'Dense retrieval with pgvector using cosine similarity and HNSW indexing',
      'Cross-encoder re-ranking layer for precision before final LLM generation',
      'Multi-source knowledge base support with namespace-level metadata filtering',
      'Source attribution and citations in every grounded response for traceability',
    ],
  },
  {
    id: 5,
    name: 'Genetic Mutation AI',
    description: 'AI-driven framework that prioritises genetic mutations by their potential impact on disease phenotypes — helping researchers pick out the variants worth studying first.',
    github_url: 'https://github.com/venkatramks/AI-Based-Approach-for-Prioritization-of-Genetic-Mutations',
    language: 'Jupyter Notebook',
    topics: ['bioinformatics', 'machine-learning', 'genetics', 'healthcare'],
    shelf: 'ai',
    bullets: [
      'Machine-learning models that rank genetic mutations by likely disease-phenotype impact',
      'Combines bioinformatics data with ML so researchers see the key variants first',
      'Streamlines the search for clinically relevant genetic variants worth further study',
      'Built and explored as Jupyter notebooks — a research workflow, not a black box',
      'Bridges genomics and machine learning for downstream clinical research',
    ],
  },
  {
    id: 101,
    name: 'NeuroVision AI',
    description: '3D brain-tumour segmentation on multi-modal MRI — a 3D U-Net with Monte Carlo Dropout uncertainty, served through a FastAPI backend and a React dashboard.',
    github_url: 'https://github.com/Vetri-Namathey/Deep-Learning',
    language: 'Jupyter Notebook',
    topics: ['deep-learning', '3d-unet', 'medical-imaging', 'pytorch'],
    isOrg: true,
    shelf: 'ai',
    bullets: [
      '3D U-Net segmenting brain tumours from multi-modal MRI — T1, T1ce, T2 and FLAIR',
      'Monte Carlo Dropout and test-time augmentation give a confidence map beside every mask',
      'Skull stripping, bias correction and normalisation before the volume reaches the net',
      'Reports Dice, IoU and tumour-volume statistics; best validation Dice ≈ 0.90',
      'FastAPI + React (TypeScript) platform with 3D volume rendering and slice views',
    ],
  },
  {
    id: 102,
    name: 'DDMM · Perovskite Properties',
    description: 'Data-driven material modelling — Bayesian Ridge regression with ensemble feature augmentation predicts perovskite band gap, formation energy and magnetisation, with uncertainty.',
    github_url: 'https://github.com/Vetri-Namathey/Bayesian-AI-System-for-Perovskite-Material-Prediction',
    language: 'Python',
    topics: ['bayesian-ml', 'materials-science', 'xgboost', 'prediction'],
    isOrg: true,
    shelf: 'ai',
    bullets: [
      'Bayesian Ridge regression returns every prediction with an uncertainty estimate',
      'Random Forest + XGBoost features layered in as ensemble augmentation',
      'Magpie, MatScholar and MEGNet compositional and structural feature engineering',
      'Predicts band gap, formation energy and magnetisation — typical R² of 0.85–0.95',
      'LIME feature-importance analysis plus LLM-written expert commentary per compound',
    ],
  },
  {
    id: 103,
    name: 'Favorita Sales Forecasting',
    description: 'Grocery-sales forecasting on 1.5 M rows — Apache Spark for the big-data side, SARIMAX and ARCH(2) for the time-series side, across four stores of one region.',
    github_url: 'https://github.com/Vetri-Namathey/Big-Data-Analytics-Time-Series-Analysis',
    language: 'Jupyter Notebook',
    topics: ['big-data', 'spark', 'time-series', 'forecasting'],
    isOrg: true,
    shelf: 'ai',
    bullets: [
      'Spark pipeline with window-function lag features, written out as Parquet (1.5 M+ rows)',
      'SARIMAX(1,0,2)×(1,1,1,7) built with the Box–Jenkins method; ADF confirms stationarity',
      'ARCH(2) volatility model with 92.71 % interval coverage — AIC beats GARCH(1,1)',
      'K-Means demand segmentation (K = 2, silhouette 0.888) plus Spark MLlib GBT regressor',
      'Store-to-store temporal heterogeneity study across four Pichincha stores',
    ],
  },
  {
    id: 104,
    name: 'Multi-Phase Perovskite BNN',
    description: 'Probabilistic deep learning for perovskite solar materials — Bayesian neural networks with MC Dropout predict five properties across eight crystal phases.',
    github_url: 'https://github.com/Vetri-Namathey/Probabilistic-Reasoning',
    language: 'Python',
    topics: ['bayesian-neural-nets', 'mc-dropout', 'perovskites', 'llm'],
    isOrg: true,
    shelf: 'ai',
    bullets: [
      'Bayesian neural network with Monte Carlo Dropout for principled uncertainty at inference',
      'Multi-task learning — five material properties predicted at once',
      'Generates novel ABX₃ compounds across 8 crystal systems and compares phases side by side',
      'Llama-3.3-70B expert analysis (Groq API) interprets each prediction and its confidence',
      'Full stack: FastAPI backend with auto-docs plus a web front end',
    ],
  },
  {
    id: 108,
    name: 'CT Image Quality AI',
    description: 'No-reference quality scoring for low-dose CT scans — a RadImageNet-pretrained ResNet-50 with a regression head, trained and evaluated on the LDCT-IQAC data.',
    github_url: 'https://github.com/Vetri-Namathey/Medical-Image-Processing',
    language: 'Jupyter Notebook',
    topics: ['medical-imaging', 'ct', 'resnet50', 'image-quality'],
    isOrg: true,
    shelf: 'ai',
    bullets: [
      'ResNet-50 pretrained on RadImageNet, its classifier swapped for a sigmoid quality regressor',
      'Single-channel CT slices fed to a 224×224 backbone, replicated to three channels',
      'Scored with PLCC, SROCC and KROCC — plus a 5-parameter logistic fit',
      'Exploratory notebook on LDCT-IQAC and a script that converts RadImageNet weights',
      'Packaged as a tested Python library — dataset, model, trainer and metrics suites',
    ],
  },
  {
    id: 109,
    name: 'Siamese Paraphrase Nets',
    description: 'Six Siamese-network architectures for paraphrase detection on Quora Question Pairs — from a Sentence-BERT baseline up to a cross-transformer.',
    github_url: 'https://github.com/Vetri-Namathey/Natural-Language-Processing',
    language: 'Jupyter Notebook',
    topics: ['nlp', 'siamese-networks', 'bert', 'paraphrase-detection'],
    isOrg: true,
    shelf: 'ai',
    bullets: [
      'Six architectures, each a notebook, each building on the one before it',
      'Sentence-BERT with a projection head and contrastive loss as the baseline',
      'SBERT + CNN, and a custom-vocabulary BiGRU, as the mid-weight models',
      'BiGRU with masked self-attention, and BERT + BiGRU + attention, push further',
      'SBERT + cross-transformer tops the ladder; class imbalance handled by weighting positives',
    ],
  },
  {
    id: 111,
    name: 'Spatial-Phase RL Scheduler',
    description: 'A learned scheduler that places LLM-inference jobs on a 6×6 grid of mixed H100/A100 GPUs, trading throughput against heat — simulator included.',
    github_url: 'https://github.com/Vetri-Namathey/Reinforcement-Learning',
    language: 'Python',
    topics: ['reinforcement-learning', 'scheduling', 'llm-inference', 'thermal'],
    isOrg: true,
    shelf: 'ai',
    bullets: [
      'Simulator models continuous batching, 2D heat diffusion and real thermal throttling',
      'Prefill (compute-bound) and decode (memory-bound) phases give jobs different heat signatures',
      'Reward = placement bonus − queue penalty − squared, threshold-normalised overheating',
      'Honest finding: PPO from scratch fails here; the shipped agent uses return-filtered policy improvement',
      'Beats Round-Robin, Least-Occupied and Thermal-Greedy; ties the Best-Fit heuristic on held-out traces',
    ],
  },
  {
    id: 112,
    name: 'Dysarthria Acoustic Fusion',
    description: 'Detecting dysarthria and grading its severity from speech — LoRA-tuned wav2vec 2.0 fused with clinically interpretable acoustic features.',
    github_url: 'https://github.com/Vetri-Namathey/Speech-Processing',
    language: 'Python',
    topics: ['speech-processing', 'wav2vec2', 'lora', 'clinical-ai'],
    isOrg: true,
    shelf: 'ai',
    bullets: [
      'Dual pathway: LoRA-adapted wav2vec 2.0 (768-d) beside MFCC + Praat acoustic features',
      '39-dim MFCC plus 31 clinical descriptors — jitter, shimmer, formant centralisation',
      'Bidirectional cross-attention fuses the two pathways instead of plain concatenation',
      'Attention weights and acoustic correlates make each decision explainable',
      'Trained on the UA-Speech corpus through notebook data and training pipelines',
    ],
  },
  {
    id: 113,
    name: 'TwinGuard',
    description: 'Out-of-distribution detection for self-driving perception — instead of confidently mislabelling an unfamiliar object, the model flags it as unknown.',
    github_url: 'https://github.com/Vetri-Namathey/Project-Phase-1',
    language: 'Python',
    topics: ['autonomous-vehicles', 'ood-detection', 'segformer', 'uncertainty'],
    isOrg: true,
    shelf: 'ai',
    bullets: [
      'Frozen Cityscapes SegFormer-B5 encoder with three independently-seeded OOD heads',
      'Disagreement between heads is the uncertainty signal; MC-Dropout re-check planned',
      'Trained with CutMix object pastes from a bank of 2,000 CARLA objects',
      'Fishyscapes Lost&Found: AUROC 0.992 vs 0.830 for the off-the-shelf baseline',
      'FPR@95 of 2.9 % while holding Cityscapes mIoU at 0.76',
    ],
  },
  {
    id: 2,
    name: 'Legal AI Frontend',
    description: 'Modern React interface for AI-powered legal document analysis — clean UX for uploading, querying, and exploring legal document insights.',
    github_url: 'https://github.com/venkatramks/legal_ai_frontend',
    language: 'TypeScript',
    topics: ['react', 'typescript', 'legal-tech', 'ai'],
    shelf: 'other',
    bullets: [
      'React + TypeScript SPA with typed component architecture and clean document UX',
      'Real-time streaming responses from the AI backend via Server-Sent Events (SSE)',
      'Interactive clause highlighting and inline annotation interface for legal review',
      'Responsive dark/light design with full accessibility and keyboard navigation',
      'Typed REST API client auto-generated from OpenAPI spec of the Legal AI Backend',
    ],
  },
  {
    id: 3,
    name: 'Smart Food Monitor',
    description: 'IoT-enabled smart refrigerator system for real-time food tracking and freshness monitoring using computer vision and sensor data.',
    github_url: 'https://github.com/venkatramks/Smart-System-for-Food-Monitoring',
    language: 'Jupyter Notebook',
    topics: ['iot', 'food-monitoring', 'computer-vision', 'arduino'],
    shelf: 'other',
    bullets: [
      'Computer vision pipeline detects food items and estimates freshness scores from image',
      'Arduino-based sensor network for temperature, humidity, and weight telemetry',
      'ML classifier distinguishing fresh / stale / spoiled states at 89% accuracy',
      'MQTT messaging layer for mobile push alerts and real-time expiry notifications',
      'Power-efficient edge deployment on ESP32 for standalone refrigerator operation',
    ],
  },
  {
    id: 105,
    name: 'IPL Auction System',
    description: 'A full-stack cricket-auction platform — real-time bidding, team wallets, a leaderboard and an admin console, on a FastAPI + SQLAlchemy backend and a Vite + React front end.',
    github_url: 'https://github.com/Vetri-Namathey/Database-Management-System',
    language: 'TypeScript',
    topics: ['dbms', 'fastapi', 'sqlalchemy', 'postgresql'],
    isOrg: true,
    shelf: 'other',
    bullets: [
      'Real-time auction dashboard with live bidding for cricket players',
      'Team management, wallets and a leaderboard on a PostgreSQL relational schema',
      'User and admin registration with hashed passwords; admin dashboard for users and auctions',
      'FastAPI REST API over SQLAlchemy ORM models, with migration scripts',
      'Dockerised backend with a responsive Vite + React interface',
    ],
  },
  {
    id: 106,
    name: 'KeyBridge',
    description: 'End-to-end encrypted file transfer — Diffie–Hellman key exchange, AES-256-GCM and out-of-band verification that catches a man in the middle.',
    github_url: 'https://github.com/Vetri-Namathey/Computer-Security',
    language: 'Python',
    topics: ['cryptography', 'aes-256-gcm', 'diffie-hellman', 'mitm-detection'],
    isOrg: true,
    shelf: 'other',
    bullets: [
      'Diffie–Hellman key exchange derives the session key; files are sealed with AES-256-GCM',
      'MITM detection through a Virtual Rendezvous Hash, checked out-of-band by email',
      'Argon2id password hashing, JWT auth, OTP verification and rate limiting',
      'Digital signing and enforced-crypto services guard every transfer',
      'Flask + PostgreSQL backend, React front end and an admin security dashboard',
    ],
  },
  {
    id: 107,
    name: 'Speak-to-Sketch',
    description: 'A multilingual drawing game that turns typed or spoken commands into sketches — a finite state machine and regular grammar decide what counts as a valid command.',
    github_url: 'https://github.com/Vetri-Namathey/Formal-Language-and-Automata',
    language: 'JavaScript',
    topics: ['finite-automata', 'formal-languages', 'fastapi', 'speech'],
    isOrg: true,
    shelf: 'other',
    bullets: [
      'A formal language of drawing commands, validated by a finite state machine',
      'Regular-grammar parser with level-wise vocabulary that gates progression',
      'Levenshtein edit distance powers fuzzy corrections and "did you mean" hints',
      'Voice input in English, Tamil, Hindi and Malayalam via the Web Speech API',
      'React canvas renderer, FastAPI backend, scores, streaks and achievement badges',
    ],
  },
  {
    id: 110,
    name: 'Texas Grid Dispatch',
    description: 'Operations research on the Texas power fleet — least-cost dispatch under emission caps, spatial transmission allocation and goal programming across 2,169 generators.',
    github_url: 'https://github.com/Vetri-Namathey/Operations-Research',
    language: 'Python',
    topics: ['operations-research', 'linear-programming', 'power-systems', 'optimization'],
    isOrg: true,
    shelf: 'other',
    bullets: [
      'Least-cost economic dispatch LP over 2,169 units and 178,542 MW, with a renewable floor',
      'Dual shadow prices expose the implicit carbon tax — $17.78/t at a 10 % cut, $286/t at 20 %',
      'Transportation LP with Haversine distances yields locational marginal prices',
      'Goal programming finds the compromise when policy targets exceed what is feasible',
      'Interactive web app plus a batch pipeline over EIA-860/923 and EPA eGRID data',
    ],
  },
  {
    id: 114,
    name: 'SpeechAssist',
    description: 'AI interview-prep platform — questions generated from your résumé, live transcription and an 11-metric analysis of how you actually sound.',
    github_url: 'https://github.com/Vetri-Namathey/Software-Engineering',
    language: 'Python',
    topics: ['flask', 'react', 'whisper', 'speech-analysis'],
    isOrg: true,
    shelf: 'other',
    bullets: [
      'Five personalised interview questions generated from an uploaded résumé',
      'Live speech-to-text with Whisper, served through the Groq API',
      '11 delivery metrics covering pitch, pace, clarity and confidence',
      'AI coaching, video demonstrations of strong answers and progress tracking over time',
      'Flask + PostgreSQL backend, React front end, reachable from any device over WiFi',
    ],
  },
];

// ── Marquee sign — chasing bulbs, flickering neon ─────────────────────────
function MarqueeSign({ total }: { total: number }) {
  const bulbs = Array.from({ length: 22 });
  const bulbRow = (rev: boolean) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0 6px' }}>
      {bulbs.map((_, i) => (
        <span key={i} className="mq-bulb" style={{ animationDelay: `${(rev ? bulbs.length - i : i) * 0.09}s` }} />
      ))}
    </div>
  );
  return (
    <div style={{
      display: 'inline-flex', flexDirection: 'column', gap: 10, maxWidth: '100%',
      padding: '10px 14px 12px', borderRadius: 10, marginBottom: 28,
      border: '1px solid rgba(var(--color-primary-rgb), 0.45)',
      background: 'linear-gradient(180deg, rgba(var(--color-primary-rgb), 0.10), rgba(0,0,0,0.25))',
      boxShadow: '0 0 34px rgba(var(--color-primary-rgb), 0.22), inset 0 0 20px rgba(0,0,0,0.5)',
    }}>
      {bulbRow(false)}
      <div style={{ textAlign: 'center', padding: '4px 22px' }}>
        <div style={{
          fontWeight: 800, letterSpacing: '0.34em', fontSize: 'clamp(1.05rem, 3.6vw, 1.6rem)',
          color: 'var(--color-primary)', paddingLeft: '0.34em',
          textShadow: '0 0 14px rgba(var(--color-primary-rgb), 0.8), 0 0 42px rgba(var(--color-primary-rgb), 0.45)',
          animation: 'mq-flicker 5s infinite',
        }}>
          NOW SHOWING
        </div>
        <div style={{ marginTop: 4, fontFamily: 'ui-monospace, monospace', fontSize: '0.64rem', letterSpacing: '0.2em', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
          ★ {total} screens · {total} films ★
        </div>
      </div>
      {bulbRow(true)}
    </div>
  );
}

export default function Projects() {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: false, amount: 0.04 });

  const aiProjects    = allProjects.filter(p => p.shelf === 'ai');
  const otherProjects = allProjects.filter(p => p.shelf === 'other');
  const playlist      = [...aiProjects, ...otherProjects];
  const [theatreOpen, setTheatreOpen] = useState(false);
  // undefined → the theatre opens in its lobby; a number → straight into that project's film
  const [theatreStart, setTheatreStart] = useState<number | undefined>(undefined);
  const openScreen = (i: number) => { cinema.whoosh(); setTheatreStart(i); setTheatreOpen(true); };

  return (
    <section id="projects" ref={ref} className="relative" style={{ backgroundColor: 'var(--bg-base)' }}>
      <style>{`
        .mq-bulb { width: 6px; height: 6px; border-radius: 50%; background: rgba(var(--color-primary-rgb), 0.22); animation: mq-chase 1.4s linear infinite; }
        @keyframes mq-chase {
          0%, 18% { background: var(--color-primary); box-shadow: 0 0 8px var(--color-primary), 0 0 18px rgba(var(--color-primary-rgb), 0.6); }
          32%, 100% { background: rgba(var(--color-primary-rgb), 0.22); box-shadow: none; }
        }
        @keyframes mq-flicker {
          0%, 18%, 22%, 25%, 53%, 57%, 100% { opacity: 1; }
          20%, 24%, 55% { opacity: 0.55; }
        }
      `}</style>

      <div className="absolute inset-0 pointer-events-none"
        style={{ backgroundImage: 'radial-gradient(circle, var(--grid-color) 1px, transparent 1px)', backgroundSize: '32px 32px' }} />

      <div className="relative z-10 py-20 md:py-28">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
            transition={{ duration: 0.6 }}
            className="mb-16"
          >
            <MarqueeSign total={allProjects.length} />
            <p style={{ fontFamily: 'ui-monospace, monospace', fontSize: '0.72rem', letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--color-primary)', marginBottom: 12 }}>
              // 03 — projects
            </p>
            <h2 className="text-4xl md:text-5xl font-bold" style={{ color: 'var(--text-heading)' }}>
              What I&apos;ve Built<span className="text-primary">.</span>
            </h2>
            <div className="h-px mt-5" style={{ background: 'linear-gradient(90deg, var(--color-primary), transparent)', maxWidth: 200 }} />
            <p className="mt-4 text-sm" style={{ color: 'var(--text-muted)' }}>
              Every project is its own screen — click one and the curtains open, the house lights go down and its film begins
            </p>
          </motion.div>

          <ProjectScreens projects={playlist} onOpen={openScreen} />
          <ProjectsTheatre open={theatreOpen} onClose={() => setTheatreOpen(false)} projects={playlist} startIndex={theatreStart} />

        </div>
      </div>
    </section>
  );
}
