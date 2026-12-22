'use client';

import { motion, useInView } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { cinema } from '@/lib/cinemaAudio';
import ProjectsTheatre, { screeningMinutes } from './ProjectsTheatre';
import { FaGithub, FaExternalLinkAlt, FaRobot, FaCode } from 'react-icons/fa';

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
    description: 'AI-driven framework to prioritize genetic mutations by their potential disease phenotype impact — bridging bioinformatics and machine learning.',
    github_url: 'https://github.com/venkatramks/AI-Based-Approach-for-Prioritization-of-Genetic-Mutations',
    language: 'Jupyter Notebook',
    topics: ['bioinformatics', 'machine-learning', 'genetics', 'healthcare'],
    shelf: 'ai',
    bullets: [
      'ML model trained on genomic variant datasets to predict pathogenicity scores',
      'VCF parsing and annotation pipeline bridging bioinformatics tools with AI',
      'Feature engineering from protein structure, conservation, and evolutionary data',
      'Prioritization scoring surfaces the most clinically actionable variants first',
      'Validated against ClinVar and OMIM reference databases for accuracy benchmarking',
    ],
  },
  {
    id: 101,
    name: 'Deep Learning',
    description: 'Deep neural network implementations — CNNs, RNNs, Transformers, and end-to-end training pipelines for computer vision and NLP tasks.',
    github_url: 'https://github.com/Vetri-Namathey/Deep-Learning',
    language: 'Jupyter Notebook',
    topics: ['deep-learning', 'cnn', 'transformer', 'pytorch'],
    isOrg: true,
    shelf: 'ai',
    bullets: [
      'CNN architectures from scratch: ResNet, VGG, EfficientNet in pure PyTorch',
      'RNN/LSTM sequential models for time-series classification and NLP tasks',
      'Transformer with multi-head self-attention implemented without external libraries',
      'End-to-end training pipelines with augmentation, mixed precision, and checkpointing',
      'Benchmarked on MNIST, CIFAR-10, IMDB, and custom domain-specific datasets',
    ],
  },
  {
    id: 102,
    name: 'Bayesian AI · Perovskite',
    description: 'Bayesian AI system predicting properties of perovskite materials for clean-energy applications — combining probabilistic modeling with materials science.',
    github_url: 'https://github.com/Vetri-Namathey/Bayesian-AI-System-for-Perovskite-Material-Prediction',
    language: 'Python',
    topics: ['bayesian-ml', 'materials-science', 'ai', 'prediction'],
    isOrg: true,
    shelf: 'ai',
    bullets: [
      'Gaussian Process Regression with domain-informed priors for sparse materials data',
      'Predicts band gap, formation energy, and thermodynamic stability simultaneously',
      'Uncertainty quantification enables confident decisions even with limited samples',
      'Accelerates discovery vs. traditional DFT by orders of magnitude in compute cost',
      'Applied to clean energy: identifies optimal perovskite compositions for solar cells',
    ],
  },
  {
    id: 103,
    name: 'Big Data Time Series',
    description: 'Large-scale time series analysis — trend detection, forecasting, and anomaly detection on high-volume streaming data using distributed computing.',
    github_url: 'https://github.com/Vetri-Namathey/Big-Data-Analytics-Time-Series-Analysis',
    language: 'Jupyter Notebook',
    topics: ['big-data', 'time-series', 'forecasting', 'anomaly-detection'],
    isOrg: true,
    shelf: 'ai',
    bullets: [
      'Spark-based distributed preprocessing pipeline handling GB-scale sensor streams',
      'ARIMA, Prophet, and LSTM ensemble model for multi-horizon forecasting',
      'Real-time anomaly detection with configurable sensitivity and alert thresholds',
      'Reduces processing time by ~80% over pandas for equivalent workloads',
      'Interactive dashboards for visualising detected trends, anomalies, and forecasts',
    ],
  },
  {
    id: 104,
    name: 'Probabilistic Reasoning',
    description: 'Bayesian networks, probabilistic graphical models, and inference for reasoning under uncertainty in intelligent AI systems.',
    github_url: 'https://github.com/Vetri-Namathey/Probabilistic-Reasoning',
    language: 'Python',
    topics: ['bayesian-networks', 'pgm', 'inference', 'ai'],
    isOrg: true,
    shelf: 'ai',
    bullets: [
      'Bayesian Network construction with variable elimination and junction tree inference',
      'MCMC sampling (Gibbs & Metropolis-Hastings) for posterior estimation',
      'Factor graph representation enabling loopy belief propagation',
      'Applied to medical diagnosis and fault-tree analysis use cases',
      'Step-by-step visualisations of belief propagation across nodes in the network',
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
    name: 'Database Mgmt System',
    description: 'Full-stack DBMS implementation — relational algebra, query optimization, indexing structures, and transaction management.',
    github_url: 'https://github.com/Vetri-Namathey/Database-Management-System',
    language: 'TypeScript',
    topics: ['dbms', 'sql', 'query-optimization', 'indexing'],
    isOrg: true,
    shelf: 'other',
    bullets: [
      'Relational schema designer with normalization wizard up to Boyce-Codd Normal Form',
      'SQL subset parser with expression evaluation and multi-table join support',
      'B-Tree indexing structure delivering O(log n) lookups on indexed columns',
      'ACID transaction manager with write-ahead logging and rollback on failure',
      'Cost-based query optimizer choosing between full-scan and index access paths',
    ],
  },
  {
    id: 106,
    name: 'Computer Security',
    description: 'Cryptographic protocols, network security algorithms, and secure system implementations — encryption, hashing, and vulnerability analysis.',
    github_url: 'https://github.com/Vetri-Namathey/Computer-Security',
    language: 'Python',
    topics: ['cryptography', 'network-security', 'encryption', 'hashing'],
    isOrg: true,
    shelf: 'other',
    bullets: [
      'AES-256 and RSA encryption / decryption implemented from mathematical first principles',
      'SHA-256 hashing with avalanche effect and collision resistance demonstrations',
      'Network sniffing and packet analysis labs using Scapy and Wireshark',
      'Buffer overflow and SQL injection sandboxed vulnerability exercises with analysis',
      'PKI simulation: certificate issuance, chain validation, and CRL-based revocation',
    ],
  },
  {
    id: 107,
    name: 'Formal Lang & Automata',
    description: 'Formal language theory — finite automata, pushdown automata, Turing machines, and grammar parsing algorithms.',
    github_url: 'https://github.com/Vetri-Namathey/Formal-Language-and-Automata',
    language: 'JavaScript',
    topics: ['automata', 'formal-languages', 'turing-machine', 'theory'],
    isOrg: true,
    shelf: 'other',
    bullets: [
      'NFA/DFA construction and subset-construction minimisation with live visualisation',
      "Thompson's algorithm for regex-to-NFA conversion with step-by-step trace",
      'Pushdown automaton simulator for context-free grammar recognition and parsing',
      'Turing machine emulator with configurable tape alphabet and transition functions',
      'Pumping lemma proofs and closure property interactive demonstrations',
    ],
  },
];

