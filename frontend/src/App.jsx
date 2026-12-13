import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import ReactMarkdown from 'react-markdown'
import {
  ArrowDown, ArrowRight, ArrowUpRight, Bot, BriefcaseBusiness, Check, ChevronDown,
  Code2, Download, ExternalLink, Github, GraduationCap, Linkedin, Mail, Menu,
  MessageCircle, Send, Sparkles, Terminal, X, Zap, Database, Layers3, Workflow,
  FileText, Cpu, Network, ShieldCheck, Server, MapPin, Phone, Quote
} from 'lucide-react'

const API_BASE = (() => {
  const raw = import.meta.env.VITE_API_BASE_URL || ''
  if (!raw) return ''
  return raw.startsWith('http') ? raw.replace(/\/$/, '') : `https://${raw.replace(/\/$/, '')}`
})()
const resumeUrl = '/Vikrant_Prasad_Resume.pdf'

const skills = [
  { title: 'Generative AI & RAG', icon: Sparkles, featured: true, items: ['Generative AI', 'Retrieval-Augmented Generation (RAG)', 'LLM Integration', 'Prompt Engineering', 'Knowledge-base Question Answering', 'Context-aware Generation'] },
  { title: 'RAG & Retrieval Engineering', icon: Workflow, featured: true, items: ['Document Ingestion (PDF / PowerPoint)', 'Document Preparation', 'Embeddings', 'Semantic Retrieval', 'Vector Search', 'Reranking', 'Context Retrieval'] },
  { title: 'LLM Frameworks & APIs', icon: Cpu, featured: true, items: ['OpenAI GPT API', 'LangChain', 'LangGraph', 'Python', 'FastAPI', 'Pydantic', 'REST API Development'] },
  { title: 'Vector & Data Stores', icon: Database, items: ['Qdrant', 'MySQL', 'MongoDB', 'Apache Druid'] },
  { title: 'Java Backend Engineering', icon: Server, items: ['Java', 'Java 8', 'Spring Boot', 'Spring Core', 'Spring MVC', 'Spring Data JPA', 'Hibernate', 'Microservices', 'Spring Batch'] },
  { title: 'Streaming & Data Engineering', icon: Network, items: ['Apache Kafka', 'Kafka Streams', 'CDC Pipelines', 'Apache Spark', 'Apache Airflow', 'Real-time Ingestion', 'Batch Processing', 'Data Transformation'] },
  { title: 'Developer Tools', icon: Terminal, items: ['Git', 'GitHub', 'Grafana', 'Jira', 'Postman', 'Maven'] },
]

const experiences = [
  {
    company: 'Infosys Limited', role: 'Java Backend Developer / GenAI & RAG Development', period: 'Dec 2024 — Present', location: 'Noida, India', tag: 'Banking domain',
    projects: [
      { name: 'GenAI-powered L1 Support Knowledge Assistant', stack: 'Python · FastAPI · LangChain · LangGraph · LLM Integration · Qdrant', bullets: [
        'Develop FastAPI endpoints and backend services for document retrieval and LLM-powered question answering.',
        'Integrate internal PDFs, PowerPoint presentations and database resources into the RAG knowledge workflow.',
        'Generate embeddings, index knowledge in Qdrant, and use semantic retrieval with reranking to improve context relevance.',
        'Connect retrieved context to OpenAI GPT for grounded, context-aware responses; use Pydantic for API validation.'
      ]},
      { name: 'Real-time Banking Data Processing (CDC Pipeline)', stack: 'Java · Spring Boot · Kafka · Kafka Streams · MySQL · MongoDB · Druid · Spark', bullets: [
        'Worked on a high-throughput platform handling approximately 40 million CDC records daily across 30+ enterprise systems.',
        'Developed 84+ Spring Boot microservices consuming CDC events from 84 Kafka topics and publishing transformed raw topics.',
        'Built multi-layer CDC-to-Kafka-to-MongoDB ingestion and one-to-one / many-to-one transformations across 80+ source tables.',
        'Engineered a configurable Spring Batch retry framework for 70M+ records with automated hourly retries.',
        'Supported 30–40 MongoDB collections with 300M+ records each and contributed to migration of 100M+ legacy policy records using Spark.'
      ]}
    ]
  },
  {
    company: 'Tata Consultancy Services (TCS)', role: 'Java Full Stack Developer', period: 'Jun 2022 — Dec 2024', location: 'Lucknow, India', tag: 'Education domain',
    projects: [{ name: 'Digital Assessment & Content Generation Platform', stack: 'Java 8 · Struts · Spring Boot · JSP · iText', bullets: [
      'Contributed to migration from Struts to Spring Boot to improve application maintainability.',
      'Implemented business logic for question management, template generation and bundle creation.',
      'Designed HTML-to-PDF workflows using iText for exam and assessment documents.',
      'Optimized generation of a 1,000-question exam PDF to approximately 5–7 minutes while preserving formatting and pagination.',
      'Integrated backend APIs with frontend workflows and validated functionality using Postman.'
    ]}]
  }
]

