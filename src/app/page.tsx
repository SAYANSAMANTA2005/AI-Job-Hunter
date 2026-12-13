'use client';

import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Activity, ArrowUpRight, Bell, BriefcaseBusiness, Building2, CheckCircle2,
  ChevronRight, CloudUpload, FileText, Github, LayoutDashboard, Mail,
  Search, Settings, Sparkles, Target, TrendingUp, Zap
} from 'lucide-react';
import type { Job } from '@/lib/jobs';

const navigation = [
  { label: 'Overview', icon: LayoutDashboard },
  { label: 'Job Discovery', icon: BriefcaseBusiness },
  { label: 'Resume Studio', icon: FileText },
  { label: 'Company Research', icon: Building2 },
  { label: 'Project Lab', icon: Github },
  { label: 'Applications', icon: CheckCircle2 },
  { label: 'Settings', icon: Settings }
];

function Stat({ icon, label, value, note }: { icon: ReactNode; label: string; value: string; note: string }) {
  return <article className="stat-card"><div className="stat-top"><span>{label}</span><span className="stat-icon">{icon}</span></div><strong>{value}</strong><small>{note}</small></article>;
}

export default function Home() {
  const [active, setActive] = useState('Overview');
  const [jobs, setJobs] = useState<Job[]>([]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All');
  const [resumeName, setResumeName] = useState('No resume selected');
  const [resumeNotice, setResumeNotice] = useState('Choose your master resume to begin.');

  useEffect(() => {
    fetch('/api/jobs').then((response) => {
      if (!response.ok) throw new Error('Unable to load jobs');
      return response.json();
    }).then((data: { jobs: Job[] }) => setJobs(data.jobs)).catch(() => setJobs([]));
  }, []);

  const filteredJobs = useMemo(() => jobs.filter((job) => {
    const matchesType = filter === 'All' || job.type === filter;
    const haystack = `${job.role} ${job.company} ${job.location} ${job.skills.join(' ')}`.toLowerCase();
    return matchesType && haystack.includes(query.toLowerCase());
  }), [jobs, filter, query]);

  function handleResume(file?: File) {
    if (!file) return;
    const supported = /\.(pdf|docx)$/i.test(file.name);
    if (!supported) {
      setResumeNotice('Please select a PDF or DOCX file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setResumeNotice('File is larger than the 10 MB MVP limit.');
      return;
    }
    setResumeName(file.name);
    setResumeNotice('Selected in this browser session. Secure upload and parsing are not connected yet.');
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark"><Sparkles size={19} /></div><div><b>careerpilot<span>AI</span></b><small>CAREER COMMAND CENTER</small></div></div>
        <div className="workspace"><div className="avatar">SS</div><div><b>Sayan Samanta</b><small>Personal workspace</small></div><ChevronRight size={15} /></div>
        <p className="nav-heading">WORKSPACE</p>
        <nav className="nav-list">{navigation.map(({ label, icon: Icon }) => <button key={label} onClick={() => setActive(label)} className={active === label ? 'nav-link active' : 'nav-link'}><Icon size={17} /><span>{label}</span>{label === 'Job Discovery' && <i>{jobs.length}</i>}</button>)}</nav>
        <div className="sidebar-bottom"><div className="automation-card"><div className="automation-title"><Zap size={15} /> AI automation</div><p>Connect your accounts to activate discovery, resume tailoring and email digests.</p><button onClick={() => setActive('Settings')}>Configure integrations <ArrowUpRight size={13} /></button></div><div className="profile-row"><div className="avatar tiny">SS</div><div><b>Sayan Samanta</b><small>Personal workspace</small></div><Settings size={16} /></div></div>
      </aside>

      <section className="main-area">
        <header className="topbar"><div className="breadcrumb">Workspace <ChevronRight size={13} /> <b>{active}</b></div><div className="top-actions"><span className="system-status"><i /> MVP workspace</span><button className="icon-button" aria-label="Notifications"><Bell size={18} /></button><div className="avatar tiny">SS</div></div></header>
        <div className="content">
          <div className="welcome-row"><div><div className="eyebrow"><Sparkles size={13} /> YOUR SOFTWARE CAREER WORKSPACE</div><h1>{active === 'Overview' ? 'Good evening, Sayan' : active}</h1><p>Discover opportunities, organize your applications and prepare stronger submissions.</p></div><button className="primary-button" onClick={() => setActive('Job Discovery')}><Search size={16} /> Find opportunities</button></div>

          <div className="notice-banner"><div className="notice-icon"><Target size={20} /></div><div><b>Your workspace foundation is ready</b><p>Upload your master resume and connect providers as the next integrations are implemented.</p></div><button onClick={() => setActive('Resume Studio')}>Set up resume <ChevronRight size={15} /></button></div>

          <div className="stats-grid">
            <Stat icon={<BriefcaseBusiness />} label="Jobs discovered" value="—" note="Live providers not connected" />
            <Stat icon={<Target />} label="Strong matches" value="—" note="Matching engine pending" />
            <Stat icon={<FileText />} label="Tailored resumes" value="0" note="No resumes generated" />
            <Stat icon={<TrendingUp />} label="Applications" value="0" note="Tracking not connected" />
          </div>

          <div className="dashboard-grid">
            <section className="panel job-panel">
              <div className="panel-heading"><div><h2>Opportunity preview</h2><p>Illustrative records to preview the discovery interface.</p></div><button className="link-button" onClick={() => setActive('Job Discovery')}>Explore <ArrowUpRight size={14} /></button></div>
              <div className="search-controls"><label className="search-field"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search roles, companies or skills..." /></label><select aria-label="Filter by job type" value={filter} onChange={(event) => setFilter(event.target.value)}><option>All</option><option>Internship</option><option>Full-time</option></select></div>
              <div className="job-list">{filteredJobs.map((job) => <article className="job-row" key={job.id}><div className="company-avatar">{job.company.slice(0, 1)}</div><div className="job-details"><div className="job-title">{job.role}<span className="sample-pill">Sample</span></div><div className="job-meta">{job.company} <span>•</span> {job.location} <span>•</span> {job.mode}</div><div className="skill-tags">{job.skills.map((skill) => <span key={skill}>{skill}</span>)}</div></div><a className="job-open" href={job.url} target="_blank" rel="noreferrer" aria-label={`Open ${job.role}`}><ArrowUpRight size={17} /></a></article>)}{filteredJobs.length === 0 && <p className="empty-state">No sample roles match this search.</p>}</div>
              <p className="sample-disclaimer">Demo data only — these are not real vacancies. Live job-source integrations are not yet configured.</p>
            </section>

            <div className="right-column">
              <section className="panel resume-panel"><div className="panel-heading"><div><h2>Master resume</h2><p>Choose the source resume for future tailoring.</p></div><FileText className="subtle-icon" size={18} /></div><label className="upload-zone"><input type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(event) => handleResume(event.target.files?.[0])} /><span className="upload-symbol"><CloudUpload size={19} /></span><b>Upload or replace resume</b><small>PDF or DOCX · up to 10 MB</small><em><span>Choose file</span></em></label><div className="resume-file"><div className="pdf-badge">CV</div><div className="resume-file-info"><b>{resumeName}</b><small>{resumeNotice}</small></div></div><p className="privacy-note"><CheckCircle2 size={13} /> This MVP does not send or persist the selected file.</p></section>
              <section className="panel integrations-panel"><div className="panel-heading"><div><h2>Integrations</h2><p>Connections planned for the next milestones.</p></div><Activity className="subtle-icon" size={18} /></div><div className="integration-row"><span className="integration-icon"><Github /></span><div><b>GitHub</b><small>Project generation and repository access</small></div><span className="connection-state">Not connected</span></div><div className="integration-row"><span className="integration-icon"><Mail /></span><div><b>Gmail</b><small>Job alerts and daily digest delivery</small></div><span className="connection-state">Not connected</span></div><button className="secondary-button" onClick={() => setActive('Settings')}>Manage integrations <ArrowUpRight size={14} /></button></section>
            </div>
          </div>

          <div className="quick-grid"><article className="quick-card"><span className="quick-icon violet"><Sparkles size={17} /></span><div><b>Resume intelligence</b><p>Extract skills and tailor resumes against verified job requirements.</p></div><ChevronRight size={16} /></article><article className="quick-card"><span className="quick-icon blue"><Building2 size={17} /></span><div><b>Company research</b><p>Understand teams, products and role expectations before applying.</p></div><ChevronRight size={16} /></article><article className="quick-card"><span className="quick-icon amber"><Zap size={17} /></span><div><b>Project lab</b><p>Plan and build job-relevant portfolio projects with test gates.</p></div><ChevronRight size={16} /></article></div>
          <footer>CareerPilot AI <span>•</span> Private career workspace <span>•</span> MVP build</footer>
        </div>
      </section>
    </main>
  );
}
