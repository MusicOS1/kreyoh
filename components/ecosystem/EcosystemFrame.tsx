'use client';
import {useAndroidRelease} from "../AndroidUpdateProvider";
import { useEffect, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {studioToolHref} from '../../lib/studioNavigation';
import GlobalHeader from './GlobalHeader';
import StudioPageBackground from './StudioPageBackground';
import { selectProject } from '../../app/projects/actions';
import {
  workspaceConfig,
  workspaceHref,
  type HeaderIdentity,
  type WorkspaceKind,
} from '../../lib/workspaceExperience';
import styles from './EcosystemFrame.module.css';
import AppleInstallLink from '../AppleInstallLink';
import {useAndroidDownloadVisibility,markAndroidDownloadRequested} from '../useAndroidDownloadVisibility';
export default function EcosystemFrame({
  identity,
  active = 'listener',
  projects = [],
  projectId,
  personal=false,
  canManageFinance = false,
  canCreateTrack = false,
  children,
}: {
  identity: HeaderIdentity | null;
  active?: WorkspaceKind;
  projects?: { id: string; name?: string; code?: string }[];
  projectId?: string | null;
  personal?: boolean;
  canManageFinance?: boolean;
  canCreateTrack?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false),
    [collapsed, setCollapsed] = useState(false),
    pathname = usePathname(),
    searchParams = useSearchParams(),
    config = workspaceConfig(active) || workspaceConfig('creative')!;
  useEffect(() => {
    try {
      setCollapsed(
        localStorage.getItem('fackts-music-workspace-menu-collapsed') === '1',
      );
    } catch {}
  }, []);
  const toggleNavigation = () => {
    if (window.matchMedia('(min-width:761px)').matches) {
      const next = !collapsed;
      setCollapsed(next);
      try {
        localStorage.setItem(
          'fackts-music-workspace-menu-collapsed',
          next ? '1' : '0',
        );
      } catch {}
    } else setOpen(true);
  };
  const listening = active === 'listener';
  const showAndroidDownload=useAndroidDownloadVisibility();
  const {downloadUrl:ANDROID_APK_URL}=useAndroidRelease();
  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('keydown', escape);
      document.body.style.overflow = previous;
    };
  }, [open]);
  const matches = (href: string) => {
    const url = new URL(href, 'https://fackts.invalid');
    return (
      pathname === url.pathname &&
      [...url.searchParams].every(
        ([key, value]) => searchParams.get(key) === value,
      ) &&
      (url.pathname !== '/tracks' || active !== 'artist' || url.searchParams.has('upload') || !searchParams.has('upload')) &&
      (url.pathname !== '/fan' ||
        url.searchParams.has('tab') ||
        !searchParams.get('tab') ||
        searchParams.get('tab') === 'For You')
    );
  };
  const navigationLinks = personal && active==='artist' ? [{label:'My Studio',href:'/workspaces/artist'},{label:'My projects',href:'/projects'},{label:'Release music',href:'/billboard/submit'},{label:'My wallet',href:'/wallet'},{label:'Messages',href:'/messages'}] : active === 'artist'
    ? config.links.filter(link => canCreateTrack || link.label !== 'Upload to project')
    : canManageFinance ? [...config.links, ...(!config.links.some(link => link.href === '/finance') ? [{label: 'Finance', href: '/finance'}] : []), {label: 'Payments', href: '/payments'}] : config.links;
  const nav = (
    <>
      <div className={styles.context}>
        <span>MY STUDIO</span>
        <strong>{config.label}</strong>
        <small>{config.description}</small>
      </div>
      <nav aria-label="Studio navigation" className={styles.links}>
        {navigationLinks.map((link, index) => (
          <Link
            prefetch={false}
            key={link.label}
            href={workspaceHref(personal?studioToolHref(link.href):link.href, active)}
            aria-current={matches(link.href) ? 'page' : undefined}
            onClick={() => setOpen(false)}
          >
            <span aria-hidden="true">
              {['◈', '♫', '▦', '◷', '◇', '↗'][index % 6]}
            </span>
            {link.label}
          </Link>
        ))}
      </nav>
      {!personal && projects.length > 0 && (
        <section className={styles.projectCurrent} aria-label="Selected project">
          <small>CURRENT PROJECT</small>
          <strong>{projects.find(item=>item.id===projectId)?.name || projects[0].name || projects[0].code || 'Project'}</strong>
          {projects.length > 1 && !(active === "artist" && pathname === "/workspaces/artist") && <details className={styles.projectChanger}>
            <summary>Change project &amp; tracks</summary>
            <form action={selectProject} className={styles.project}>
              <input type="hidden" name="next" value={pathname} />
              <label>Choose a project
                <select name="project_id" key={projectId} defaultValue={projectId || projects[0].id}>
                  {projects.map(item=><option key={item.id} value={item.id}>{item.name || item.code}</option>)}
                </select>
              </label>
              <button type="submit">Open selected project</button>
            </form>
          </details>}
        </section>
      )}
      <div className={styles.secondary}>
        {active === 'artist' ? (
          <details className={styles.moreTools}>
            <summary>More artist tools</summary>
            <Link prefetch={false} href={personal?studioToolHref("/people"):"/people"}>Collaborators</Link>
            <Link prefetch={false} href={personal?studioToolHref("/releases"):"/releases"}>Prepare project release</Link>
            <Link prefetch={false} href="/professional-record">Professional record</Link>
            <Link prefetch={false} href="/opportunities">Opportunities</Link>
            <Link prefetch={false} href="/messages">Messages</Link>
            <Link prefetch={false} href="/inbox">Notifications{identity?.unread ? ` · ${identity.unread}` : ''}</Link>
            <Link prefetch={false} href="/professional-onboarding">Verification</Link>
            <Link prefetch={false} href="/help">Help</Link>
          </details>
        ) : (
          <>
            <Link prefetch={false} href="/messages">Messages</Link>
            <Link prefetch={false} href="/inbox">Notifications{identity?.unread ? ` · ${identity.unread}` : ''}</Link>
            <Link prefetch={false} href="/professional-record">My professional record</Link>
            <Link prefetch={false} href="/professional-onboarding">Professional onboarding</Link>
            <Link prefetch={false} href="/help">Help & guidance</Link>
          </>
        )}
      </div>
      {showAndroidDownload&&<a href={ANDROID_APK_URL} onClick={()=>{markAndroidDownloadRequested();setOpen(false);}} className={styles.listen}>↓ Get the Android app</a>}
       <AppleInstallLink className={styles.listen} onClick={()=>setOpen(false)}>↓ Get the Apple web app</AppleInstallLink>
      <Link prefetch={false} href="/fan" className={styles.listen}>
        ♫ Back to listening <span>↗</span>
      </Link>
    </>
  );
  const bottom = personal && active==='artist' ? [{label:'Studio',href:'/workspaces/artist'},{label:'Projects',href:'/projects'},{label:'Releases',href:'/billboard/submit'},{label:'Wallet',href:'/wallet'},{label:'Discover',href:'/fan'}] : listening
    ? [
        { label: 'Discover', href: '/fan' },
        { label: 'Artists', href: '/fan?tab=Artists' },
        { label: 'Library', href: '/fan?tab=My%20Library' },
        { label: 'Messages', href: '/messages' },
      ]
    : active === 'artist' ? [
        { label: 'Home', href: '/workspaces/artist' },
        { label: 'Tracks', href: '/tracks#project-player' },
        { label: 'Credits', href: '/splits' },
        { label: 'Releases', href: '/billboard/submit' },
        { label: 'Finance', href: '/finance' },
        { label: 'Payments', href: '/payments' },
      ] : [
        { label: 'Overview', href: config.href },
        { label: 'Projects', href: '/projects' },
        { label: 'My actions', href: '/my-actions' },
        { label: 'Listen', href: '/fan' },
      ];
  const creatorBackground = Boolean(identity?.creator && active !== 'listener' && active !== 'admin');
  return (
    <div className={`${styles.frame} ${creatorBackground ? styles.creatorFrame : ''}`} data-fm-workspace={active}>
      {creatorBackground && <StudioPageBackground photo={identity?.avatar || null}/>}
      <GlobalHeader
        identity={identity}
        active={active}
        onMenu={listening ? undefined : toggleNavigation}
      />
      <div
        className={listening ? styles.listening : styles.layout}
        data-collapsed={collapsed}
      >
        {!listening && (
          <>
            <aside className={styles.sidebar}>{nav}</aside>
            {open && (
              <>
                <button
                  className={styles.backdrop}
                  aria-label="Close studio navigation"
                  onClick={() => setOpen(false)}
                />
                <aside
                  className={styles.drawer}
                  aria-label="Mobile studio navigation"
                >
                  <button
                    type="button"
                    className={styles.close}
                    onClick={() => setOpen(false)}
                  >
                    Close ×
                  </button>
                  {nav}
                </aside>
              </>
            )}
          </>
        )}
        <div className={styles.canvas}>{children}</div>
      </div>
      <nav className={styles.bottom} aria-label="Mobile primary navigation">
        {bottom.map((item, index) => (
          <Link
            prefetch={false}
            key={item.label}
            href={workspaceHref(item.href, active)}
            aria-current={matches(item.href) ? 'page' : undefined}
          >
            <span aria-hidden="true">{['◈', '♫', '◇', '▦', '◷', '↗'][index % 6]}</span>
            {item.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
