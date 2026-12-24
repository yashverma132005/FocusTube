import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignJustify, Bookmark, Check, History, Home, MoreVertical,
  Play, Search, Settings, Tv2, UserRound, X,
} from 'lucide-react';
import { useAuth } from './auth/AuthContext.jsx';

const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '/api' : 'http://localhost:8000');
const DEFAULT_QUERY = 'educational science math history programming tutorial';

const timeAgo = (publishedAt) => {
  const days = Math.max(0, Math.floor((Date.now() - new Date(publishedAt).getTime()) / 86400000));
  if (days < 1) return 'today';
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;
  if (days < 30) return `${Math.floor(days / 7)} week${days < 14 ? '' : 's'} ago`;
  if (days < 365) return `${Math.floor(days / 30)} month${days < 60 ? '' : 's'} ago`;
  return `${Math.floor(days / 365)} year${days < 730 ? '' : 's'} ago`;
};

const formatDuration = (duration = '') => {
  const match = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return '';
  const [, h = '0', m = '0', sec = '0'] = match;
  return [h, m, sec].map(Number).slice(Number(h) ? 0 : 1).map((value) => String(value).padStart(2, '0')).join(':');
};
const formatViews = (count = 0) => `${new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(count)} views`;
const readStoredVideos = (key) => {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
};

