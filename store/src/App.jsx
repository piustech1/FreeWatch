import React, { useState, useEffect } from 'react';
import {
  Share2, ArrowLeft, Star, Check,
  Smartphone, Tv, Sun, Moon, ExternalLink, X, Radio, Trophy, Film
} from 'lucide-react';

// Helper: format release date to human-readable relative/calendar time
function formatReleaseDate(dateInput) {
  if (!dateInput) return 'Recently';
  const date = typeof dateInput === 'number' ? new Date(dateInput) : new Date(dateInput);
  if (isNaN(date.getTime())) return typeof dateInput === 'string' ? dateInput : 'Recently';

  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffSec < 60) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHour < 24) return `${diffHour}h ago`;
  if (diffDay === 1) return 'Yesterday';
  if (diffDay < 7) return `${diffDay}d ago`;
  if (diffDay < 30) return `${Math.floor(diffDay / 7)}w ago`;

  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// Helper: compare semantic versions e.g. "1.0.60" vs "1.0.58"
function isVersionNewer(newVer, oldVer) {
  if (!newVer) return false;
  if (!oldVer) return true;
  const cleanN = newVer.replace(/[^0-9.]/g, '').split('.').map(Number);
  const cleanO = oldVer.replace(/[^0-9.]/g, '').split('.').map(Number);
  for (let i = 0; i < Math.max(cleanN.length, cleanO.length); i++) {
    const n = cleanN[i] || 0;
    const o = cleanO[i] || 0;
    if (n > o) return true;
    if (n < o) return false;
  }
  return false;
}

const DEFAULT_FEATURE_NOTES = [
  'In-App Account Review & Appeals: Streamlined appeal process to submit and track account status with instant restoration.',
  'Instant Live Support Chat Alerts: Receive prompt notifications when a support moderator responds, with 1-tap jump to chat.',
  'Permanent Offline Storage: Downloaded items persist safely across sign-outs, guest sessions, and cache resets.',
  'Smart Automated Update Checker: Dynamically verifies installed version to eliminate false update prompts.',
  'Refined UI & Performance: Faster screen transitions, enhanced theme customization, and smoother navigation.'
];