const LANG_META: Record<string, string> = {
  'Python':           '#3776ab',
  'TypeScript':       '#3178c6',
  'JavaScript':       '#e8b400',
  'Jupyter Notebook': '#e87535',
};

const SHELF_META: Record<'ai' | 'other', { label: string; icon: React.ElementType; rgbVar: string }> = {
  ai:    { label: 'AI & Machine Learning', icon: FaRobot, rgbVar: 'var(--color-primary-rgb)' },
  other: { label: 'Web, Tools & CS',       icon: FaCode,  rgbVar: 'var(--color-accent-rgb)' },
};

// ── Comic-cover flip card ──────────────────────────────────────────────────
function ProjectCard({
  project, delay, isInView, rgbVar, issueNo, reel, spot,
}: {
  project: Project; delay: number; isInView: boolean; rgbVar: string; issueNo: number;
  reel: boolean; spot: boolean;
}) {
  const [hovering, setHovering] = useState(false);
  const [locked, setLocked] = useState(false);
  const flipped = hovering || locked;
  const langColor = LANG_META[project.language] ?? (rgbVar === 'var(--color-primary-rgb)' ? 'var(--color-primary)' : 'var(--color-accent)');

  const toggleLock = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('a')) return;
    setLocked(l => !l);
  };

  return (
    <motion.div
      className="flex-shrink-0"
      initial={{ opacity: 0, y: 36 }}
      animate={isInView
        ? { opacity: reel && !spot ? 0.4 : 1, y: 0, scale: spot ? 1.05 : 1 }
        : { opacity: 0, y: 36, scale: 1 }}
      transition={{ duration: reel ? 0.5 : 0.55, delay: reel ? 0 : delay, ease: [0.22, 1, 0.36, 1] }}
      style={{ width: 'min(78vw, 272px)' }}
    >
      <div
        role="button"
        tabIndex={0}
        aria-pressed={locked}
        onMouseEnter={() => setHovering(true)}
        onMouseLeave={() => setHovering(false)}
        onClick={toggleLock}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setLocked(l => !l); } }}
        style={{ perspective: 1400 }}
      >
        <motion.div
          whileHover={{ scale: 1.025 }}
          transition={{ duration: 0.25 }}
          style={{ position: 'relative', width: '100%', height: 384 }}
        >
          {/* Flip rotation lives on a plain (non-motion) element — mixing a
              manual style.transform with Framer's own whileHover-driven
              transform on the same element causes Framer to silently
              overwrite the rotateY when it recomputes transform from its
              own tracked values. */}
          <div
            style={{
              position: 'relative',
              width: '100%',
              height: '100%',
              transformStyle: 'preserve-3d',
              transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
              transition: 'transform 0.7s cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
          {/* ══ FRONT — poster cover ══ */}
          <div
            className={`pcard-face group${spot ? ' is-spot' : ''}`}
            style={{
              position: 'absolute', inset: 0,
              backfaceVisibility: 'hidden',
              borderRadius: 18,
              overflow: 'hidden',
              border: `2px solid rgba(${rgbVar}, ${spot ? 0.95 : 0.4})`,
              boxShadow: spot
                ? `0 14px 44px rgba(0,0,0,0.55), 0 0 46px rgba(${rgbVar}, 0.5), 0 0 0 1px rgba(${rgbVar}, 0.3)`
                : `0 10px 34px rgba(0,0,0,0.5), 0 0 0 1px rgba(${rgbVar}, 0.06)`,
              transition: 'box-shadow 0.45s ease, border-color 0.45s ease',
              backgroundColor: 'var(--bg-card-solid)',
            }}
          >
            {/* Dramatic accent glow */}
            <div style={{
              position: 'absolute', inset: 0,
              background: `radial-gradient(ellipse at 30% 18%, rgba(${rgbVar}, 0.35) 0%, transparent 55%),
                           linear-gradient(165deg, rgba(${rgbVar}, 0.14) 0%, transparent 45%)`,
            }} />

            {/* Halftone dot texture — comic-print feel */}
            <div style={{
              position: 'absolute', inset: 0, opacity: 0.5,
              backgroundImage: `radial-gradient(rgba(${rgbVar}, 0.35) 1px, transparent 1.4px)`,
              backgroundSize: '7px 7px',
              maskImage: 'linear-gradient(180deg, black 0%, transparent 70%)',
              WebkitMaskImage: 'linear-gradient(180deg, black 0%, transparent 70%)',
            }} />

            {/* Foil sheen sweep on hover */}
            <div
              className="pcard-shine"
              style={{
                position: 'absolute', inset: 0, zIndex: 5, pointerEvents: 'none',
                background: 'linear-gradient(115deg, transparent 30%, rgba(255,255,255,0.22) 48%, rgba(255,255,255,0.05) 55%, transparent 70%)',
                opacity: 0,
              }}
            />

            {/* Corner cut accents */}
            <div style={{
              position: 'absolute', top: 0, left: 0, width: 0, height: 0,
              borderTop: `26px solid rgba(${rgbVar}, 0.5)`, borderRight: '26px solid transparent',
            }} />
            <div style={{
              position: 'absolute', bottom: 0, right: 0, width: 0, height: 0,
              borderBottom: `26px solid rgba(${rgbVar}, 0.22)`, borderLeft: '26px solid transparent',
            }} />

            {/* Issue badge */}
            <div style={{
              position: 'absolute', top: 12, left: 12,
              fontFamily: 'ui-monospace, monospace', fontSize: 10, fontWeight: 700,
              letterSpacing: '0.06em', color: `rgb(${rgbVar})`,
              padding: '3px 8px', borderRadius: 100,
              backgroundColor: `rgba(${rgbVar}, 0.14)`, border: `1px solid rgba(${rgbVar}, 0.4)`,
            }}>
              FEATURE {String(issueNo).padStart(2, '0')}
            </div>

            {/* ORG ribbon */}
            {project.isOrg && (
              <div style={{
                position: 'absolute', top: 16, right: -30, width: 110,
                textAlign: 'center', transform: 'rotate(40deg)',
                backgroundColor: `rgb(${rgbVar})`, color: 'var(--bg-base)',
                fontSize: 9.5, fontWeight: 800, letterSpacing: '0.08em',
                padding: '2px 0', boxShadow: '0 2px 6px rgba(0,0,0,0.4)',
              }}>
                ORG
              </div>
            )}

            {/* Title block */}
            <div style={{
              position: 'absolute', left: 18, right: 18, top: '38%',
              display: 'flex', flexDirection: 'column', gap: 10,
            }}>
              <h3 style={{
                fontSize: 'clamp(1.35rem, 6vw, 1.7rem)', fontWeight: 800, lineHeight: 1.08,
                color: 'var(--text-heading)', letterSpacing: '-0.01em',
                textShadow: `0 2px 18px rgba(${rgbVar}, 0.35)`,
              }}>
                {project.name}
              </h3>
              <div style={{ width: 46, height: 4, borderRadius: 2, backgroundColor: `rgb(${rgbVar})` }} />
              <p style={{
                fontSize: 12.5, lineHeight: 1.55, color: 'var(--text-muted)',
                display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical' as const, overflow: 'hidden',
              }}>
                {project.description}
              </p>
            </div>

            {/* Footer: language + flip hint */}
            <div style={{
              position: 'absolute', left: 18, right: 18, bottom: 16,
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            }}>
              <span style={{
                fontSize: 10.5, fontWeight: 700, padding: '3px 9px', borderRadius: 6,
                color: '#0a0f18', backgroundColor: langColor,
              }}>
                {project.language}
              </span>
              <span
                className="pcard-hint"
                style={{
                  fontFamily: 'ui-monospace, monospace', fontSize: 10, color: 'var(--text-muted)',
                  opacity: 0.65, transition: 'opacity 0.2s',
                }}
              >
                ↻ flip
              </span>
            </div>
          </div>

          {/* ══ BACK — details & links ══ */}
          <div
            style={{
              position: 'absolute', inset: 0,
              backfaceVisibility: 'hidden',
              transform: 'rotateY(180deg)',
              borderRadius: 18,
              border: `2px solid rgba(${rgbVar}, 0.4)`,
              boxShadow: `0 10px 34px rgba(0,0,0,0.5)`,
              backgroundColor: 'var(--bg-card-solid)',
              display: 'flex', flexDirection: 'column',
              padding: '18px 18px 16px',
              overflow: 'hidden',
            }}
          >
            <div style={{
              position: 'absolute', top: 0, left: 0, right: 0, height: 3,
              background: `linear-gradient(90deg, rgb(${rgbVar}), transparent)`,
            }} />

            <h4 style={{ fontSize: 15.5, fontWeight: 700, color: 'var(--text-heading)', marginBottom: 3, lineHeight: 1.25 }}>
              {project.name}
            </h4>
            <span style={{ fontSize: 10.5, color: `rgb(${rgbVar})`, fontFamily: 'ui-monospace, monospace', marginBottom: 10 }}>
              {project.language}{project.isOrg ? ' · Vetri-Namathey' : ''}
            </span>

            <div style={{ flex: 1, overflowY: 'auto', paddingRight: 2 }}>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                {project.bullets.slice(0, 4).map((b, i) => (
                  <li key={i} style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
                    <span style={{ color: `rgb(${rgbVar})`, fontSize: 11, fontWeight: 700, flexShrink: 0, marginTop: 1 }}>▸</span>
                    <span style={{ color: 'var(--text-body)', fontSize: 11.5, lineHeight: 1.5 }}>{b}</span>
                  </li>
                ))}
              </ul>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 10 }}>
                {project.topics.slice(0, 4).map(t => (
                  <span key={t} style={{
                    fontSize: 9.5, padding: '2px 7px', borderRadius: 100,
                    backgroundColor: `rgba(${rgbVar}, 0.1)`, color: `rgb(${rgbVar})`,
                    border: `1px solid rgba(${rgbVar}, 0.25)`,
                  }}>{t}</span>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, marginTop: 12, flexShrink: 0 }}>
              <a
                href={project.github_url} target="_blank" rel="noopener noreferrer"
                style={{
                  flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                  padding: '9px 10px', borderRadius: 8,
                  backgroundColor: `rgb(${rgbVar})`, color: 'var(--bg-base)',
                  fontSize: 12, fontWeight: 700, textDecoration: 'none',
                }}
              >
                <FaGithub size={12} /> Code
              </a>
              {project.demo_url && (
                <a
                  href={project.demo_url} target="_blank" rel="noopener noreferrer"
                  style={{
                    flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                    padding: '9px 10px', borderRadius: 8,
                    border: `1px solid rgba(${rgbVar}, 0.5)`, color: `rgb(${rgbVar})`,
                    fontSize: 12, fontWeight: 700, textDecoration: 'none', backgroundColor: 'transparent',
                  }}
                >
                  <FaExternalLinkAlt size={10} /> Demo
                </a>
              )}
            </div>
          </div>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}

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
          ★ {total} features · 2 screens ★
        </div>
      </div>
      {bulbRow(true)}
    </div>
  );
}

