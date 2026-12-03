import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, ArrowDownLeft, ArrowUpRight, BookOpen, Check, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Flame, Footprints, Leaf, Menu, Moon, Pencil, Plus, Search, Settings2, Sparkles, Sun, Target, Waves, X } from 'lucide-react';

const initial = [
  { id: 1, name: 'Morning pages', category: 'Mindfulness', icon: 'book', color: '#e8c79e', goal: 'Every day', done: [] },
  { id: 2, name: 'Move your body', category: 'Health', icon: 'move', color: '#a8c6b0', goal: 'Every day', done: [] },
  { id: 3, name: 'Read 20 pages', category: 'Learning', icon: 'read', color: '#c4b8d7', goal: '5 days / week', done: [] },
  { id: 4, name: 'Evening wind-down', category: 'Mindfulness', icon: 'moon', color: '#e9c2ae', goal: 'Every day', done: [] },
];
const icons = { book: BookOpen, move: Footprints, read: BookOpen, moon: Moon, leaf: Leaf, waves: Waves, target: Target };
const weekdays = ['M','T','W','T','F','S','S'];
const dateText = new Intl.DateTimeFormat('en', { weekday:'long', month:'long', day:'numeric' }).format(new Date());
const dateKey = (date) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
const dayStreak = (habit) => {
  const dates = new Set(habit.done || []);
  const cursor = new Date();
  if (!dates.has(dateKey(cursor))) cursor.setDate(cursor.getDate()-1);
  let count = 0;
  while (dates.has(dateKey(cursor))) { count++; cursor.setDate(cursor.getDate()-1); }
  return count;
};
const apiBase = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const api = async (path, options = {}) => {
  const token = localStorage.getItem('daymark-session');
  const response = await fetch(`${apiBase}${path}`, { ...options, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) } });
  if (!response.ok) throw new Error(`API request failed (${response.status})`);
  return response.status === 204 ? null : response.json();
};
const fromApi = (habit) => ({ ...habit, id: habit._id, done: (habit.completions || []).map(value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : dateKey(new Date(value))) });
const toApi = (habit) => ({ name: habit.name, category: habit.category, icon: habit.icon, color: habit.color, goal: habit.goal, completions: habit.done || [] });
function App() {
  const [habits, setHabits] = useState(() => { try { return JSON.parse(localStorage.getItem('daymark-habits')) || initial; } catch { return initial; } });
  const [account, setAccount] = useState(null);
  const [activeDate, setActiveDate] = useState(dateKey(new Date()));
  const [page, setPage] = useState('Overview');
  const [theme, setTheme] = useState(() => localStorage.getItem('daymark-theme') || 'light');
  const [thought, setThought] = useState(() => localStorage.getItem('daymark-thought') || 'Small steps every day add up to big change.');
  const [editingThought, setEditingThought] = useState(false);
  const [profileMenu, setProfileMenu] = useState(false);
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem('daymark-theme', theme); }, [theme]);
  const [apiStatus, setApiStatus] = useState('connecting');
  useEffect(() => {
    let active = true;
    if (!localStorage.getItem('daymark-session')) { setApiStatus('offline'); return () => { active = false; }; }
    api('/auth/me').then(user => { if (active) setAccount(user); return api('/habits'); }).then(items => { if (!active) return; const next = items.map(fromApi); setHabits(next); localStorage.setItem('daymark-habits', JSON.stringify(next)); setApiStatus('connected'); }).catch(() => { if (active) { localStorage.removeItem('daymark-session'); setAccount(null); setApiStatus('offline'); } });
    return () => { active = false; };
  }, []);
  const [showAdd, setShowAdd] = useState(false); const [name, setName] = useState(''); const [category, setCategory] = useState('Mindfulness'); const [search, setSearch] = useState('');
  const persist = (next) => { setHabits(next); localStorage.setItem('daymark-habits', JSON.stringify(next)); };
  const toggle = async (id) => {
    const habit = habits.find(h => h.id === id); if (!habit) return;
    const done = (habit.done || []).includes(activeDate) ? habit.done.filter(d => d !== activeDate) : [...(habit.done || []), activeDate];
    persist(habits.map(h => h.id === id ? { ...h, done } : h));
    if (apiStatus === 'connected') try { const saved = await api(`/habits/${id}/completions`, { method: 'PATCH', body: JSON.stringify({ date: activeDate }) }); persist(habits.map(h => h.id === id ? fromApi(saved) : h)); } catch { setApiStatus('offline'); }
  };
  const addHabit = async (e) => { e.preventDefault(); if (!name.trim()) return; const habit = { id: Date.now(), name: name.trim(), category, icon: 'leaf', color: '#b8cdb7', goal: 'Every day', done: [] }; persist([...habits, habit]); if (apiStatus === 'connected') try { const saved = fromApi(await api('/habits', { method: 'POST', body: JSON.stringify(toApi(habit)) })); persist([...habits, saved]); } catch { setApiStatus('offline'); } setName(''); setShowAdd(false); };
  const visible = habits.filter(h => h.name.toLowerCase().includes(search.toLowerCase()));
  const complete = habits.filter(h => (h.done || []).includes(activeDate)).length;
  const week = Array.from({length:7}, (_,i) => { const d = new Date(); const monday = (d.getDay()+6)%7; d.setDate(d.getDate()-monday+i); return d; });
  const activeDay = week.findIndex(d => dateKey(d) === activeDate);
  const weekly = useMemo(() => { const dates = week.map(dateKey); const total = habits.reduce((n,h)=>n+dates.filter(d=>(h.done||[]).includes(d)).length,0); return Math.round(total / Math.max(1,habits.length*7)*100); }, [habits]);
  const removeHabit = async (id) => { if (window.confirm('Delete this habit and its check-in history?')) { persist(habits.filter(h => h.id !== id)); if (apiStatus === 'connected') try { await api(`/habits/${id}`, { method: 'DELETE' }); } catch { setApiStatus('offline'); } } };
  const signedIn = useCallback((result) => { localStorage.setItem('daymark-session', result.token); setAccount(result.user); setApiStatus('connected'); api('/habits').then(items => { const next = items.map(fromApi); setHabits(next); localStorage.setItem('daymark-habits', JSON.stringify(next)); }).catch(() => setApiStatus('offline')); }, []);
  const signOut = async () => { try { await api('/auth/logout', { method: 'POST' }); } catch {} localStorage.removeItem('daymark-session'); setAccount(null); setHabits([]); };
  if (!account) return <AuthScreen onSignedIn={signedIn}/>;
  return <div className="app-shell">
    <aside className="sidebar">
      <div className="nav-label">MENU</div><nav>{[['Overview',Activity],['My habits',Target],['Streaks',Flame],['Settings',Settings2]].map(([label,Icon])=><button key={label} className={`nav-item ${page===label?'selected':''}`} onClick={()=>setPage(label)}><Icon size={17}/>{label}{label==='Overview'&&<span className="nav-count">{complete}/{habits.length}</span>}</button>)}</nav>
      <div className="nav-label focus-label">YOUR FOCUS</div><div className="focus-item"><i style={{background:'#d7b48c'}}/> Mindfulness <span>2</span></div><div className="focus-item"><i style={{background:'#8fac99'}}/> Health <span>1</span></div><div className="focus-item"><i style={{background:'#a899bd'}}/> Learning <span>1</span></div>
      <div className="sidebar-bottom"><button className="quote" onClick={()=>setEditingThought(true)} aria-label="Edit your personal thought"><Sparkles size={15}/><Pencil size={13} className="quote-edit"/><p>{thought || 'Click to add your thought…'}</p><span>{thought?'Your thought · Click to edit':'Add a personal thought'}</span></button><div className="profile"><div className="avatar dark">{account.name?.[0]?.toUpperCase()||'U'}</div><div><b>{account.name}</b><small>{account.email}</small></div><button className="signout-button" onClick={()=>setProfileMenu(!profileMenu)} aria-label="Open account menu" title="Account menu"><Menu size={16}/></button>{profileMenu&&<div className="profile-menu"><b>Signed in as</b><span>{account.email}</span><button onClick={signOut}>Switch account</button><button onClick={signOut}>Sign out</button></div>}</div></div>
    </aside>
    <main className="main"><header className="topbar"><div className="topbar-brand"><span className="brand-mark"><DaymarkMark/></span><span>daymark</span></div><div className="top-actions"><label className="nav-search"><Search size={17}/><input type="search" aria-label="Search habits" value={search} onFocus={()=>setPage('My habits')} onChange={e=>{setSearch(e.target.value);setPage('My habits')}} placeholder="Search habits…"/><button type="button" className="search-clear" aria-label="Clear habit search" onClick={()=>setSearch('')} style={{display:search?'grid':'none'}}><X size={14}/></button></label><button className="icon-button theme-toggle" aria-label={`Switch to ${theme==='light'?'dark':'light'} mode`} onClick={()=>setTheme(theme==='light'?'dark':'light')}>{theme==='light'?<Moon size={17}/>:<Sun size={17}/>}</button></div></header>
      <section className="welcome"><div><div className="eyebrow">{dateText.toUpperCase()} <span>·</span> YOUR DAILY CHECK-IN</div><h1>A little progress<br/><em>goes a long way.</em></h1><p>Show up for yourself today. The rest will follow.</p></div></section>
      <section className="summary"><div className="summary-main"><div className="summary-title">TODAY'S PROGRESS <span className="live-dot"/> <small>IN MOTION</small></div><div className="progress-row"><div className="progress-track"><i style={{width:`${habits.length?complete/habits.length*100:0}%`}}/></div><strong>{complete}<small> / {habits.length}</small></strong></div><div className="progress-caption">{complete===habits.length && habits.length ? 'You showed up for every habit today. Beautiful work.' : `${habits.length-complete} ${habits.length-complete===1?'habit':'habits'} left in your daily practice`}</div></div><div className="summary-stat"><div className="stat-icon flame"><Flame size={17}/></div><div><small>BEST STREAK</small><b>{Math.max(0,...habits.map(dayStreak))} <i>days</i></b></div></div><div className="summary-stat"><div className="stat-icon trend"><ArrowUpRight size={17}/></div><div><small>THIS WEEK</small><b>{weekly}<i>% done</i></b></div></div></section>
      {page==='Settings' ? <section className="settings-page"><div className="section-kicker">PREFERENCES</div><h2>Settings</h2><p>Make Daymark feel right for you.</p><article className="settings-card"><div><b>Appearance</b><small>Choose how Daymark looks on this device.</small></div><div className="theme-options"><button className={theme==='light'?'chosen':''} onClick={()=>setTheme('light')}><Sun size={17}/> Light</button><button className={theme==='dark'?'chosen':''} onClick={()=>setTheme('dark')}><Moon size={17}/> Dark</button></div></article><article className="settings-card"><div><b>Your habit data</b><small>Download a copy of your habits and check-in history.</small></div><button className="settings-action" onClick={()=>{const blob=new Blob([JSON.stringify({habits,exportedAt:new Date().toISOString()},null,2)],{type:'application/json'});const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download='daymark-habits.json';link.click();URL.revokeObjectURL(link.href)}}>Export data</button></article><article className="settings-card"><div><b>Daily reminder</b><small>Use your device reminder to build a consistent check-in routine.</small></div><span className="settings-note">Coming soon</span></article></section> : page==='Streaks' ? <section className="streaks-page"><div className="streaks-main"><div className="section-kicker">YOUR CONSISTENCY</div><h2>Streaks & milestones</h2><div className="streak-grid">{habits.map(h=><article className="streak-card" key={h.id}><span>{h.name}</span><b><Flame size={18}/>{dayStreak(h)} <small>day streak</small></b><small>Longest run is based on your check-in history</small></article>)}</div></div><aside className="streaks-side"><Heatmap habits={habits}/></aside></section> : <div className={page==='My habits'?'habits-page':''}><section className="habits-section"><div className="section-head"><div><div className="section-kicker">YOUR ROUTINE</div><h2>{page==='My habits'?'All habits':'Daily habits'} <span>{habits.length}</span></h2></div><div className="head-tools"><label className="search"><Search size={15}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Find a habit"/></label><button className="add-button" onClick={()=>setShowAdd(true)}><Plus size={16}/> Add habit</button></div></div>
      <div className="week-card"><div className="week-label"><span>THIS WEEK</span></div><div className="week-days">{week.map((d,i)=><button className={`day ${activeDate===dateKey(d)?'active':''} ${dateKey(d)===dateKey(new Date())?'today':''}`} key={i} onClick={()=>setActiveDate(dateKey(d))}><small>{weekdays[i]}</small><b>{d.getDate()}</b><i className={habits.some(h=>(h.done||[]).includes(dateKey(d)))?'past':''}/></button>)}</div><span className="week-caption">Your week, one day at a time</span></div>
      <div className="list-head"><span>HABIT</span><span>GOAL</span><span>STREAK</span><span>TODAY</span></div>
      <div className="habit-list">{visible.map(h=>{const Icon=icons[h.icon]||Leaf;const checked=(h.done||[]).includes(activeDate);const streak=dayStreak(h);return <article className={`habit-card ${checked?'is-done':''}`} key={h.id}><div className="habit-name"><span className="habit-icon" style={{background:h.color}}><Icon size={18}/></span><div><b>{h.name}</b><small>{h.category}</small></div></div><div className="goal">{h.goal}</div><div className="streak"><Flame size={15} fill={streak?'#d68d57':'none'}/><b>{streak}</b><small>days</small></div><button aria-label={`Mark ${h.name} complete`} className={`check-button ${checked?'checked':''}`} onClick={()=>toggle(h.id)}>{checked&&<Check size={17}/>}</button><button className="delete-habit" aria-label={`Delete ${h.name}`} onClick={()=>removeHabit(h.id)}><X size={15}/></button></article>})}{!visible.length&&<div className="empty">No habits found. Try another search or add a new habit.</div>}</div>
      <button className="add-inline" onClick={()=>setShowAdd(true)}><Plus size={16}/> Add another habit</button>
      <footer>CONSISTENCY OVER INTENSITY <span>✳</span> KEEP SHOWING UP</footer></section></div>}
    </main>
    {showAdd&&<div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&setShowAdd(false)}><form className="modal" onSubmit={addHabit}><button type="button" className="close" onClick={()=>setShowAdd(false)}><X size={18}/></button><div className="modal-icon"><Plus size={19}/></div><div className="section-kicker">MAKE A LITTLE SPACE</div><h2>Start a new habit</h2><p>Choose something small you can return to.</p><label className="field-label">HABIT NAME<input autoFocus value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Drink a glass of water" maxLength={48}/></label><label className="field-label">FOCUS AREA<select value={category} onChange={e=>setCategory(e.target.value)}><option>Mindfulness</option><option>Health</option><option>Learning</option><option>Personal</option></select></label><div className="modal-actions"><button type="button" className="cancel" onClick={()=>setShowAdd(false)}>Cancel</button><button className="add-button" type="submit"><Plus size={16}/> Create habit</button></div></form></div>}
    {editingThought&&<div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&setEditingThought(false)}><form className="modal thought-modal" onSubmit={e=>{e.preventDefault();localStorage.setItem('daymark-thought',thought.trim());setThought(thought.trim());setEditingThought(false)}}><button type="button" className="close" onClick={()=>setEditingThought(false)}><X size={18}/></button><div className="modal-icon"><Sparkles size={18}/></div><div className="section-kicker">A NOTE TO YOURSELF</div><h2>Your thought</h2><p>Write a reminder, intention, or idea you want to keep close.</p><label className="field-label">YOUR NOTE<textarea autoFocus maxLength={240} rows={4} value={thought} onChange={e=>setThought(e.target.value)} placeholder="What would you like to remember?"/></label><div className="modal-actions"><button type="button" className="cancel" onClick={()=>{setThought(localStorage.getItem('daymark-thought')||'Small steps every day add up to big change.');setEditingThought(false)}}>Cancel</button><button type="button" className="cancel" onClick={()=>setThought('')}>Clear</button><button className="add-button" type="submit">Save thought</button></div></form></div>}
  </div>
}
function Heatmap({ habits }) {
  const days = Array.from({ length: 84 }, (_, index) => { const d = new Date(); d.setDate(d.getDate() - (83-index)); return d; });
  const countFor = (date) => habits.filter(h => (h.done || []).includes(dateKey(date))).length;
  const today = dateKey(new Date());
  const thisWeek = days.slice(-7).reduce((n,d)=>n+countFor(d),0);
  const thisMonth = days.filter(d=>d.getMonth()===new Date().getMonth()).reduce((n,d)=>n+countFor(d),0);
  const todayCount = countFor(new Date());
  return <><div className="streak-periods"><article><small>DAILY</small><b>{todayCount}<i> check-ins</i></b></article><article><small>THIS WEEK</small><b>{thisWeek}<i> check-ins</i></b></article><article><small>THIS MONTH</small><b>{thisMonth}<i> check-ins</i></b></article></div><section className="heatmap-card"><div className="section-kicker">LAST 12 WEEKS</div><h3>Consistency map</h3><p>Your check-ins, one day at a time.</p><div className="heatmap-grid">{days.map((d,i)=>{const count=countFor(d);return <i key={i} className={`heat-cell level-${count===0?0:count===1?1:count<=3?2:3}`} title={`${dateKey(d)} · ${count} completed`}/>})}</div><div className="heatmap-legend"><span>Less</span><i className="level-0"/><i className="level-1"/><i className="level-2"/><i className="level-3"/><span>More</span></div><small className="heat-today">Today: {todayCount} of {habits.length} habits complete</small></section></>;
}
function AuthScreen({ onSignedIn }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [googleReady, setGoogleReady] = useState(false);
  useEffect(() => {
    let live = true;
    api('/auth/config').then(({googleClientId}) => {
      if (!live || !googleClientId) return;
      const setup = () => { if (window.google?.accounts?.id) { window.google.accounts.id.initialize({client_id:googleClientId,callback:async response=>{try{onSignedIn(await api('/auth/google',{method:'POST',body:JSON.stringify({credential:response.credential})}))}catch(e){setError(e.message)}}});window.google.accounts.id.renderButton(document.getElementById('google-signin'),{theme:'outline',size:'large',shape:'rectangular',width:280,text:'continue_with'});setGoogleReady(true); } };
      if(window.google?.accounts?.id) setup(); else { const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;script.onload=setup;document.head.appendChild(script); }
    }).catch(()=>{});
    return ()=>{live=false};
  },[onSignedIn]);
  const submit=async e=>{e.preventDefault();setError('');try{const result=await api(`/auth/${mode}`,{method:'POST',body:JSON.stringify({name,email,password})});onSignedIn(result)}catch(e){setError(e.message)}};
  return <main className="auth-page"><form className="auth-card" onSubmit={submit}><div className="auth-brand"><span className="brand-mark"><DaymarkMark/></span><b>daymark</b></div><div className="section-kicker">YOUR PERSONAL HABIT SPACE</div><h1>{mode==='login'?'Welcome back':'Create your account'}</h1><p>{mode==='login'?'Sign in to continue your routine.':'Start building habits that stick.'}</p>{mode==='register'&&<label className="field-label">NAME<input required autoComplete="name" value={name} onChange={e=>setName(e.target.value)} maxLength={80} placeholder="Your name"/></label>}<label className="field-label">EMAIL<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label><label className="field-label">PASSWORD<input required type="password" autoComplete={mode==='login'?'current-password':'new-password'} minLength={8} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/></label>{error&&<div className="auth-error">{error}</div>}<button className="add-button auth-submit" type="submit">{mode==='login'?'Sign in':'Create account'}</button><div className="auth-divider"><span>OR</span></div><div id="google-signin" className="google-signin"/><small className="google-note">{googleReady?'Continue securely with Google.':'Google sign-in needs a configured OAuth client ID.'}</small><button type="button" className="auth-switch" onClick={()=>{setMode(mode==='login'?'register':'login');setError('')}}>{mode==='login'?"Don't have an account? Create one":"Already have an account? Sign in"}</button></form></main>;
}
function DaymarkMark(){return <svg viewBox="0 0 32 32" width="22" height="22" aria-hidden="true"><path d="M21.8 5.2a12.2 12.2 0 1 0 5 16.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"/><path d="M11.2 24.8a9.3 9.3 0 1 0-3.8-12.6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"/><circle cx="16" cy="16" r="3.2" fill="currentColor"/></svg>}
export default App;
