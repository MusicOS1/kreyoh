'use client';
import {useAndroidRelease} from "../AndroidUpdateProvider";
import {detectAndroidVersion} from "../../lib/androidRelease";
import Link from 'next/link';
import {useMessageAlerts} from '../useMessageAlerts';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { BellIcon, MenuIcon } from '../Icons';
import { FacktsMusicLogo } from '../Branding';
import { useMusicIdentity } from '../SessionExperience';
import { switchWorkspace } from '../../app/workspaces/actions';
import { safeNext } from '../../lib/navigation';
import { readPreference } from '../../lib/listeningState';
import {visibleWorkspaceOptions} from '../../lib/workspaceExperience';
import type {
  HeaderIdentity,
  WorkspaceKind,
} from '../../lib/workspaceExperience';
import styles from './GlobalHeader.module.css';
import AppleInstallLink from '../AppleInstallLink';
import {useAndroidDownloadVisibility,useEmbeddedAndroid,markAndroidDownloadRequested} from '../useAndroidDownloadVisibility';
export default function GlobalHeader({
  identity: initialIdentity = null,
  active = 'listener',
  onMenu,
}: {
  identity?: HeaderIdentity | null;
  active?: WorkspaceKind;
  onMenu?: () => void;
}) {
  const { identity: live, ready } = useMusicIdentity();
  const showAndroidDownload=useAndroidDownloadVisibility(),embeddedAndroid=useEmbeddedAndroid();
  // A protected server-rendered page has already verified the user. A stale guest check must not erase it.
  const identity = initialIdentity ? (ready && live?.id === initialIdentity.id ? live : initialIdentity) : (ready ? live : null);
  const unread=useMessageAlerts(identity?.id,identity?.unread||0);
  const release=useAndroidRelease(),ANDROID_APK_URL=release.downloadUrl;
  const [updateAvailable,setUpdateAvailable]=useState(false);
  useEffect(()=>{const version=detectAndroidVersion(navigator.userAgent);setUpdateAvailable(version!==null&&version<release.versionCode);},[release.versionCode,embeddedAndroid]);
  const creatorWorkspace = identity?.workspaces.find(item => item.kind === 'artist') || identity?.workspaces.find(item => !['listener', 'admin'].includes(item.kind));
  const [open, setOpen] = useState(false),
    [resume, setResume] = useState('');
  const [installPrompt, setInstallPrompt] = useState<
      | (Event & {
          prompt: () => Promise<void>;
          userChoice: Promise<{ outcome: string }>;
        })
      | null
    >(null),
    [installHelp, setInstallHelp] = useState(false),
    [installed, setInstalled] = useState(false);
  useEffect(() => {
    setInstalled(window.matchMedia('(display-mode: standalone)').matches);
    const ready = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(
        event as Event & {
          prompt: () => Promise<void>;
          userChoice: Promise<{ outcome: string }>;
        },
      );
    };
    const done = () => {
      setInstalled(true);
      setInstallPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', ready);
    window.addEventListener('appinstalled', done);
    return () => {
      window.removeEventListener('beforeinstallprompt', ready);
      window.removeEventListener('appinstalled', done);
    };
  }, []);
  const root = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null),
    pathname = usePathname();
  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  useEffect(() => {
    setResume(
      identity
        ? safeNext(readPreference<string>(`fm-return:${identity.id}`), '')
        : '',
    );
  }, [identity?.id, open]);
  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (root.current && !root.current.contains(event.target as Node))
        setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  return (
    <header className={styles.header} data-fm-header>
      <div className={styles.brandGroup}>
        {onMenu && (
          <button
            className={styles.menuButton}
            type="button"
            aria-label="Toggle studio navigation"
            onClick={onMenu}
          >
            <MenuIcon size={18} />
          </button>
        )}
        <Link
          href="/"
          aria-label="FACKTS Music home"
          className={styles.brand}
        >
          <FacktsMusicLogo size={36} showTagline={false} />
        </Link>
        {pathname!=="/listen"&&pathname!=="/fan"&&<span className={styles.edition}>MUSIC · PEOPLE · POSSIBILITY</span>}
      </div>
      <nav className={styles.navigation} aria-label="Global navigation">
        <Link prefetch={false} href={identity ? '/fan' : '/listen'}>Discover</Link>
        <Link prefetch={false} href={identity ? '/fan?tab=Artists' : '/creators'}>Artists</Link>
        <Link prefetch={false} href="/billboard">Billboard</Link>
        {identity && <Link prefetch={false} href="/fan?tab=My%20Library">Library</Link>}
      </nav>
      <div className={styles.actions}>
        {updateAvailable&&<a className={styles.workspaceShortcut} href={ANDROID_APK_URL}>Update Android app</a>}
        {identity ? (
          <>
            {active === 'listener' && creatorWorkspace && (
              <Link className={styles.workspaceShortcut} href={creatorWorkspace.href}>
                My Studio
              </Link>
            )}
            <Link
              prefetch={false}
              href="/inbox"
              className={styles.inbox}
              aria-label={`Notifications${unread ? `: ${unread} unread` : ''}`}
            >
              <BellIcon size={18} />
              {unread > 0 && (
                <span>{Math.min(unread, 99)}</span>
              )}
            </Link>
            <div className={styles.account} ref={root}>
              <button
                ref={trigger}
                type="button"
                className={styles.accountButton}
                aria-label="Open account and creative spaces"
                aria-expanded={open}
                aria-controls="fm-account-panel"
                onClick={() => setOpen((value) => !value)}
              >
                <span className={styles.avatar}>
                  {identity.avatar ? (
                    <img src={identity.avatar} alt="" />
                  ) : (
                    identity.name.slice(0, 1).toUpperCase()
                  )}
                </span>
                <span className={styles.name}>{identity.name}</span>
                <span aria-hidden="true">⌄</span>
              </button>
              {open && (
                <div
                  className={styles.panel}
                  id="fm-account-panel"
                  aria-label="Account and creative spaces"
                >
                  <div className={styles.identity}>
                    <strong>{identity.name}</strong>
                    <small>One account. Your music and your work.</small>
                  </div>
                  <div className={styles.personal}>
                    <Link prefetch={false} href="/wallet" onClick={()=>setOpen(false)}>My wallet</Link>
                    {creatorWorkspace&&<Link prefetch={false} href={creatorWorkspace.href} onClick={()=>setOpen(false)}>My Studio</Link>}
                    <Link
                      prefetch={false}
                      href="/fan?tab=My%20Library"
                      onClick={() => setOpen(false)}
                    >
                      My library
                    </Link>
                    <Link prefetch={false} href="/projects" onClick={() => setOpen(false)}>
                      My projects
                    </Link>
                    <Link prefetch={false} href="/fan/profile" onClick={() => setOpen(false)}>
                      My profile
                    </Link>
                    <Link prefetch={false} href="/professional-onboarding" onClick={() => setOpen(false)}>
                      Professional verification
                    </Link>
                    <Link prefetch={false} href="/messages" onClick={() => setOpen(false)}>
                      Messages
                    </Link>
                    {resume && resume !== pathname && (
                      <Link prefetch={false} href={resume} onClick={() => setOpen(false)}>
                        Continue where I left off ↗
                      </Link>
                    )}
                  </div>
                  <p className={styles.label}>YOUR CREATIVE SPACES</p>
                  <form action={switchWorkspace} className={styles.workspaces}>
                    {visibleWorkspaceOptions(identity.workspaces).map((item) => (
                      <button
                        type="submit"
                        name="workspace"
                        value={item.kind}
                        key={item.kind}
                        aria-current={active === item.kind ? 'page' : undefined}
                      >
                        <span>
                          <strong>{item.label}</strong>
                          <small>{item.description}</small>
                        </span>
                        <span aria-hidden="true">
                          {active === item.kind ? '●' : '↗'}
                        </span>
                      </button>
                    ))}
                  </form>
                  <div className={styles.secondary}>
                    <Link prefetch={false} href="/">Public website</Link>
                    <Link prefetch={false} href="/settings">Settings</Link>
                    <Link prefetch={false} href="/help">Help</Link>
                    {showAndroidDownload&&<a href={ANDROID_APK_URL} onClick={()=>{markAndroidDownloadRequested();setOpen(false);}}>Download Android App</a>}
                     <AppleInstallLink onClick={()=>setOpen(false)}>Download for Apple (Web app)</AppleInstallLink>
                  </div>
                  {!embeddedAndroid && !installed && (
                    <button
                      type="button"
                      className={styles.install}
                      onClick={async () => {
                        if (installPrompt) {
                          await installPrompt.prompt();
                          await installPrompt.userChoice;
                          setInstallPrompt(null);
                        } else setInstallHelp(true);
                      }}
                    >
                      Install FACKTS Music ↗
                    </button>
                  )}
                  {!embeddedAndroid && installHelp && (
                    <p className={styles.installHelp}>
                      Use your browser’s Install app or Add to Home Screen
                      option. On iPhone, open Share in Safari, then Add to Home
                      Screen.
                    </p>
                  )}
                  <form action="/auth/signout" method="post">
                    <button className={styles.signout}>Sign out</button>
                  </form>
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            <Link className={styles.signin} href="/login">
              Sign in
            </Link>
            <Link className={styles.join} href="/signup">
              Join FACKTS ↗
            </Link>
          </>
        )}
      </div>
    </header>
  );
}