// ── Category row — a "screen": curtains, projector beam, film-strip edges ──
function CategoryRow({
  shelf, projects, isInView, baseDelay, screenNo,
}: {
  shelf: 'ai' | 'other'; projects: Project[]; isInView: boolean; baseDelay: number; screenNo: number;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const topStripRef = useRef<HTMLDivElement>(null);
  const botStripRef = useRef<HTMLDivElement>(null);
  const meta = SHELF_META[shelf];
  const [reel, setReel] = useState<{ on: boolean; spot: number }>({ on: false, spot: -1 });

  // Curtains part the first time the screen is mostly in frame
  const curtainOpen = useInView(stageRef, { once: true, amount: 0.45 });
  const curtainOpenRef = useRef(false);
  const playedRef = useRef(false);
  const lastInputRef = useRef(0);

  useEffect(() => {
    curtainOpenRef.current = curtainOpen;
    if (!curtainOpen) return;
    const t = window.setTimeout(() => cinema.whoosh(), 250);
    return () => clearTimeout(t);
  }, [curtainOpen]);

  // Film perforations travel with the row, whether panned by the reel or by hand
  const syncStrips = () => {
    const el = rowRef.current;
    if (!el) return;
    const pos = `${-el.scrollLeft}px 3px, 0 0`;
    if (topStripRef.current) topStripRef.current.style.backgroundPosition = pos;
    if (botStripRef.current) botStripRef.current.style.backgroundPosition = pos;
  };

  // Showreel / trailer. Triggered by the credits roll (which holds the page) or
  // automatically when the screen has been in frame for a moment. We dolly along
  // the whole row and spotlight each card in turn so nothing hides off-screen.
  // Any viewer input cancels it.
  useEffect(() => {
    const el = rowRef.current;
    const stage = stageRef.current;
    if (!el || !stage) return;
    let abort: (() => void) | null = null;
    const waiters: Array<() => void> = [];
    const INPUTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

    const onReel = (ev: Event) => {
      const done = (ev as CustomEvent<{ done?: () => void }>).detail?.done;
      if (done) waiters.push(done);
      if (abort) return; // already running — waiter is released when it ends
      playedRef.current = true;
      let cancelled = false;
      let raf = 0;
      let timer = 0;
      let lastIdx = -1;

      const onInput = (e: Event) => {
        if (e.target instanceof Element && e.target.closest('[data-theatre-hud]')) return;
        end();
      };
      const end = () => {
        if (cancelled) return;
        cancelled = true;
        cancelAnimationFrame(raf);
        clearTimeout(timer);
        el.removeEventListener('theatre-reel-cancel', end);
        INPUTS.forEach(t => window.removeEventListener(t, onInput));
        abort = null;
        setReel({ on: false, spot: -1 });
        waiters.splice(0).forEach(fn => fn());
      };
      abort = end;
      el.addEventListener('theatre-reel-cancel', end);
      INPUTS.forEach(t => window.addEventListener(t, onInput, { passive: true }));

      const wait = (ms: number) => new Promise<void>(res => { timer = window.setTimeout(res, ms); });
      const tween = (from: number, to: number, ms: number) => new Promise<void>(res => {
        const t0 = performance.now();
        const step = (now: number) => {
          if (cancelled) return;
          const p = Math.min(1, (now - t0) / ms);
          const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; // easeInOutCubic
          el.scrollLeft = from + (to - from) * e;
          const max = el.scrollWidth - el.clientWidth;
          const idx = max > 0 ? Math.round((el.scrollLeft / max) * (el.children.length - 1)) : 0;
          if (idx !== lastIdx) { lastIdx = idx; cinema.tick(idx % 8); }
          setReel(r => (r.on && r.spot === idx ? r : { on: true, spot: idx }));
          if (p < 1) raf = requestAnimationFrame(step); else res();
        };
        raf = requestAnimationFrame(step);
      });

      (async () => {
        const max = el.scrollWidth - el.clientWidth;
        if (max <= 4) { await wait(500); }
        else {
          setReel({ on: true, spot: el.scrollLeft > 8 ? el.children.length - 1 : 0 });
          if (el.scrollLeft > 8) await tween(el.scrollLeft, 0, 800); // rewind if it was already panned
          await wait(900);
          await tween(0, max, Math.max(3800, (max / 135) * 1000));
          await wait(1200);
        }
        end();
      })();
    };
    el.addEventListener('theatre-reel', onReel);

    // Auto-trailer: when this screen has sat in frame a moment and the page is still
    let visible = false;
    let visTimer = 0;
    const autoCheck = () => {
      window.clearTimeout(visTimer);
      if (!visible || playedRef.current || abort) return;
      const blocked =
        !curtainOpenRef.current ||
        document.documentElement.dataset.rolling === '1' || // credits roll triggers it itself
        document.documentElement.dataset.cinema === '1' ||  // full-screen theatre is open
        Date.now() - lastInputRef.current < 800 ||
        !!el.querySelector('[aria-pressed="true"]') ||     // a card is flipped open — leave it be
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (blocked) { visTimer = window.setTimeout(autoCheck, 700); return; }
      el.dispatchEvent(new CustomEvent('theatre-reel', { detail: {} }));
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.5;
      window.clearTimeout(visTimer);
      if (visible) visTimer = window.setTimeout(autoCheck, 1900); // after the curtains have parted
    }, { threshold: [0, 0.5] });
    io.observe(stage);

    const noteInput = () => { lastInputRef.current = Date.now(); };
    const NOTE = ['wheel', 'touchstart', 'pointerdown', 'keydown', 'scroll'] as const;
    NOTE.forEach(t => window.addEventListener(t, noteInput, { passive: true }));

    return () => {
      el.removeEventListener('theatre-reel', onReel);
      NOTE.forEach(t => window.removeEventListener(t, noteInput));
      window.clearTimeout(visTimer);
      io.disconnect();
      abort?.();
    };
  }, []);

  const handleWheel = (e: React.WheelEvent) => {
    const el = rowRef.current;
    if (!el) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault();
      el.scrollLeft += e.deltaY * 0.8;
    }
  };

  const rgb = meta.rgbVar;
  const stripStyle = (edge: 'top' | 'bottom'): React.CSSProperties => ({
    position: 'absolute', left: 0, right: 0, height: 12, zIndex: 3, pointerEvents: 'none',
    [edge]: 0,
    backgroundImage: `linear-gradient(90deg, rgba(${rgb}, 0.7) 0 14px, transparent 14px), linear-gradient(rgba(2,6,12,0.88), rgba(2,6,12,0.88))`,
    backgroundSize: '30px 6px, 100% 100%',
    backgroundRepeat: 'repeat-x, no-repeat',
    backgroundPosition: '0px 3px, 0 0',
  });

  return (
    <div className="mb-16">
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={isInView ? { opacity: 1, x: 0 } : { opacity: 0, x: -20 }}
        transition={{ duration: 0.5, delay: baseDelay }}
        style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18, flexWrap: 'wrap' }}
      >
        <span style={{
          fontFamily: 'ui-monospace, monospace', fontSize: '0.66rem', fontWeight: 700,
          letterSpacing: '0.22em', color: `rgb(${rgb})`, opacity: 0.85,
        }}>
          SCREEN {String(screenNo).padStart(2, '0')}
        </span>
        <span style={{
          display: 'inline-flex', alignItems: 'center', gap: 7, padding: '5px 14px', borderRadius: 100,
          fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' as const,
          backgroundColor: `rgba(${rgb}, 0.14)`, border: `1px solid rgba(${rgb}, 0.4)`, color: `rgb(${rgb})`,
          fontFamily: 'ui-monospace, monospace',
        }}>
          <meta.icon style={{ fontSize: '0.72rem' }} />
          {meta.label}
        </span>
        <div style={{ flex: 1, minWidth: 40, height: 1, background: `linear-gradient(90deg, rgba(${rgb}, 0.35), transparent)` }} />
        <span style={{ color: 'var(--text-muted)', fontSize: '0.7rem', fontFamily: 'ui-monospace, monospace' }}>
          {reel.on ? (
            <span style={{ color: `rgb(${rgb})` }}>
              ▶ now showing {String(Math.max(reel.spot, 0) + 1).padStart(2, '0')} / {String(projects.length).padStart(2, '0')}
            </span>
          ) : (
            <>{projects.length} features · scroll ↔</>
          )}
        </span>
      </motion.div>

      <div ref={stageRef} style={{ position: 'relative', overflow: 'hidden', borderRadius: 14 }}>
        {/* Projector beam */}
        <motion.div
          aria-hidden
          animate={{ opacity: [0.55, 0.9, 0.6, 0.95, 0.65] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
          style={{
            position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none',
            clipPath: 'polygon(38% 0, 62% 0, 100% 100%, 0 100%)',
            background: `linear-gradient(180deg, rgba(${rgb}, 0.22), transparent 85%)`,
          }}
        />

        <div ref={topStripRef} aria-hidden style={stripStyle('top')} />

        <div
          ref={rowRef}
          data-reel
          onWheel={handleWheel}
          onScroll={syncStrips}
          style={{
            position: 'relative', zIndex: 1,
            display: 'flex', gap: 22,
            overflowX: 'auto',
            padding: '30px 18px 36px',
            scrollbarWidth: 'none',
            msOverflowStyle: 'none' as React.CSSProperties['msOverflowStyle'],
          }}
        >
          {projects.map((p, i) => (
            <ProjectCard
              key={p.id}
              project={p}
              delay={baseDelay + 0.08 + i * 0.06}
              isInView={isInView}
              rgbVar={rgb}
              issueNo={i + 1}
              reel={reel.on}
              spot={reel.on && reel.spot === i}
            />
          ))}
        </div>

        <div ref={botStripRef} aria-hidden style={stripStyle('bottom')} />

        {/* Velvet curtains — part to reveal the screen */}
        {(['l', 'r'] as const).map(side => (
          <motion.div
            key={side}
            aria-hidden
            initial={false}
            animate={{ x: curtainOpen ? (side === 'l' ? '-101%' : '101%') : '0%' }}
            transition={{ duration: 1.5, delay: 0.3, ease: [0.77, 0, 0.175, 1] }}
            style={{
              position: 'absolute', top: 0, bottom: 0, [side === 'l' ? 'left' : 'right']: 0,
              width: '50.5%', zIndex: 8, pointerEvents: 'none',
              backgroundColor: 'var(--bg-base)',
              backgroundImage: `repeating-linear-gradient(90deg, rgba(0,0,0,0.62) 0 12px, rgba(${rgb}, 0.14) 12px 26px, rgba(0,0,0,0.62) 26px 38px)`,
              boxShadow: side === 'l' ? `inset -16px 0 32px rgba(${rgb}, 0.4)` : `inset 16px 0 32px rgba(${rgb}, 0.4)`,
            }}
          />
        ))}
        <motion.div
          aria-hidden
          animate={{ opacity: curtainOpen ? 0 : 1, scale: curtainOpen ? 1.2 : 1 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          style={{
            position: 'absolute', inset: 0, zIndex: 9, pointerEvents: 'none',
            display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center',
            fontFamily: 'ui-monospace, monospace', fontSize: '0.8rem', fontWeight: 700,
            letterSpacing: '0.4em', color: `rgb(${rgb})`, textShadow: `0 0 18px rgba(${rgb}, 0.7)`,
          }}
        >
          ▶ SCREEN {String(screenNo).padStart(2, '0')}
        </motion.div>
      </div>
    </div>
  );
}

// ── Main section ─────────────────────────────────────────────────────────
export default function Projects() {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: false, amount: 0.04 });

  const aiProjects    = allProjects.filter(p => p.shelf === 'ai');
  const otherProjects = allProjects.filter(p => p.shelf === 'other');
  const playlist      = [...aiProjects, ...otherProjects];
  const [theatreOpen, setTheatreOpen] = useState(false);

  return (
    <section id="projects" ref={ref} className="relative" style={{ backgroundColor: 'var(--bg-base)' }}>
      <style>{`
        .pcard-face:hover .pcard-shine,
        .pcard-face.is-spot .pcard-shine { animation: pcard-sweep 1s ease; }
        .pcard-face:hover .pcard-hint { opacity: 1; }
        .pt-launch {
          display: inline-flex; align-items: center; gap: 14px; margin-top: 22px; cursor: pointer;
          padding: 10px 22px 10px 12px; border-radius: 999px; text-align: left;
          font-family: ui-monospace, monospace; font-size: 0.74rem; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase;
          color: var(--color-primary); background: rgba(var(--color-primary-rgb), 0.08);
          border: 1px solid rgba(var(--color-primary-rgb), 0.55);
          animation: pt-glow 2.6s ease-in-out infinite; transition: background 0.25s, transform 0.25s;
        }
        .pt-launch:hover { background: rgba(var(--color-primary-rgb), 0.18); transform: translateY(-2px); }
        .pt-launch-icon {
          display: inline-flex; align-items: center; justify-content: center; width: 38px; height: 38px; border-radius: 50%;
          background: var(--color-primary); color: var(--bg-base); font-size: 0.85rem; padding-left: 3px;
        }
        .pt-launch-sub { font-size: 0.6rem; font-weight: 500; letter-spacing: 0.14em; color: var(--text-muted); }
        @keyframes pt-glow {
          0%, 100% { box-shadow: 0 0 10px rgba(var(--color-primary-rgb), 0.18); }
          50% { box-shadow: 0 0 28px rgba(var(--color-primary-rgb), 0.5); }
        }
        .mq-bulb { width: 6px; height: 6px; border-radius: 50%; background: rgba(var(--color-primary-rgb), 0.22); animation: mq-chase 1.4s linear infinite; }
        @keyframes mq-chase {
          0%, 18% { background: var(--color-primary); box-shadow: 0 0 8px var(--color-primary), 0 0 18px rgba(var(--color-primary-rgb), 0.6); }
          32%, 100% { background: rgba(var(--color-primary-rgb), 0.22); box-shadow: none; }
        }
        @keyframes mq-flicker {
          0%, 18%, 22%, 25%, 53%, 57%, 100% { opacity: 1; }
          20%, 24%, 55% { opacity: 0.55; }
        }
        @keyframes pcard-sweep {
          from { transform: translateX(-60%); opacity: 0; }
          20%  { opacity: 1; }
          to   { transform: translateX(60%); opacity: 0; }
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
            <button
              type="button"
              className="pt-launch"
              onClick={() => { cinema.whoosh(); setTheatreOpen(true); }}
              aria-haspopup="dialog"
            >
              <span className="pt-launch-icon">▶</span>
              <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}>
                <span>View what I built as a theatre</span>
                <span className="pt-launch-sub">{playlist.length} features · each plays like a movie · ~{screeningMinutes(playlist)} min</span>
              </span>
            </button>
            <p className="mt-4 text-sm" style={{ color: 'var(--text-muted)' }}>
              The curtains part and the reel rolls through every feature — hover or click a card to flip it, or scroll a screen with your wheel
            </p>
          </motion.div>

          <CategoryRow shelf="ai" projects={aiProjects} isInView={isInView} baseDelay={0.1} screenNo={1} />
          <CategoryRow shelf="other" projects={otherProjects} isInView={isInView} baseDelay={0.2} screenNo={2} />
          <ProjectsTheatre open={theatreOpen} onClose={() => setTheatreOpen(false)} projects={playlist} />

        </div>
      </div>
    </section>
  );
}