const projects = [
  { n: '01', title: 'GenAI-powered L1 Support Knowledge Assistant', category: 'RAG · Banking', description: 'A knowledge assistant that uses internal PDFs, PowerPoint presentations and database resources to help support teams retrieve relevant information and generate context-aware answers.', stack: ['FastAPI', 'LangChain', 'LangGraph', 'LLM Integration', 'Qdrant', 'Pydantic'], icon: Sparkles, featured: true },
  { n: '02', title: 'Real-time Banking CDC Pipeline', category: 'Data Engineering · Banking', description: 'High-throughput CDC processing architecture with Kafka consumers, transformation services, raw topics, MongoDB loaders and batch retry workflows.', stack: ['Java', 'Spring Boot', 'Kafka Streams', 'MySQL', 'MongoDB', 'Apache Spark'], icon: Workflow, featured: true },
  { n: '03', title: 'Fraud Detection Pipeline', category: 'Personal project', description: 'Real-time fraud detection pipeline processing 10K+ transactions per minute, with five rule-based detection algorithms and Kafka error-topic retry handling.', stack: ['Java', 'Spring Boot', 'Kafka', 'MongoDB', 'Grafana', 'Docker Compose'], icon: ShieldCheck },
  { n: '04', title: 'Banking FAQ Chatbot API', category: 'Personal project', description: 'REST API backend with multi-turn conversation support, interaction audit logging, MongoDB-backed conversation history and rate limiting.', stack: ['Java', 'Spring Boot', 'MongoDB', 'Claude API', 'Docker'], icon: MessageCircle },
]

const navItems = [['About', '#about'], ['Experience', '#experience'], ['Skills', '#skills'], ['Projects', '#projects'], ['Architecture', '#architecture'], ['Education', '#education']]
const suggestions = ['Summarize Vikrant’s RAG experience', 'Explain the CDC pipeline architecture', 'What are his key technical skills?']
const githubUrl = 'https://github.com/vikrant-kushwaha'
const linkedinUrl = 'https://www.linkedin.com/in/vikrant-kushwaha-642805173/'

function SectionHeading({ eyebrow, title, detail }) {
  return <div className="section-heading"><span className="eyebrow">{eyebrow}</span><h2>{title}</h2>{detail && <p>{detail}</p>}</div>
}