// Helper: Filter release notes to pure application features
function sanitizeFeatureNotes(rawNotes) {
  if (!rawNotes) return DEFAULT_FEATURE_NOTES;
  const list = typeof rawNotes === 'string' ? rawNotes.split('\n') : (Array.isArray(rawNotes) ? rawNotes : []);
  const forbiddenRegex = /moviemax|admob|movie|video|film|cinema|scr|stream|ad\s*unit|interstitial|monetiz|apk|download|changelog|highlights|release\s*v/i;

  const cleaned = list
    .map(line => line.replace(/^[\s•*#-]+/, '').trim())
    .map(line => line.replace(/\*\*([^*]+)\*\*/g, '$1').trim())
    .filter(line => {
      if (line.length <= 15) return false;
      if (line.startsWith('#') || line.startsWith('http')) return false;
      if (/release\s*v|highlights|key features|download.*apk|full changelog/i.test(line)) return false;
      if (forbiddenRegex.test(line)) return false;
      return true;
    });

  return cleaned.length > 0 ? cleaned : DEFAULT_FEATURE_NOTES;
}

// Bespoke clean placeholder Hero Banner (Edge-to-Edge App Store Header)
function HeroBannerArtwork({ appId }) {
  const bannerUrl = appId === 'ballive' ? '/ballive_banner.jpeg' : '/freewatch_banner.jpeg';
  return (
    <div className="relative w-full h-52 sm:h-60 overflow-hidden bg-neutral-900 select-none">
      <img
        src={bannerUrl}
        alt={`${appId} Banner`}
        className="w-full h-full object-cover"
        referrerPolicy="no-referrer"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/30 pointer-events-none" />
    </div>
  );
}

// Bespoke Preview Cards for Ballive until final visual assets are uploaded
function BallivePreviewCard({ card, isDark }) {
  return (
    <div
      className={`snap-center flex-shrink-0 w-60 sm:w-64 h-[380px] rounded-2xl overflow-hidden border shadow-md flex flex-col justify-between p-5 text-white bg-gradient-to-b ${card.gradient} ${
        isDark ? 'border-white/10' : 'border-black/10'
      }`}
    >
      <div>
        <h3 className="text-lg font-extrabold leading-snug tracking-tight text-balance">
          {card.title}
        </h3>
        <p className="text-xs text-white/80 mt-1.5 leading-relaxed">
          {card.subtitle}
        </p>
      </div>

      {/* Clean Mini Mockup Frame inside Preview Card */}
      <div className="mt-4 rounded-xl bg-black/35 border border-white/15 p-3.5 backdrop-blur-sm space-y-3">
        <div className="flex items-center justify-between text-[10px] font-semibold text-white/80">
          <span className="flex items-center gap-1.5">
            {card.icon === 'tv' ? <Tv className="w-3.5 h-3.5 text-emerald-400" /> : card.icon === 'trophy' ? <Trophy className="w-3.5 h-3.5 text-amber-400" /> : <Radio className="w-3.5 h-3.5 text-rose-400" />}
            <span>{card.badge}</span>
          </span>
          <span className="tabular-nums text-white/60">{card.meta}</span>
        </div>

        <div className="space-y-2">
          {card.rows.map((row, idx) => (
            <div key={idx} className="flex items-center justify-between rounded-lg bg-white/10 px-2.5 py-2 text-[11px]">
              <span className="font-semibold truncate pr-2">{row.label}</span>
              <span className="text-white/75 font-mono tabular-nums flex-shrink-0">{row.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [theme, setTheme] = useState('light'); // 'light' | 'dark'
  const [selectedAppId, setSelectedAppId] = useState('freewatch');
  const [downloadState, setDownloadState] = useState({
    isDownloading: false,
    target: null, // 'phone' | 'tv'
    progress: 0,
    completedTarget: null,
  });
  const [showVersionHistory, setShowVersionHistory] = useState(false);
  const [isNotesExpanded, setIsNotesExpanded] = useState(false);
  const [shareToast, setShareToast] = useState(false);
  const [activeLightboxImage, setActiveLightboxImage] = useState(null);
  const [iconError, setIconError] = useState(false);

  // FreeWatch Release Config
  const [releaseInfo, setReleaseInfo] = useState({
    version: '1.0.68',
    buildNumber: 69,
    size: '110.5 MB',
    releaseDate: formatReleaseDate(Date.now()),
    apkUrl: 'https://github.com/piustech1/FreeWatch/releases/download/v1.0.68/FreeWatch-release.apk',
    tvApkUrl: 'https://github.com/piustech1/FreeWatch/releases/download/v1.0.68/FreeWatch-TV-release.apk',
    webUrl: 'https://freewatchug.online',
    notes: [
      'Automated Firebase RTDB Ingestion: Pre-ingested catalog with instant local startup (<50ms) and offline disk persistence.',
      'Complete Series Episodes: Comprehensive season episode discovery indexing all episodes directly from MunoWatch.',
      'Self-Healing Streaming Playback: Automatic renewal of expired streaming links on the fly with live RTDB updates.',
      'Zero Disappearing Sections: Reliable hero billboard and category rails with eliminated network timeouts.'
    ]
  });

  // Ballive Release Config (Supported Leagues & Sports)
  const [balliveReleaseInfo, setBalliveReleaseInfo] = useState({
    version: '2.13.0',
    buildNumber: 168,
    size: '130.1 MB',
    releaseDate: formatReleaseDate('2026-12-16T01:36:26Z'),
    apkUrl: 'https://github.com/piustech1/ballive/releases/download/build-168-6292a75/BALLIVE.apk',
    tvApkUrl: 'https://github.com/piustech1/ballive/releases/download/build-168-6292a75/BALLIVE.apk',
    notes: [
      'Premier League & UEFA Champions League: Live broadcasts, matchday coverage, and real-time commentary for all top European club fixtures.',
      '24/7 Sports TV Channels: Dedicated HD 60fps streams for SuperSport, Sky Sports Premier League, TNT Sports, and beIN Sports.',
      'Major European & International Leagues: LaLiga, Serie A, Bundesliga, Ligue 1, Africa Cup of Nations, and World Cup qualifiers.',
      'Comprehensive Match Center: Live scores, timeline events, tactical 2D pitch formations, and head-to-head player statistics.'
    ]
  });

  // FreeWatch Release History
  const [historyReleases, setHistoryReleases] = useState([
    {
      version: '1.0.68',
      date: 'Latest',
      notes: 'Automated Firebase RTDB catalog sync, instant mobile startup (<50ms), complete series episode indexing, and self-healing playback.'
    },
    {
      version: '1.0.67',
      date: 'Earlier',
      notes: 'Android TV v1/v2 signature fix, hardware-accelerated TV memory lightness, full A-to-Z web app mirror, and authentic details with related movies.'
    },
    {
      version: '1.0.66',
      date: 'Earlier',
      notes: 'Android TV 16:9 Landscape Leanback UI, Guest auth, responsive TV grids, and dual Phone & TV release APKs.'
    },
    {
      version: '1.0.65',
      date: 'Today',
      notes: 'Initial Android TV support, Web browser platform support, single-movie series-tag fix, and deep Sci-Fi catalog harvesting.'
    },
    {
      version: '1.0.64',
      date: '1d ago',
      notes: 'Smart community banner persistence, enhanced VOD catalog depth, automated update alert notifications, and smoother playback.'
    }
  ]);

  // Ballive Release History
  const [balliveHistoryReleases, setBalliveHistoryReleases] = useState([
    {
      version: '2.13.0',
      date: 'Latest',
      notes: 'Premier League, UEFA Champions League, SuperSport, Sky Sports, LaLiga coverage and live match center.'
    },
    {
      version: '2.12.0',
      date: 'Earlier',
      notes: 'Initial coverage for European football leagues and 24/7 sports streaming channels.'
    }
  ]);

  // Real FreeWatch Screenshots
  const freewatchScreenshots = [
    {
      url: '/screenshots/photo_2026-10-14_02-15-30.jpg',
      title: 'Home Page',
      caption: 'Trending Luganda dubbed movies, VJ categories, and fresh daily additions'
    },
    {
      url: '/screenshots/photo_2026-10-14_02-15-44.jpg',
      title: 'Movie Details Page',
      caption: 'Watch instantly with full cast, storyline synopsis, and video player controls'
    },
    {
      url: '/screenshots/photo_2026-10-14_02-15-40.jpg',
      title: 'Series Details Page',
      caption: 'Multi-season episode browser with Luganda translation and trailer playback'
    },
    {
      url: '/screenshots/photo_2026-10-14_02-15-53.jpg',
      title: 'Search & Catalog',
      caption: 'Lightning-fast instant search across thousands of translated films and series'
    },
    {
      url: '/screenshots/photo_2026-10-14_02-15-49.jpg',
      title: 'Browse Categories',
      caption: 'Explore genres, VJs (VJ Junior, VJ Jingo, VJ Emmie), and curated collections'
    },
    {
      url: '/screenshots/photo_2026-10-14_02-16-00.jpg',
      title: 'Favorites Watchlist',
      caption: 'Personal watchlist to bookmark your favorite blockbusters and resume later'
    },
    {
      url: '/screenshots/photo_2026-10-13_02-13-23.jpg',
      title: 'Live Support Chat',
      caption: 'Direct 24/7 live support with instant alerts and quick replies'
    },
    {
      url: '/screenshots/photo_2026-10-14_02-15-57.jpg',
      title: 'Profile & Settings',
      caption: 'Manage account, playback preferences, dark/light themes, and app settings'
    }
  ];

  // Ballive Real Screenshots & Artwork
  const balliveScreenshots = [
    {
      url: '/balive1.jpeg',
      title: 'Matchday Live Center',
      caption: 'Real-time scores, timeline events, and match commentary'
    },
    {
      url: '/balive2.jpeg',
      title: 'Live Streaming & Channels',
      caption: 'Watch SuperSport, Sky Sports, and beIN Sports in HD 60fps'
    },
    {
      url: '/balive3.jpeg',
      title: 'Tactical Formations',
      caption: 'Interactive 2D pitch line-ups and player statistics'
    },
    {
      url: '/balive4.jpeg',
      title: 'Android TV & Phone',
      caption: 'Optimized Leanback remote control experience for big screens'
    },
    {
      url: '/balive.jpeg',
      title: 'Match Highlights',
      caption: 'Instant goals, replays, and matchday highlights'
    }
  ];

  // Dual-App Registry (FreeWatch & Ballive)
  const appsData = {
    freewatch: {
      id: 'freewatch',
      name: 'FreeWatch',
      subtitle: 'Luganda Dubbed Movies & Series',
      provider: 'FreeWatch Media Ltd',
      copyright: '© 2026 FreeWatch Inc.',
      icon: '/app_icon.png',
      version: releaseInfo.version,
      size: releaseInfo.size,
      releaseDate: releaseInfo.releaseDate,
      category: 'Entertainment',
      rating: '4.9',
      ratingsCount: '1.2K RATINGS',
      age: '12+',
      chartRank: '#1',
      chartCategory: 'Luganda Dubbed',
      apkUrl: releaseInfo.apkUrl,
      tvApkUrl: releaseInfo.tvApkUrl,
      notes: releaseInfo.notes,
      screenshots: freewatchScreenshots
    },
    ballive: {
      id: 'ballive',
      name: 'Ballive',
      subtitle: 'Live Football, Sports & Live Streaming',
      provider: 'Ballive Sports Media',
      copyright: '© 2026 Ballive Inc.',
      icon: '/ballive_logo.jpg',
      version: balliveReleaseInfo.version,
      size: balliveReleaseInfo.size,
      releaseDate: balliveReleaseInfo.releaseDate,
      category: 'Sports',
      rating: '4.8',
      ratingsCount: '1.1K RATINGS',
      age: '12+',
      chartRank: '#1',
      chartCategory: 'Sports',
      apkUrl: balliveReleaseInfo.apkUrl,
      tvApkUrl: balliveReleaseInfo.tvApkUrl,
      notes: balliveReleaseInfo.notes,
      screenshots: balliveScreenshots
    }
  };

  const currentApp = appsData[selectedAppId] || appsData.freewatch;
  const suggestedApp = currentApp.id === 'freewatch' ? appsData.ballive : appsData.freewatch;

  // Fetch latest release metadata from Firebase RTDB and GitHub dynamically for both FreeWatch & Ballive
  useEffect(() => {
    const applyFreeWatchPayload = (val) => {
      if (!val) return;
      const remoteVer = (val.latest_version || val.version || '').replace('v', '').trim();
      const remoteBuild = Number(val.latest_build || val.buildNumber || 0);
      const remoteApk = val.direct_apk_url || val.apkUrl;
      const remoteTvApk = val.tv_apk_url || val.tvApkUrl;
      const remoteWebUrl = val.web_url || val.webUrl;
      const rawNotes = val.release_notes || val.notes;
      const remoteNotes = sanitizeFeatureNotes(rawNotes);
      const remoteDate = val.updated_at || val.published_at;

      setReleaseInfo(prev => {
        const isNewer = isVersionNewer(remoteVer, prev.version);
        const isSame = remoteVer === prev.version;
        if (!isNewer && !isSame) return prev;

        return {
          ...prev,
          version: remoteVer || prev.version,
          buildNumber: remoteBuild > 0 ? remoteBuild : prev.buildNumber,
          apkUrl: remoteApk || prev.apkUrl,
          tvApkUrl: remoteTvApk || prev.tvApkUrl || remoteApk || prev.apkUrl,
          webUrl: remoteWebUrl || prev.webUrl || 'https://freewatch-app.web.app',
          size: val.size || prev.size,
          releaseDate: remoteDate ? formatReleaseDate(remoteDate) : prev.releaseDate,
          notes: remoteNotes && remoteNotes.length > 0 ? remoteNotes : prev.notes
        };
      });
    };

    // 1. FreeWatch RTDB Metadata
    fetch('https://freewatch-a0bc7-default-rtdb.firebaseio.com/app_config/update.json')
      .then(res => res.json())
      .then(val => {
        if (val) applyFreeWatchPayload(val);
      })
      .catch(() => {});

    // 2. FreeWatch Latest GitHub Release
    fetch('https://api.github.com/repos/piustech1/FreeWatch/releases/latest')
      .then(res => res.json())
      .then(data => {
        if (data && data.tag_name) {
          const cleanTag = data.tag_name.replace('v', '').trim();
          let apk = null;
          let tvApk = null;
          let sizeStr = null;
          if (Array.isArray(data.assets)) {
            const phoneAsset = data.assets.find(a => a.name === 'FreeWatch-release.apk') || data.assets.find(a => a.name && a.name.endsWith('.apk'));
            const tvAsset = data.assets.find(a => a.name === 'FreeWatch-TV-release.apk') || phoneAsset;
            if (phoneAsset?.browser_download_url) apk = phoneAsset.browser_download_url;
            if (tvAsset?.browser_download_url) tvApk = tvAsset.browser_download_url;
            if (phoneAsset?.size) sizeStr = `${(phoneAsset.size / (1024 * 1024)).toFixed(1)} MB`;
          }
          applyFreeWatchPayload({
            latest_version: cleanTag,
            direct_apk_url: apk,
            tv_apk_url: tvApk,
            published_at: data.published_at,
            release_notes: data.body,
            size: sizeStr
          });
        }
      })
      .catch(() => {});

    // 3. FreeWatch GitHub Release History
    fetch('https://api.github.com/repos/piustech1/FreeWatch/releases?per_page=6')
      .then(res => res.json())
      .then(list => {
        if (Array.isArray(list) && list.length > 0) {
          const parsed = list.map(item => {
            const ver = (item.tag_name || '').replace('v', '');
            const date = formatReleaseDate(item.published_at);
            let notesLine = null;
            if (item.body) {
              const lines = item.body.split('\n')
                .map(l => l.replace(/^[-•*#\s]+/, '').trim())
                .filter(l => l.length > 8 && !/moviemax|admob|movie\s*scr|video\s*scr|ad\s*unit|interstitial|monetiz/i.test(l));
              if (lines.length > 0) notesLine = lines.slice(0, 2).join('; ');
            }
            return {
              version: ver,
              date,
              notes: notesLine || 'Application stability, navigation enhancements, and performance optimizations.'
            };
          });
          setHistoryReleases(parsed);
        }
      })
      .catch(() => {});

    // 4. Ballive Latest GitHub Release
    fetch('https://api.github.com/repos/piustech1/ballive/releases/latest')
      .then(res => res.json())
      .then(data => {
        if (data && data.tag_name) {
          const cleanTag = data.tag_name.replace('v', '').trim();
          let apk = null;
          let tvApk = null;
          let sizeStr = null;
          if (Array.isArray(data.assets)) {
            const phoneAsset =
              data.assets.find(a => a.name && /ballive|sport2/i.test(a.name) && !/tv/i.test(a.name) && a.name.endsWith('.apk')) ||
              data.assets.find(a => a.name && !/tv/i.test(a.name) && a.name.endsWith('.apk')) ||
              data.assets.find(a => a.name && a.name.endsWith('.apk'));
            const tvAsset =
              data.assets.find(a => a.name && /tv/i.test(a.name) && a.name.endsWith('.apk')) ||
              phoneAsset;
            if (phoneAsset?.browser_download_url) apk = phoneAsset.browser_download_url;
            if (tvAsset?.browser_download_url) tvApk = tvAsset.browser_download_url;
            if (phoneAsset?.size) sizeStr = `${(phoneAsset.size / (1024 * 1024)).toFixed(1)} MB`;
          }
          setBalliveReleaseInfo(prev => ({
            ...prev,
            version: cleanTag || prev.version,
            apkUrl: apk || prev.apkUrl,
            tvApkUrl: tvApk || apk || prev.tvApkUrl,
            size: sizeStr || prev.size,
            releaseDate: data.published_at ? formatReleaseDate(data.published_at) : prev.releaseDate,
            notes: data.body
              ? data.body.split('\n').map(l => l.replace(/^[-•*#\s]+/, '').trim()).filter(l => l.length > 8)
              : prev.notes
          }));
        }
      })
      .catch(() => {});

    // 5. Ballive GitHub Release History
    fetch('https://api.github.com/repos/piustech1/ballive/releases?per_page=6')
      .then(res => res.json())
      .then(list => {
        if (Array.isArray(list) && list.length > 0) {
          const parsed = list.map(item => {
            const ver = (item.tag_name || '').replace('v', '');
            const date = formatReleaseDate(item.published_at);
            let notesLine = null;
            if (item.body) {
              const lines = item.body.split('\n')
                .map(l => l.replace(/^[-•*#\s]+/, '').trim())
                .filter(l => l.length > 8);
              if (lines.length > 0) notesLine = lines.slice(0, 2).join('; ');
            }
            return {
              version: ver,
              date,
              notes: notesLine || 'Live match streaming improvements, stability updates, and performance optimizations.'
            };
          });
          setBalliveHistoryReleases(parsed);
        }
      })
      .catch(() => {});
  }, []);

  const switchApp = (appId) => {
    setSelectedAppId(appId);
    setIsNotesExpanded(false);
    setIconError(false);
    setDownloadState({ isDownloading: false, target: null, progress: 0, completedTarget: null });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderAppIcon = (app, sizeClass = 'w-24 h-24 rounded-[22px]') => {
    if (app.icon && !iconError) {
      return (
        <div className={`${sizeClass} shadow-md flex-shrink-0 relative overflow-hidden bg-neutral-900 border border-black/10`}>
          <img
            src={app.icon}
            alt={`${app.name} App Icon`}
            referrerPolicy="no-referrer"
            onError={() => setIconError(true)}
            className="w-full h-full object-cover"
          />
        </div>
      );
    }

    if (app.id === 'freewatch') {
      return (
        <div className={`${sizeClass} shadow-md flex-shrink-0 relative overflow-hidden bg-black border border-white/10 flex items-center justify-center select-none`}>
          <span className="text-2xl font-black tracking-tighter text-white">
            F<span className="text-[#4ADE80]">W</span>
          </span>
        </div>
      );
    }

    return (
      <div className={`${sizeClass} shadow-md flex-shrink-0 relative overflow-hidden bg-gradient-to-br from-[#0B3B8C] via-[#0066CC] to-[#0099FF] border border-white/15 flex flex-col items-center justify-center text-white select-none`}>
        <svg viewBox="0 0 64 64" className="w-3/5 h-3/5 drop-shadow" aria-hidden="true">
          <circle cx="32" cy="25" r="14" fill="white" stroke="#0B2E6B" strokeWidth="2.5" />
          <polygon points="32,16 39,21 36,29 28,29 25,21" fill="#0B2E6B" />
          <line x1="32" y1="11" x2="32" y2="16" stroke="#0B2E6B" strokeWidth="2" />
          <line x1="44" y1="21" x2="39" y2="21" stroke="#0B2E6B" strokeWidth="2" />
          <line x1="20" y1="21" x2="25" y2="21" stroke="#0B2E6B" strokeWidth="2" />
          <line x1="40" y1="35" x2="36" y2="29" stroke="#0B2E6B" strokeWidth="2" />
          <line x1="24" y1="35" x2="28" y2="29" stroke="#0B2E6B" strokeWidth="2" />
          <text x="32" y="55" textAnchor="middle" fill="white" fontSize="16" fontWeight="900" fontStyle="italic" letterSpacing="-0.5">BL</text>
        </svg>
      </div>
    );
  };

  const handleDownload = (target = 'phone') => {
    try {
      localStorage.setItem('freewatch_store_visited', 'true');
    } catch (_) {}

    if (downloadState.isDownloading) return;

    const isTv = target === 'tv';
    const targetUrl = isTv
      ? (currentApp.tvApkUrl || currentApp.apkUrl)
      : currentApp.apkUrl;

    const safeName = currentApp.name.replace(/\s+/g, '_');
    const targetFileName = isTv
      ? `${safeName}_TV_Release_v${currentApp.version}.apk`
      : `${safeName}_Release_v${currentApp.version}.apk`;

    if (downloadState.completedTarget === target) {
      window.location.href = targetUrl;
      return;
    }

    setDownloadState({ isDownloading: true, target, progress: 12, completedTarget: null });

    const interval = setInterval(() => {
      setDownloadState(prev => {
        if (prev.progress >= 92) {
          clearInterval(interval);
          const link = document.createElement('a');
          link.href = targetUrl;
          link.setAttribute('download', targetFileName);
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          return { isDownloading: false, target, progress: 100, completedTarget: target };
        }
        return { ...prev, progress: prev.progress + 16 };
      });
    }, 200);
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${currentApp.name} - ${currentApp.subtitle}`,
          text: `Download ${currentApp.name} v${currentApp.version} for free!`,
          url: window.location.href,
        });
        return;
      } catch (_) {}
    }
    try {
      await navigator.clipboard.writeText(window.location.href);
    } catch (_) {}
    setShareToast(true);
    setTimeout(() => setShareToast(false), 2500);
  };

  const isDark = theme === 'dark';

  return (
    <div className={`min-h-screen transition-colors duration-300 ${isDark ? 'bg-[#000000] text-white' : 'bg-[#F2F2F7] text-[#1C1C1E]'}`}>
      {/* Toast Notification */}
      {shareToast && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-[#0071E3] text-white text-xs font-semibold shadow-2xl flex items-center gap-2">
          <Check className="w-4 h-4" />
          <span>App link copied to clipboard!</span>
        </div>
      )}

      {/* Main Container: Full-width native mobile frame, cleanly expanded on tablet/desktop */}
      <div
        className={`w-full md:max-w-3xl mx-auto min-h-screen relative flex flex-col overflow-hidden transition-colors duration-300 md:my-6 md:rounded-3xl md:border md:shadow-xl ${
          isDark
            ? 'bg-black md:border-neutral-800'
            : 'bg-white md:border-neutral-200/90'
        }`}
      >
        {/* ── 1. Full-Bleed Edge-to-Edge Hero Header with Floating Controls ── */}
        <div className="relative w-full">
          {/* Floating Translucent Controls */}
          <div className="absolute top-0 left-0 right-0 z-20 px-4 pt-3.5 flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                if (currentApp.id === 'ballive') {
                  switchApp('freewatch');
                } else {
                  window.history.back();
                }
              }}
              className="w-11 h-11 rounded-full bg-black/40 hover:bg-black/60 backdrop-blur-md border border-white/20 text-white flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              aria-label={currentApp.id === 'ballive' ? 'Back to FreeWatch' : 'Go back'}
              title={currentApp.id === 'ballive' ? 'Back to FreeWatch' : 'Go back'}
            >
              <ArrowLeft className="w-5 h-5 stroke-[2.4]" />
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTheme(isDark ? 'light' : 'dark')}
                className="w-11 h-11 rounded-full bg-black/40 hover:bg-black/60 backdrop-blur-md border border-white/20 text-white flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                aria-label={`Switch to ${isDark ? 'Light' : 'Dark'} mode`}
                title={`Switch to ${isDark ? 'Light' : 'Dark'} mode`}
              >
                {isDark ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={handleShare}
                className="w-11 h-11 rounded-full bg-black/40 hover:bg-black/60 backdrop-blur-md border border-white/20 text-white flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                aria-label={`Share ${currentApp.name}`}
                title={`Share ${currentApp.name}`}
              >
                <Share2 className="w-4 h-4 stroke-[2.2]" />
              </button>
            </div>
          </div>

          <HeroBannerArtwork appId={currentApp.id} />
        </div>

        {/* ── 2. App Identity Header ── */}
        <div className="px-5 pt-5 pb-4 flex items-center gap-4">
          {renderAppIcon(currentApp, 'w-24 h-24 rounded-[22px]')}

          <div className="flex-1 min-w-0 flex flex-col justify-center">
            <h1 className="text-2xl font-extrabold tracking-tight leading-tight truncate">
              {currentApp.name}
            </h1>
            <p className={`text-xs sm:text-sm font-medium truncate mt-0.5 ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
              {currentApp.subtitle}
            </p>

            {/* Clean unboxed typographic metadata */}
            <div className={`flex items-center flex-wrap gap-x-2 gap-y-1 mt-2 text-xs tabular-nums ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
              <span className="font-semibold text-[#0071E3]">v{currentApp.version}</span>
              <span aria-hidden="true">·</span>
              <span>{currentApp.size}</span>
              <span aria-hidden="true">·</span>
              <span className={`font-semibold ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>Official</span>
            </div>
          </div>
        </div>

        {/* ── 2.1 Dual Direct Download Actions (Phone & Android TV) ── */}
        <div className="px-5 pb-4">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleDownload('phone')}
              disabled={downloadState.isDownloading && downloadState.target === 'phone'}
              className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-[#0071E3] hover:bg-[#0062C4] active:scale-[0.98] text-white font-bold text-xs sm:text-sm shadow-sm transition-all flex items-center justify-center gap-2 whitespace-nowrap"
            >
              {downloadState.isDownloading && downloadState.target === 'phone' ? (
                <div className="flex items-center gap-1.5 tabular-nums">
                  <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  <span>{downloadState.progress}%</span>
                </div>
              ) : (
                <>
                  <Smartphone className="w-4 h-4 flex-shrink-0" />
                  <span className="truncate">Download for Phone</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleDownload('tv')}
              disabled={downloadState.isDownloading && downloadState.target === 'tv'}
              className={`min-h-[44px] px-4 py-2.5 rounded-2xl border font-bold text-xs sm:text-sm shadow-sm transition-all flex items-center justify-center gap-2 active:scale-[0.98] whitespace-nowrap ${
                isDark
                  ? 'bg-neutral-900 hover:bg-neutral-800 border-neutral-700 text-white'
                  : 'bg-neutral-900 hover:bg-neutral-800 border-neutral-900 text-white'
              }`}
            >
              {downloadState.isDownloading && downloadState.target === 'tv' ? (
                <div className="flex items-center gap-1.5 tabular-nums">
                  <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  <span>{downloadState.progress}%</span>
                </div>
              ) : (
                <>
                  <Tv className="w-4 h-4 flex-shrink-0 text-emerald-400" />
                  <span className="truncate">Download for TV</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* ── 3. Trust Signals & Social Proof Row ── */}
        <div
          className={`mx-5 py-3.5 border-y grid grid-cols-3 text-center divide-x tabular-nums ${
            isDark ? 'border-neutral-800 divide-neutral-800' : 'border-neutral-200 divide-neutral-200'
          }`}
        >
          <div className="px-2">
            <div className={`text-[10px] font-bold tracking-wider ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
              {currentApp.ratingsCount}
            </div>
            <div className="text-xl font-bold tracking-tight mt-0.5">{currentApp.rating}</div>
            <div className="flex items-center justify-center gap-0.5 text-amber-400 mt-1" aria-label="5 stars">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="w-2.5 h-2.5 fill-amber-400" />
              ))}
            </div>
          </div>

          <div className="px-2">
            <div className={`text-[10px] font-bold tracking-wider ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
              AGE
            </div>
            <div className="text-xl font-bold tracking-tight mt-0.5">{currentApp.age}</div>
            <div className={`text-[11px] mt-1 ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
              Years Old
            </div>
          </div>

          <div className="px-2">
            <div className={`text-[10px] font-bold tracking-wider ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
              CHART
            </div>
            <div className="text-xl font-bold tracking-tight mt-0.5 text-[#0071E3]">{currentApp.chartRank}</div>
            <div className={`text-[11px] truncate mt-1 ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
              {currentApp.chartCategory}
            </div>
          </div>
        </div>

        {/* ── 4. Suggested Cross-Discovery Section ── */}
        <div className="px-5 py-4">
          <div className="flex items-baseline justify-between mb-2.5 gap-2">
            <h2 className="text-lg font-bold tracking-tight">Suggested</h2>
            <span className={`text-[11px] font-medium truncate ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
              Discover related official applications
            </span>
          </div>

          <div
            onClick={() => switchApp(suggestedApp.id)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                switchApp(suggestedApp.id);
              }
            }}
            className={`p-3.5 rounded-2xl border flex items-center justify-between cursor-pointer transition-all hover:scale-[1.005] min-h-[68px] ${
              isDark
                ? 'bg-neutral-900 border-neutral-800 hover:bg-neutral-800/80 text-white'
                : 'bg-[#F5F7FA] border-neutral-200/90 hover:bg-neutral-100 text-neutral-900'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0 pr-3">
              {renderAppIcon(suggestedApp, 'w-12 h-12 rounded-[13px]')}
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-bold truncate">{suggestedApp.name}</span>
                <span className={`text-xs truncate mt-0.5 ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
                  {suggestedApp.subtitle}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                switchApp(suggestedApp.id);
              }}
              className="flex-shrink-0 min-h-[36px] px-5 py-1.5 rounded-full bg-[#0071E3] hover:bg-[#0062C4] active:scale-95 text-white font-bold text-xs transition-all whitespace-nowrap"
            >
              Get
            </button>
          </div>
        </div>

        {/* ── 5. What's New Section ── */}
        <div className={`px-5 py-4 border-t ${isDark ? 'border-neutral-800/60' : 'border-neutral-200/80'}`}>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold tracking-tight">What's New</h2>
            <button
              type="button"
              onClick={() => setShowVersionHistory(true)}
              className="min-h-[40px] px-2 text-xs font-semibold text-[#0071E3] hover:underline whitespace-nowrap"
            >
              Version History
            </button>
          </div>

          <div className={`flex items-baseline gap-2 mt-0.5 text-xs tabular-nums ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
            <span className="font-semibold">Version {currentApp.version}</span>
            <span aria-hidden="true">·</span>
            <span>{currentApp.releaseDate}</span>
          </div>

          <div
            className={`mt-3 p-4 rounded-2xl border transition-colors ${
              isDark
                ? 'bg-neutral-900/70 border-neutral-800 text-neutral-300'
                : 'bg-neutral-50 border-neutral-200/80 text-neutral-700'
            }`}
          >
            <ul className="space-y-2 text-xs leading-relaxed">
              {(isNotesExpanded ? currentApp.notes : currentApp.notes.slice(0, 2)).map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-[#0071E3] font-bold text-sm leading-none mt-0.5" aria-hidden="true">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            {currentApp.notes.length > 2 && (
              <button
                type="button"
                onClick={() => setIsNotesExpanded(!isNotesExpanded)}
                className="mt-2.5 text-xs font-semibold text-[#0071E3] hover:underline"
              >
                {isNotesExpanded ? 'Show less' : '... more'}
              </button>
            )}
          </div>
        </div>

        {/* ── 6. Preview Section ── */}
        <div className={`py-4 border-t ${isDark ? 'border-neutral-800/60' : 'border-neutral-200/80'}`}>
          <div className="px-5 pb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold tracking-tight">Preview</h2>
            <span className={`text-xs font-medium ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
              Swipe for more
            </span>
          </div>

          <div className="flex gap-3.5 overflow-x-auto px-5 pb-2 scrollbar-none snap-x snap-mandatory">
            {currentApp.screenshots.map((s, idx) => (
              <div
                key={idx}
                onClick={() => setActiveLightboxImage(s)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveLightboxImage(s);
                  }
                }}
                className={`snap-center flex-shrink-0 w-56 sm:w-60 h-[380px] rounded-2xl overflow-hidden border shadow-sm relative group cursor-pointer transition-transform duration-200 hover:scale-[1.01] ${
                  isDark ? 'bg-neutral-900 border-neutral-800' : 'bg-white border-neutral-200'
                }`}
              >
                <img
                  src={s.url}
                  alt={s.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-3.5 flex flex-col justify-end text-white">
                  <p className="text-xs font-bold leading-snug">{s.title}</p>
                  <p className="text-[11px] text-neutral-300 mt-0.5 line-clamp-2">{s.caption}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── 7. Information Section ── */}
        <div className={`px-5 py-4 border-t ${isDark ? 'border-neutral-800/60' : 'border-neutral-200/80'}`}>
          <h2 className="text-lg font-bold tracking-tight mb-2.5">Information</h2>

          <div className={`divide-y text-xs tabular-nums ${isDark ? 'divide-neutral-800/80 text-neutral-300' : 'divide-neutral-200 text-neutral-700'}`}>
            <div className="py-2.5 flex justify-between gap-4">
              <span className={isDark ? 'text-neutral-400' : 'text-neutral-500'}>Provider</span>
              <span className="font-semibold text-right">{currentApp.provider}</span>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <span className={isDark ? 'text-neutral-400' : 'text-neutral-500'}>Size</span>
              <span className="font-semibold text-right">{currentApp.size}</span>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <span className={isDark ? 'text-neutral-400' : 'text-neutral-500'}>Category</span>
              <span className="font-semibold text-right text-[#0071E3]">{currentApp.category}</span>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <span className={isDark ? 'text-neutral-400' : 'text-neutral-500'}>Compatibility</span>
              <span className="font-semibold text-right">Android 6.0+, Android TV, Fire TV</span>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <span className={isDark ? 'text-neutral-400' : 'text-neutral-500'}>Languages</span>
              <span className="font-semibold text-right">
                {currentApp.id === 'ballive' ? 'English' : 'English, Luganda'}
              </span>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <span className={isDark ? 'text-neutral-400' : 'text-neutral-500'}>Age Rating</span>
              <span className="font-semibold text-right">{currentApp.age}</span>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <span className={isDark ? 'text-neutral-400' : 'text-neutral-500'}>Price</span>
              <span className={`font-bold text-right ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>Free</span>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <span className={isDark ? 'text-neutral-400' : 'text-neutral-500'}>Copyright</span>
              <span className={`font-medium text-right text-[11px] ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
                {currentApp.copyright}
              </span>
            </div>
          </div>
        </div>

        {/* ── 8. Community Sticky Dock (Compact <= 15% Viewport Height) ── */}
        <div
          className={`mt-auto sticky bottom-0 z-30 border-t backdrop-blur-xl px-4 py-2.5 flex items-center justify-between transition-colors ${
            isDark
              ? 'bg-black/95 border-neutral-800 text-white'
              : 'bg-white/95 border-neutral-200/90 text-neutral-900'
          }`}
        >
          <a
            href="https://www.tiktok.com/@freewatchmoviesug?_r=1&_t=ZS-9AV8GRTNGfi"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 flex-1 min-w-0 pr-3 group"
          >
            <div className="w-10 h-10 rounded-xl bg-black flex items-center justify-center flex-shrink-0 border border-white/10">
              <Film className="w-4 h-4 text-white" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-bold tracking-tight truncate">
                Join our TikTok Community
              </span>
              <span className={`text-[11px] truncate ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
                @freewatchmoviesug · Trailers &amp; Drops
              </span>
            </div>
          </a>

          <a
            href="https://www.tiktok.com/@freewatchmoviesug?_r=1&_t=ZS-9AV8GRTNGfi"
            target="_blank"
            rel="noopener noreferrer"
            className="flex-shrink-0 min-h-[38px] px-4 py-2 rounded-full bg-[#FE2C55] hover:bg-[#e0264b] active:scale-95 text-white font-bold text-xs transition-all flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>Follow</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* ── Screenshot Lightbox Modal ── */}
      {activeLightboxImage && (
        <div
          onClick={() => setActiveLightboxImage(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 cursor-pointer"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-sm w-full max-h-[90vh] flex flex-col items-center bg-black rounded-3xl overflow-hidden shadow-2xl border border-white/15 cursor-default"
          >
            <button
              type="button"
              onClick={() => setActiveLightboxImage(null)}
              aria-label="Close preview"
              className="absolute top-3 right-3 z-30 w-10 h-10 rounded-full bg-black/60 text-white hover:bg-black/80 flex items-center justify-center transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={activeLightboxImage.url}
              alt={activeLightboxImage.title}
              referrerPolicy="no-referrer"
              className="w-full h-auto max-h-[75vh] object-contain rounded-t-3xl"
            />
            <div className="w-full p-4 bg-neutral-950 text-white">
              <h4 className="text-sm font-bold">{activeLightboxImage.title}</h4>
              <p className="text-xs text-neutral-400 mt-0.5">{activeLightboxImage.caption}</p>
            </div>
          </div>
        </div>
      )}

      {/* ── Version History Modal Sheet ── */}
      {showVersionHistory && (
        <div
          onClick={() => setShowVersionHistory(false)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-t-3xl sm:rounded-2xl p-6 shadow-2xl max-h-[80vh] flex flex-col ${
              isDark ? 'bg-[#1C1C1E] text-white' : 'bg-white text-[#1C1C1E]'
            }`}
          >
            <div className={`flex items-center justify-between pb-3 border-b ${isDark ? 'border-neutral-800' : 'border-neutral-200'}`}>
              <h3 className="text-lg font-bold">{currentApp.name} Version History</h3>
              <button
                type="button"
                onClick={() => setShowVersionHistory(false)}
                aria-label="Close version history"
                className={`w-9 h-9 rounded-full flex items-center justify-center ${
                  isDark ? 'text-neutral-400 hover:text-white' : 'text-neutral-500 hover:text-neutral-900'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className={`overflow-y-auto divide-y py-3 space-y-4 tabular-nums ${isDark ? 'divide-neutral-800' : 'divide-neutral-100'}`}>
              {(currentApp.id === 'ballive' ? balliveHistoryReleases : historyReleases).map((item, idx) => (
                <div key={idx} className={idx > 0 ? 'pt-3' : ''}>
                  <div className="flex justify-between items-baseline mb-1">
                    <span className="font-bold text-sm">Version {item.version}</span>
                    <span className={`text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>{item.date}</span>
                  </div>
                  <p className={`text-xs leading-relaxed ${isDark ? 'text-neutral-300' : 'text-neutral-600'}`}>
                    {item.notes}
                  </p>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowVersionHistory(false)}
              className="mt-3 w-full min-h-[44px] py-2.5 rounded-xl bg-[#0071E3] hover:bg-[#0062C4] text-white font-bold text-sm transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