function App() {
  const { user, signIn, signUp, signOut, updateProfile, isLoading: authLoading } = useAuth();
  const [videos, setVideos] = useState([]);
  const [loadingVideos, setLoadingVideos] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMoreVideos, setHasMoreVideos] = useState(false);
  const [videoError, setVideoError] = useState('');
  const [activeTopic, setActiveTopic] = useState('Home');
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [saved, setSaved] = useState(() => readStoredVideos('focustube_saved_videos'));
  const [history, setHistory] = useState(() => readStoredVideos('focustube_watch_history'));
  const [playing, setPlaying] = useState(null);
  const [showSaved, setShowSaved] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState('signin');
  const [authMessage, setAuthMessage] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileMessage, setProfileMessage] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const videoRequestId = useRef(0);
  const videoRequestController = useRef(null);

  const loadVideos = async (searchTerm = DEFAULT_QUERY, append = false) => {
    const requestId = ++videoRequestId.current;
    videoRequestController.current?.abort();
    const controller = new AbortController();
    videoRequestController.current = controller;
    if (append) setLoadingMore(true);
    else {
      setLoadingVideos(true);
      setLoadingMore(false);
    }
    setVideoError('');
    try {
      const params = new URLSearchParams({ query: searchTerm, limit: '12', max_results: '50', offset: append ? String(videos.length) : '0' });
      const response = await fetch(`${API_URL}/recommendations?${params}`, { signal: controller.signal });
      const payload = await response.json();
      if (requestId !== videoRequestId.current) return;
      if (!response.ok) throw new Error(payload.detail || 'Unable to load learning videos.');
      const nextVideos = (payload.recommendations || []).map((video) => ({
        ...video,
        id: video.video_id,
        channel: video.channel_name,
        image: video.thumbnail,
        age: timeAgo(video.published_at),
        views: formatViews(video.view_count),
        duration: formatDuration(video.duration),
        tone: 'blue',
      }));
      setVideos((current) => append
        ? [...current, ...nextVideos.filter((video) => !current.some((existing) => existing.id === video.id))]
        : nextVideos);
      setHasMoreVideos(Boolean(payload.has_more) && nextVideos.length > 0);
    } catch (error) {
      if (error.name === 'AbortError' || requestId !== videoRequestId.current) return;
      setVideoError(error.message || 'Unable to load learning videos.');
      if (!append) setVideos([]);
    } finally {
      if (requestId === videoRequestId.current) {
        if (append) setLoadingMore(false);
        else setLoadingVideos(false);
      }
    }
  };

  useEffect(() => { loadVideos(); }, []);

  const visibleVideos = useMemo(() => {
    if (showSaved) return saved;
    if (activeTopic === 'History') return history;
    return videos;
  }, [activeTopic, videos, saved, history, showSaved]);

  useEffect(() => { localStorage.setItem('focustube_saved_videos', JSON.stringify(saved)); }, [saved]);
  useEffect(() => { localStorage.setItem('focustube_watch_history', JSON.stringify(history)); }, [history]);

  const toggleSave = (video) => setSaved((current) => current.some((item) => item.id === video.id)
    ? current.filter((item) => item.id !== video.id)
    : [video, ...current]);
  const openVideo = (video) => {
    setPlaying(video);
    setHistory((current) => [video, ...current.filter((item) => item.id !== video.id)].slice(0, 100));
  };
  const openTopic = (topic) => { setActiveTopic(topic); setShowSaved(false); };

  return (
    <div className={`app-shell ${sidebarOpen ? '' : 'sidebar-collapsed'}`}>
      <header className="topbar">
        <div className="brand-area">
          <button className="icon-button menu-button" aria-label="Toggle navigation" onClick={() => setSidebarOpen(!sidebarOpen)}><AlignJustify size={20} /></button>
          <a className="brand" href="#home" onClick={() => { openTopic('Home'); setQuery(''); }} aria-label="FocusTube home">
            <span className="brand-mark"><Play size={17} fill="currentColor" strokeWidth={0} /></span>
            <span className="brand-word">focus<span>tube</span></span>
            <span className="brand-dot">.</span>
          </a>
        </div>
        <form className={`search-wrap ${searchOpen ? 'search-active' : ''}`} onSubmit={(event) => { event.preventDefault(); loadVideos(query.trim() || DEFAULT_QUERY); setSearchOpen(false); }}>
          <div className="search-box"><Search size={18} /><input aria-label="Search educational videos" placeholder="Search educational videos..." value={query} onChange={(event) => setQuery(event.target.value)} onFocus={() => setSearchOpen(true)} onKeyDown={(event) => event.key === 'Escape' && setSearchOpen(false)} />{query && <button type="button" className="clear-search" onClick={() => setQuery('')} aria-label="Clear search"><X size={16} /></button>}</div>
          <button className="search-submit" type="submit" aria-label="Search"><Search size={19} /></button>
        </form>
        <div className="top-actions"><button className="icon-button mobile-search" aria-label="Open search" onClick={() => setSearchOpen(!searchOpen)}><Search size={20} /></button>{user ? <button className="profile-avatar" aria-label="Manage profile" title={user.email} onClick={() => { setProfileMessage(''); setProfileOpen(true); }}>{user.name?.trim()?.[0]?.toUpperCase() || <UserRound size={17} />}</button> : <button className="auth-trigger" onClick={() => { setAuthMode('signin'); setAuthMessage(''); setAuthOpen(true); }} disabled={authLoading}>{authLoading ? 'Loading...' : 'Sign in'}</button>}</div>
      </header>

      <aside className="sidebar">
        <nav className="nav-main" aria-label="Main navigation">
          <button className={`nav-item ${!showSaved && activeTopic === 'Home' ? 'selected' : ''}`} onClick={() => openTopic('Home')}><Home size={19} /><span>Home</span></button>
          <button className={`nav-item ${showSaved ? 'selected' : ''}`} onClick={() => setShowSaved(true)}><Bookmark size={19} /><span>Saved</span>{saved.length > 0 && <span className="saved-count">{saved.length}</span>}</button>
          <button className={`nav-item ${activeTopic === 'History' ? 'selected' : ''}`} onClick={() => { setShowSaved(false); openTopic('History'); }}><History size={19} /><span>History</span></button>
        </nav>
        <div className="sidebar-bottom"><button className="nav-item"><Settings size={18} /><span>Settings</span></button></div>
      </aside>

      <main className="main-content" id="home">

        <section className="feed-section" id="feed"><div className="feed-heading"><h2>{showSaved ? 'Saved videos' : activeTopic === 'History' ? 'Watch history' : 'Learning videos'}</h2></div>
          {loadingVideos ? (
            <div className="empty-state"><div className="empty-icon"><Play size={22} /></div><h3>Finding focused lessons</h3><p>Checking YouTube videos for educational content...</p></div>
          ) : visibleVideos.length ? (
            <>
              <div className="video-grid">
                {visibleVideos.map((video, index) => (
                  <article className="video-card" key={video.id} style={{ '--card-delay': `${index * 45}ms` }}>
                    <div className={`thumb-wrap thumb-${video.tone || 'blue'}`} onClick={() => openVideo(video)} role="button" tabIndex={0} onKeyDown={(event) => event.key === 'Enter' && openVideo(video)}>
                      <img src={video.thumbnail} alt={`Thumbnail for ${video.title}`} loading="lazy" />
                      <span className="thumb-shade" />
                      {video.duration && <span className="video-duration">{video.duration}</span>}
                      <button className={`save-button ${saved.some((item) => item.id === video.id) ? 'is-saved' : ''}`} aria-label={saved.some((item) => item.id === video.id) ? 'Remove from saved' : 'Save video'} onClick={(event) => { event.stopPropagation(); toggleSave(video); }}>
                        {saved.some((item) => item.id === video.id) ? <Check size={15} /> : <Bookmark size={15} />}
                      </button>
                      <span className="play-hover"><Play size={20} fill="currentColor" /></span>
                    </div>
                    <div className="video-info">
                      <span className="video-avatar video-channel-fallback">{video.channel?.[0] || 'Y'}</span>
                      <div className="video-copy">
                        <h3 onClick={() => openVideo(video)}>{video.title}</h3>
                        <div className="channel-name">{video.channel}</div>
                        <div className="video-meta">{video.views}<span> | </span>{video.age}</div>
                      </div>
                      <button className="card-more" aria-label={`More options for ${video.title}`}><MoreVertical size={17} /></button>
                    </div>
                  </article>
                ))}
              </div>
              {!showSaved && activeTopic !== 'History' && hasMoreVideos && <div className="load-more-wrap"><button className="load-more-button" onClick={() => loadVideos(query.trim() || DEFAULT_QUERY, true)} disabled={loadingMore}>{loadingMore ? 'Loading videos...' : 'Load More'}</button></div>}
            </>
          ) : (
            <div className="empty-state"><div className="empty-icon"><Bookmark size={22} /></div><h3>{showSaved ? 'Your saved list is empty' : activeTopic === 'History' ? 'No watch history yet' : 'No qualifying videos found'}</h3><p>{videoError || (showSaved ? 'Use the bookmark on a video to save it here.' : activeTopic === 'History' ? 'Videos you open will appear here.' : 'Try another learning topic or search phrase.')}</p>{!showSaved && activeTopic !== 'History' && videoError && <button onClick={() => loadVideos(query.trim() || DEFAULT_QUERY)}>Try again</button>}</div>
          )}
        </section>
        <footer className="page-footer"><span>FOCUSTUBE</span><div><a href="#about">About</a><a href="#privacy">Privacy</a><a href="#help">Help</a></div></footer>
      </main>
      {profileOpen && user && <div className="modal-backdrop" role="presentation" onClick={() => setProfileOpen(false)}><section className="auth-modal profile-modal" role="dialog" aria-modal="true" aria-labelledby="profile-title" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={() => setProfileOpen(false)} aria-label="Close profile"><X size={20} /></button><div className="profile-heading"><span className="profile-avatar profile-avatar-large">{user.name?.trim()?.[0]?.toUpperCase() || <UserRound size={20} />}</span><div><h2 id="profile-title">Your profile</h2><p>Manage your FocusTube account details.</p></div></div><form onSubmit={async (event) => { event.preventDefault(); setProfileMessage(''); setProfileSaving(true); const form = new FormData(event.currentTarget); try { await updateProfile({ name: form.get('name') }); setProfileMessage('Profile updated.'); } catch (error) { setProfileMessage(error.message); } finally { setProfileSaving(false); } }}><label>Full name<input name="name" autoComplete="name" defaultValue={user.name} minLength="1" maxLength="80" required /></label><label>Email<input type="email" value={user.email} readOnly /></label><p className="profile-email-note">Email addresses cannot be changed.</p>{profileMessage && <p className="auth-message" role="status">{profileMessage}</p>}<button className="auth-submit" type="submit" disabled={profileSaving}>{profileSaving ? 'Saving...' : 'Save changes'}</button></form><button className="profile-signout" onClick={() => { signOut(); setProfileOpen(false); }}>Sign out</button></section></div>}
      {authOpen && <div className="modal-backdrop" role="presentation" onClick={() => setAuthOpen(false)}><section className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={() => setAuthOpen(false)} aria-label="Close sign in form"><X size={20} /></button><div className="auth-brand"><span className="brand-mark"><Play size={17} fill="currentColor" strokeWidth={0} /></span><span className="brand-word">focus<span>tube</span></span></div><h2 id="auth-title">{authMode === 'signin' ? 'Welcome back' : 'Create your account'}</h2><p>{authMode === 'signin' ? 'Sign in to keep your learning space in sync.' : 'Create an account to save your learning videos.'}</p><form onSubmit={async (event) => { event.preventDefault(); setAuthMessage(''); setAuthSubmitting(true); const form = new FormData(event.currentTarget); const credentials = { email: form.get('email'), password: form.get('password') }; try { if (authMode === 'signup') await signUp({ ...credentials, name: form.get('name') }); else await signIn(credentials); setAuthOpen(false); } catch (error) { setAuthMessage(error.message); } finally { setAuthSubmitting(false); } }}>
        {authMode === 'signup' && <label>Full name<input name="name" autoComplete="name" required /></label>}
        <label>Email<input type="email" name="email" autoComplete="email" required /></label>
        <label>Password<input type="password" name="password" autoComplete={authMode === 'signin' ? 'current-password' : 'new-password'} minLength="8" required /></label>
        {authMessage && <p className="auth-message" role="status">{authMessage}</p>}
        <button className="auth-submit" type="submit" disabled={authSubmitting}>{authSubmitting ? 'Please wait...' : authMode === 'signin' ? 'Sign in' : 'Create account'}</button>
      </form><p className="auth-switch">{authMode === 'signin' ? 'New to FocusTube?' : 'Already have an account?'} <button onClick={() => { setAuthMode(authMode === 'signin' ? 'signup' : 'signin'); setAuthMessage(''); }}>{authMode === 'signin' ? 'Sign up' : 'Sign in'}</button></p></section></div>}
      {playing && <div className="modal-backdrop" role="presentation" onClick={() => setPlaying(null)}><div className="video-modal" role="dialog" aria-modal="true" aria-label={playing.title} onClick={(e) => e.stopPropagation()}><button className="modal-close" onClick={() => setPlaying(null)} aria-label="Close video"><X size={20} /></button><div className="modal-player">{playing.video_id ? <iframe title={playing.title} src={`https://www.youtube-nocookie.com/embed/${playing.video_id}?autoplay=1&rel=0`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /> : <div className="modal-play"><Play size={26} fill="currentColor" /></div>}</div><div className="modal-details"><span className="modal-label"><Tv2 size={14} /> NOW PLAYING</span><h2>{playing.title}</h2><p>{playing.channel || 'FocusTube'} <span> | </span> {playing.views || ''}</p></div></div></div>}
    </div>
  );
}

export default App;