function ChatWidget({ open, setOpen }) {
  const [messages, setMessages] = useState([{ role: 'assistant', content: 'Hi! I’m Vikrant’s portfolio assistant. Ask me about his experience, RAG work, backend projects, skills or education. I’ll answer using information from his resume.' }])
  const [question, setQuestion] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const bottomRef = useRef(null)
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, loading])

  async function sendQuestion(value = question) {
    const text = value.trim()
    if (!text || loading) return
    const next = [...messages, { role: 'user', content: text }]
    setMessages(next); setQuestion(''); setError(''); setLoading(true)
    try {
      const response = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: text, history: messages.slice(-6).map(({ role, content }) => ({ role, content })) })
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Unable to reach the assistant.')
      setMessages([...next, { role: 'assistant', content: data.answer, sources: data.sources || [] }])
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.')
      setMessages(next)
    } finally { setLoading(false) }
  }

  return <>
    <button className="chat-launcher" onClick={() => setOpen(!open)} aria-label={open ? 'Close AI assistant' : 'Open AI assistant'}>
      {open ? <X size={22}/> : <><Bot size={21}/><span>Ask my AI</span><span className="launcher-spark"><Sparkles size={12}/></span></>}
    </button>
    <AnimatePresence>
      {open && <motion.aside className="chat-panel" initial={{ opacity: 0, y: 18, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 18, scale: .97 }} transition={{ duration: .2 }}>
        <div className="chat-header"><div className="chat-avatar"><Bot size={20}/></div><div><strong>Vikrant’s AI Assistant</strong><span><i className="online-dot"/> Resume knowledge base</span></div><button className="icon-button" onClick={() => setOpen(false)} aria-label="Close"><X size={18}/></button></div>
        <div className="chat-messages">
          {messages.map((message, i) => <div key={i} className={`message-row ${message.role}`}><div className="message-bubble"><ReactMarkdown>{message.content}</ReactMarkdown>{message.sources?.length > 0 && <div className="source-list"><span>Sources</span>{message.sources.map((source, j) => <small key={j}><FileText size={11}/> {source.file} · page {source.page}</small>)}</div>}</div></div>)}
          {loading && <div className="message-row assistant"><div className="message-bubble typing"><i/><i/><i/></div></div>}
          {error && <div className="chat-error">{error}</div>}
          {messages.length === 1 && <div className="suggestion-list">{suggestions.map(s => <button key={s} onClick={() => sendQuestion(s)}>{s}<ArrowUpRight size={13}/></button>)}</div>}
          <div ref={bottomRef}/>
        </div>
        <form className="chat-input" onSubmit={e => { e.preventDefault(); sendQuestion() }}><input value={question} onChange={e => setQuestion(e.target.value)} placeholder="Ask about my experience..." maxLength={1200}/><button type="submit" disabled={!question.trim() || loading} aria-label="Send message"><Send size={17}/></button></form>
        <div className="chat-footnote">Answers are grounded in the uploaded resume.</div>
      </motion.aside>}
    </AnimatePresence>
  </>
}

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const [health, setHealth] = useState('checking')
  useEffect(() => {
    fetch(`${API_BASE}/api/health`).then(r => r.json()).then(d => setHealth(d.llm_configured && d.qdrant === 'connected' ? 'ready' : 'setup')).catch(() => setHealth('offline'))
  }, [])
  const scrollTo = id => { document.querySelector(id)?.scrollIntoView({ behavior: 'smooth' }); setMenuOpen(false) }

  return <div className="site-shell">
    <div className="ambient ambient-one"/><div className="ambient ambient-two"/>
    <header className="topbar"><a className="brand" href="#home" onClick={e => { e.preventDefault(); scrollTo('#home') }}><span className="brand-mark">VP</span><span>vikrant<span className="brand-dot">.</span></span></a>
      <nav className={menuOpen ? 'nav-links open' : 'nav-links'}>{navItems.map(([name, href]) => <a key={name} href={href} onClick={e => { e.preventDefault(); scrollTo(href) }}>{name}</a>)}<a className="nav-contact" href="#contact" onClick={e => { e.preventDefault(); scrollTo('#contact') }}>Let’s talk <ArrowUpRight size={14}/></a></nav>
      <button className="mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">{menuOpen ? <X/> : <Menu/>}</button>
    </header>

    <main>
      <section className="hero section-wrap" id="home">
        <div className="hero-copy"><motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .5 }} className="availability"><span className="pulse-dot"/> BUILDING INTELLIGENT BACKEND SYSTEMS</motion.div>
          <motion.h1 initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .6, delay: .08 }}>Hi, I’m Vikrant<br/><span className="gradient-text">Prasad.</span></motion.h1>
          <motion.p className="hero-lead" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .6, delay: .16 }}><strong>Gen AI and Java Backend Developer</strong> building intelligent RAG applications, scalable backend services and reliable data pipelines.</motion.p>
          <motion.div className="hero-actions" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .5, delay: .24 }}><a className="button-primary" href="#projects" onClick={e => { e.preventDefault(); scrollTo('#projects') }}>Explore my work <ArrowUpRight size={16}/></a><a className="button-secondary" href={resumeUrl} download><Download size={16}/> Download resume</a></motion.div>
          <motion.div className="hero-meta" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .4 }}><span><MapPin size={14}/> India</span><span className="meta-divider"/><span><span className={`status-dot ${health === 'ready' ? 'ready' : ''}`}/>{health === 'ready' ? 'AI assistant ready' : health === 'offline' ? 'API not connected' : 'AI assistant setup pending'}</span></motion.div>
        </div>
        <motion.div className="hero-visual" initial={{ opacity: 0, scale: .92, rotate: 2 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ duration: .8, delay: .2 }}>
          <div className="visual-orbit orbit-a"/><div className="visual-orbit orbit-b"/><div className="visual-core"><div className="core-grid"/><div className="core-initials">VP<span>.</span></div><div className="core-caption">BACKEND × GENAI</div></div>
          <div className="float-card float-top"><span className="float-icon purple"><Sparkles size={16}/></span><div><strong>RAG Systems</strong><small>Retrieve · Rerank · Generate</small></div></div>
          <div className="float-card float-bottom"><span className="float-icon blue"><Code2 size={16}/></span><div><strong>Backend Engineering</strong><small>Java · Python · Distributed systems</small></div></div>
          <div className="orbit-tag tag-left">01 / AI</div><div className="orbit-tag tag-right">02 / DATA</div>
        </motion.div>
        <a className="scroll-cue" href="#about" onClick={e => { e.preventDefault(); scrollTo('#about') }}><span>SCROLL TO EXPLORE · ABOUT ME</span><ArrowDown size={14}/></a>
      </section>

      <section className="metrics-strip"><div className="metrics-inner"><div><strong>4.7<span>+</span></strong><small>Years overall experience*</small></div><div><strong>2<span>+</span></strong><small>Years in GenAI & RAG*</small></div><div><strong>40<span>M</span></strong><small>CDC records / day</small></div><div><strong>84<span>+</span></strong><small>Spring Boot services</small></div></div><p>*Experience figures are stated in the supplied resume.</p></section>

      <section className="section-wrap content-section" id="about"><SectionHeading eyebrow="01 — ABOUT ME" title={<>I build <span className="gradient-text">AI-powered solutions</span><br/>backed by strong engineering.</>} detail="GenAI and RAG are my primary focus, supported by hands-on backend and data engineering experience."/>
        <div className="about-grid">
          <div className="about-copy">
            <div className="about-focus-label"><Sparkles size={14}/> PRIMARY FOCUS · GENERATIVE AI & RAG</div>
            <p><strong>I don’t just write code — I build systems that turn enterprise knowledge into useful answers.</strong> I’m Vikrant Prasad, a Software Engineer with 4.7 years of overall experience. My primary specialization is Python-based Generative AI and Retrieval-Augmented Generation (RAG), with more than 2 years of focused experience building solutions in the banking domain.</p>
            <p>At Infosys, I contribute to a GenAI-powered L1 Support Knowledge Assistant that brings together internal PDFs, PowerPoint presentations and database resources. My work includes document ingestion and preparation, embedding generation, Qdrant indexing, semantic retrieval, reranking and connecting relevant context to LLM-powered responses using FastAPI, Pydantic, LangChain and LangGraph.</p>
            <p>My foundation in Java backend engineering adds another dimension: 2.5 years across Java, Spring Boot, Kafka, Kafka Streams, CDC pipelines and enterprise data processing. I enjoy building the backend services and data flows that make AI applications dependable in real-world environments.</p>
            <div className="about-links"><a href={githubUrl} target="_blank" rel="noreferrer"><Github size={16}/> GitHub <ArrowUpRight size={13}/></a><a href={linkedinUrl} target="_blank" rel="noreferrer"><Linkedin size={16}/> LinkedIn <ArrowUpRight size={13}/></a></div>
            <div className="about-facts">
              <div><span>Currently working on</span><strong>GenAI-powered L1 Support Knowledge Assistant (RAG) and real-time CDC pipelines</strong></div>
              <div><span>Currently learning</span><strong>LLMs · RAG · Generative AI · MLOps</strong></div>
              <div><span>Daily impact</span><strong>Approximately 40M CDC records processed daily across 84+ microservices</strong></div>
              <div><span>Ask me about</span><strong>RAG · GenAI · Python · FastAPI · LangChain · LangGraph · Java · Spring Boot · Kafka</strong></div>
            </div>
            <div className="about-note"><Quote size={21}/><p>“Build systems that scale, not systems that break.”</p><span>MY ENGINEERING APPROACH</span></div>
          </div>
          <div className="about-stats" aria-label="Experience and engineering highlights">
            <div className="about-stat stat-primary"><strong>2<span>+</span></strong><b>Years in GenAI & RAG</b><small>Primary specialization · Banking domain</small></div>
            <div className="about-stat"><strong>4.7</strong><b>Years overall experience</b><small>Java backend + GenAI development</small></div>
            <div className="about-stat"><strong>40<span>M+</span></strong><b>CDC records / day</b><small>Real-time banking data platform</small></div>
            <div className="about-stat"><strong>84<span>+</span></strong><b>Spring Boot microservices</b><small>Kafka CDC event processing</small></div>
            <div className="about-stat"><strong>100<span>M+</span></strong><b>Legacy policy records</b><small>Migration contribution using Spark</small></div>
            <div className="about-stat"><strong>70<span>M+</span></strong><b>Records in retry framework</b><small>Configurable Spring Batch retries</small></div>
          </div>
        </div>
      </section>

      <section className="section-wrap content-section" id="experience"><SectionHeading eyebrow="02 — CAREER JOURNEY" title={<>Experience built on <span className="gradient-text">real systems.</span></>} detail="From enterprise backend services to retrieval-augmented generation in the banking domain."/>
        <div className="timeline">{experiences.map((exp, idx) => <motion.article className="experience-card" key={exp.company} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .15 }} transition={{ duration: .5 }}><div className="timeline-marker"><span>{idx + 1}</span></div><div className="experience-top"><div><span className="company-tag">{exp.tag}</span><h3>{exp.company}</h3><p>{exp.role}</p></div><div className="experience-date"><strong>{exp.period}</strong><span>{exp.location}</span></div></div>{exp.projects.map(project => <div className="role-project" key={project.name}><h4>{project.name}</h4><span className="stack-line">{project.stack}</span><ul>{project.bullets.map(b => <li key={b}>{b}</li>)}</ul></div>)}</motion.article>)}</div>
      </section>

      <section className="section-wrap content-section" id="skills"><SectionHeading eyebrow="03 — TECHNOLOGY ARSENAL" title={<>My <span className="gradient-text">GenAI, RAG & backend</span> toolkit.</>} detail="A focused technology stack led by Generative AI and retrieval engineering, backed by Java services, streaming systems and enterprise data platforms."/>
        <div className="skills-grid">{skills.map((group, i) => { const Icon = group.icon; return <motion.div className={`skill-card ${group.featured ? 'skill-card-featured' : ''}`} key={group.title} initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .15 }} transition={{ delay: i * .05 }}><div className="skill-card-head"><span className="skill-icon"><Icon size={18}/></span><h3>{group.title}</h3></div><div className="skill-tags">{group.items.map(item => <span key={item}>{item}</span>)}</div></motion.div>})}</div>
      </section>

      <section className="section-wrap content-section" id="projects"><SectionHeading eyebrow="04 — SELECTED WORK" title={<>Systems, pipelines & <span className="gradient-text">AI applications.</span></>} detail="Selected professional and personal projects described in my resume."/>
        <div className="projects-grid">{projects.map((project, i) => { const Icon = project.icon; return <motion.article className={`project-card ${project.featured ? 'featured' : ''}`} key={project.n} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .15 }} transition={{ delay: i * .06 }}><div className="project-card-top"><span className="project-number">{project.n} / 04</span><span className="project-icon"><Icon size={19}/></span></div><span className="project-category">{project.category}</span><h3>{project.title}</h3><p>{project.description}</p><div className="project-stack">{project.stack.map(s => <span key={s}>{s}</span>)}</div></motion.article>})}</div>
      </section>

      <section className="section-wrap content-section architecture-section" id="architecture">
        <SectionHeading eyebrow="05 — SYSTEM ARCHITECTURE & DESIGN" title={<>Designing a secure <span className="gradient-text">RAG workflow.</span></>} detail="An end-to-end view of the knowledge assistant: asynchronous knowledge ingestion, permission-aware retrieval and grounded answer generation."/>

        <div className="architecture-overview">
          <div className="architecture-lane-heading"><span className="architecture-lane-icon"><Database size={16}/></span><div><strong>Knowledge ingestion · Offline / asynchronous path</strong><small>Prepare enterprise knowledge before users ask questions.</small></div></div>
          <div className="architecture-flow" aria-label="Document ingestion architecture">
            <div className="architecture-node"><FileText/><strong>Knowledge sources</strong><small>PDF · PowerPoint · DB resources</small></div>
            <ArrowRight className="architecture-arrow"/>
            <div className="architecture-node"><Layers3/><strong>Ingestion & preparation</strong><small>Extract · clean · chunk · attach metadata</small></div>
            <ArrowRight className="architecture-arrow"/>
            <div className="architecture-node"><Cpu/><strong>Embedding generation</strong><small>Convert chunks into vectors</small></div>
            <ArrowRight className="architecture-arrow"/>
            <div className="architecture-node architecture-node-primary"><Database/><strong>Qdrant vector store</strong><small>Vectors + searchable metadata</small></div>
          </div>

          <div className="architecture-lane-heading query-lane-heading"><span className="architecture-lane-icon"><MessageCircle size={16}/></span><div><strong>Question answering · Online request path</strong><small>Authenticate, authorize, retrieve and generate a grounded response.</small></div></div>
          <div className="architecture-flow query-flow" aria-label="Question answering architecture">
            <div className="architecture-node"><MessageCircle/><strong>React chat UI</strong><small>Question + conversation history</small></div>
            <ArrowRight className="architecture-arrow"/>
            <div className="architecture-node"><Server/><strong>FastAPI endpoint</strong><small>Validate request · orchestrate workflow</small></div>
            <ArrowRight className="architecture-arrow"/>
            <div className="architecture-node architecture-node-secure"><ShieldCheck/><strong>Identity & access check</strong><small>Resolve caller and permitted customer scope</small></div>
            <ArrowRight className="architecture-arrow"/>
            <div className="architecture-node"><Workflow/><strong>Retrieve & rerank</strong><small>Scoped vector search · relevant context</small></div>
            <ArrowRight className="architecture-arrow"/>
            <div className="architecture-node architecture-node-primary"><Sparkles/><strong>LLM response</strong><small>Grounded answer + source references</small></div>
          </div>
        </div>

        <div className="architecture-detail-grid">
          <article className="architecture-detail-card"><span className="architecture-detail-kicker">01 / INGESTION DESIGN</span><h3>Prepare once, retrieve many times.</h3><p>Ingestion is separated from chat-time requests. Source files and database resources are extracted, normalized and divided into retrieval-sized chunks. Each chunk is embedded and indexed in Qdrant with metadata needed for filtering and traceability.</p><div className="architecture-tags"><span>Document parsing</span><span>Chunking</span><span>Embeddings</span><span>Qdrant indexing</span></div></article>
          <article className="architecture-detail-card"><span className="architecture-detail-kicker">02 / RETRIEVAL DESIGN</span><h3>Relevant context, not the whole knowledge base.</h3><p>The question is converted into an embedding and used for semantic retrieval. Candidate chunks are reranked for relevance, then only the selected context is passed into the LLM prompt to produce a context-grounded answer.</p><div className="architecture-tags"><span>Semantic search</span><span>Top-K retrieval</span><span>Reranking</span><span>Grounded generation</span></div></article>
          <article className="architecture-detail-card architecture-security-card"><span className="architecture-detail-kicker">03 / AUTHENTICATION & AUTHORIZATION</span><h3>Enforce customer-level data isolation.</h3><p>Authenticate the caller at the API boundary, derive the customer identity and allowed policy scope from trusted server-side identity data, and apply that scope as a metadata filter during vector retrieval. Never trust a customer ID supplied only in the question or UI.</p><div className="security-steps"><span><ShieldCheck size={14}/> Verify caller identity</span><span><Check size={14}/> Resolve customer / policy permissions</span><span><Check size={14}/> Filter Qdrant retrieval by access scope</span><span><Check size={14}/> Return only authorized context and sources</span></div></article>
          <article className="architecture-detail-card"><span className="architecture-detail-kicker">04 / API & RESPONSE DESIGN</span><h3>Keep the service boundary explicit.</h3><p>FastAPI exposes the chat and health endpoints used by the React application. Pydantic validates request payloads; the response returns the generated answer together with source file and page details so the UI can display supporting references.</p><div className="architecture-tags"><span>React</span><span>FastAPI</span><span>Pydantic</span><span>Source attribution</span></div></article>
        </div>
        <p className="architecture-note"><ShieldCheck size={15}/> Security design note: identity-provider configuration, token format and permission-store implementation should reflect the actual backend deployment. The frontend does not make authorization decisions; access control belongs on the trusted API / retrieval side.</p>
      </section>

      <section className="section-wrap content-section" id="education"><SectionHeading eyebrow="06 — EDUCATION & CREDENTIALS" title={<>The foundation <span className="gradient-text">behind the work.</span></>}/>
        <div className="education-grid"><div className="education-card"><div className="education-icon"><GraduationCap size={20}/></div><div><span className="education-type">BACHELOR’S DEGREE · 2019–2022</span><h3>B.Tech, Computer Science and Engineering</h3><p>Feroze Gandhi Institute of Technology, Raebareli, Uttar Pradesh</p><strong>8.48 SGPA</strong></div></div><div className="education-card"><div className="education-icon"><GraduationCap size={20}/></div><div><span className="education-type">DIPLOMA · 2016–2019</span><h3>Diploma, Information Technology</h3><p>Government Polytechnic, Mirzapur, Uttar Pradesh</p><strong>82%</strong></div></div></div>
        <div className="cert-row"><span className="cert-label">CERTIFICATIONS</span><div><span><Check size={14}/> Microsoft Certified: Azure Fundamentals (AZ-900) · Mar 2022</span><span><Check size={14}/> Certified Silver Developer · IIT Kanpur · 2020</span></div></div>
      </section>

      <section className="cta-section section-wrap"><div className="cta-glow"/><span className="eyebrow">HAVE A PROJECT IN MIND?</span><h2>Let’s build something<br/><span className="gradient-text">meaningful.</span></h2><p>Interested in GenAI, RAG systems or backend engineering? I’d be glad to connect.</p><a className="button-primary" href="https://mail.google.com/mail/?view=cm&fs=1&to=vikrantprasad35%40gmail.com&su=Portfolio%20Contact" target="_blank" rel="noreferrer" aria-label="Start an email conversation with Vikrant in Gmail">Start a conversation <ArrowUpRight size={16}/></a></section>
    </main>

    <footer className="footer section-wrap" id="contact"><div className="footer-main"><div><a className="brand" href="#home"><span className="brand-mark">VP</span><span>vikrant<span className="brand-dot">.</span></span></a><p>GenAI & RAG Developer<br/>Backend Engineer</p></div><div className="footer-contact"><a href="mailto:vikrantprasad35@gmail.com"><Mail size={16}/> vikrantprasad35@gmail.com <ArrowUpRight size={13}/></a><a href="tel:+917269083668"><Phone size={16}/> +91 7269083668</a><a href={linkedinUrl} target="_blank" rel="noreferrer"><Linkedin size={16}/> LinkedIn <ArrowUpRight size={13}/></a><a href={githubUrl} target="_blank" rel="noreferrer"><Github size={16}/> GitHub <ArrowUpRight size={13}/></a></div></div><div className="footer-bottom"><span>© {new Date().getFullYear()} Vikrant Prasad. Built with curiosity & code.</span><a href="#home" onClick={e => { e.preventDefault(); scrollTo('#home') }}>BACK TO TOP ↑</a></div></footer>
    <ChatWidget open={chatOpen} setOpen={setChatOpen}/>
  </div>
}
