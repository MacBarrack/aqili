import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  Compass,
  Crown,
  Flame,
  Headphones,
  Heart,
  Library,
  Loader2,
  Lock,
  Mic,
  PenTool,
  Sparkles,
  Star,
  Target,
  Trophy,
} from 'lucide-react';
import type { BadgeItem, GamificationProfile, MissionItem } from '@shared/types';
import { apiFetch } from '../lib/api.ts';
import { useAqili } from '../context/AqiliContext.tsx';

function BadgeSymbolIcon({ symbol, className }: { symbol: BadgeItem['symbol']; className?: string }) {
  switch (symbol) {
    case 'book': return <BookOpen className={className} />;
    case 'flame': return <Flame className={className} />;
    case 'crown': return <Crown className={className} />;
    case 'headphones': return <Headphones className={className} />;
    case 'quill': return <PenTool className={className} />;
    case 'star': return <Star className={className} />;
    case 'library': return <Library className={className} />;
    case 'mic': return <Mic className={className} />;
    case 'spark': return <Sparkles className={className} />;
    case 'trophy': return <Trophy className={className} />;
    case 'compass': return <Compass className={className} />;
    case 'heart': return <Heart className={className} />;
  }
}

/**
 * Custom-designed vector medallion badge rendered in the strict
 * White / Peach / Black / Green (unlocked verification) palette.
 */
export function BadgeEmblem({ badge, size = 76 }: { badge: BadgeItem; size?: number }) {
  const isUnlocked = badge.unlocked;
  const pct = badge.target > 0 ? Math.min(1, badge.progress / badge.target) : 0;
  const r = 34;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - pct);

  // Strict palette tier accents
  const palette = !isUnlocked
    ? {
        outer: '#E5E3DE',
        outerDark: '#262626',
        ring: '#C8C5BE',
        innerBg: '#F4F2EE',
        accent: '#A3A09A',
        ribbon: '#E5E3DE',
      }
    : badge.tier === 'platinum'
      ? {
          outer: '#111111',
          outerDark: '#FFFFFF',
          ring: '#C65D3B',
          innerBg: '#F9EAE4',
          accent: '#111111',
          ribbon: '#15803D',
        }
      : badge.tier === 'gold'
        ? {
            outer: '#C65D3B',
            outerDark: '#C65D3B',
            ring: '#111111',
            innerBg: '#111111',
            accent: '#C65D3B',
            ribbon: '#15803D',
          }
        : badge.tier === 'silver'
          ? {
              outer: '#111111',
              outerDark: '#C65D3B',
              ring: '#16A34A',
              innerBg: '#FFFFFF',
              accent: '#111111',
              ribbon: '#C65D3B',
            }
          : {
              outer: '#C65D3B',
              outerDark: '#B35032',
              ring: '#FFFFFF',
              innerBg: '#F9EAE4',
              accent: '#111111',
              ribbon: '#111111',
            };

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 88 88"
        fill="none"
        aria-hidden="true"
        className="overflow-visible"
      >
        {/* Ribbon tails beneath medal */}
        {isUnlocked && (
          <g>
            <path d="M29 66 L24 84 L35 78 L41 84 L39 66 Z" fill={palette.ribbon} opacity="0.92" />
            <path d="M59 66 L64 84 L53 78 L47 84 L49 66 Z" fill={palette.ribbon} opacity="0.78" />
          </g>
        )}

        {/* Scalloped outer seal */}
        <circle cx="44" cy="40" r="38" fill={palette.outer} fillOpacity={isUnlocked ? 1 : 0.45} />
        <circle
          cx="44"
          cy="40"
          r="34"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="1.5"
          strokeDasharray="3 4"
        />

        {/* Progress arc */}
        <circle
          cx="44"
          cy="40"
          r={r}
          stroke={isUnlocked ? '#16A34A' : palette.ring}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
          transform="rotate(-90 44 40)"
        />

        {/* Inner crest disc */}
        <circle cx="44" cy="40" r="25" fill={palette.innerBg} stroke={palette.ring} strokeWidth="1.2" />

        {/* Diamond corner ticks */}
        {isUnlocked && (
          <g fill={palette.ring}>
            <circle cx="44" cy="11" r="1.8" />
            <circle cx="73" cy="40" r="1.8" />
            <circle cx="15" cy="40" r="1.8" />
          </g>
        )}
      </svg>

      <div
        className="absolute flex items-center justify-center"
        style={{
          top: Math.round(size * 0.2),
          width: Math.round(size * 0.5),
          height: Math.round(size * 0.5),
          color: palette.accent,
        }}
      >
        <BadgeSymbolIcon symbol={badge.symbol} className="w-6 h-6" />
      </div>

      {isUnlocked ? (
        <span
          className="absolute -bottom-0.5 right-0.5 h-5 w-5 rounded-full bg-[#16A34A] text-white border-2 border-white dark:border-black flex items-center justify-center shadow-sm"
          title="Unlocked"
        >
          <Check className="w-3 h-3 stroke-[3]" />
        </span>
      ) : (
        <span
          className="absolute -bottom-0.5 right-0.5 h-5 w-5 rounded-full bg-white dark:bg-[#1C1C1C] text-[#7A7770] border border-[#DFDDD7] dark:border-white/20 flex items-center justify-center"
          title="Locked"
        >
          <Lock className="w-2.5 h-2.5" />
        </span>
      )}
    </div>
  );
}

/**
 * Compact Streak & Badge strip for Reader & Writer Overviews.
 */
export function StreakMiniWidget({
  track,
  onOpenFull,
}: {
  track: 'reader' | 'writer';
  onOpenFull: () => void;
}) {
  const { user, toast } = useAqili();
  const [profile, setProfile] = useState<GamificationProfile | null>(null);
  const [checkingIn, setCheckingIn] = useState(false);

  useEffect(() => {
    if (!user) return;
    apiFetch<GamificationProfile>('/gamification/me')
      .then(setProfile)
      .catch(() => undefined);
  }, [user?.id]);

  const handleCheckIn = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!profile || checkingIn) return;
    setCheckingIn(true);
    try {
      const res = await apiFetch<{ alreadyCheckedIn: boolean; profile: GamificationProfile }>(
        '/gamification/checkin',
        { method: 'POST' }
      );
      setProfile(res.profile);
      toast(
        res.alreadyCheckedIn
          ? 'Already checked in today — streak active!'
          : `Submitted — Day ${res.profile.currentStreak} streak logged (+25 XP)`,
        'success'
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to check in', 'error');
    } finally {
      setCheckingIn(false);
    }
  };

  if (!profile) return null;

  const recentDays = profile.calendarDays.slice(-14);
  const trackBadges = track === 'writer' ? profile.writerBadges : profile.readerBadges;
  const unlockedCount = trackBadges.filter((b) => b.unlocked).length;
  const spotlightBadge = trackBadges.find((b) => !b.unlocked) || trackBadges[0];
  const openMissions = profile.missions.filter((m) => m.completed && !m.claimed).length;

  return (
    <div className="console-card rounded-[24px] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div className="flex items-center gap-4 min-w-0">
        <div className="h-12 w-12 rounded-2xl bg-[#F9EAE4] dark:bg-[#C65D3B]/15 border border-[#C65D3B]/60 flex items-center justify-center shrink-0">
          <Flame className="h-6 w-6 text-[#A84A2C] dark:text-[#C65D3B]" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[16px] font-extrabold tracking-tight font-mono-num">
              {profile.currentStreak}-day streak
            </span>
            <span className="text-[12px] text-[#6E6C66] dark:text-[#A3A3A3]">
              · Lv {profile.level} {profile.levelTitle}
            </span>
            {openMissions > 0 && (
              <span className="text-[11px] font-bold text-[#15803D] dark:text-[#4ADE80]">
                · {openMissions} reward{openMissions === 1 ? '' : 's'} ready
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 mt-2" aria-label="Last 14 days activity">
            {recentDays.map((day) => (
              <span
                key={day.date}
                title={`${day.date}: ${day.active ? `${day.count} actions` : 'Rest day'}`}
                className={`h-3 w-3 rounded-[4px] transition-colors ${
                  day.active
                    ? 'bg-[#16A34A] dark:bg-[#4ADE80]'
                    : day.isToday
                      ? 'border border-[#A84A2C] bg-[#F9EAE4] dark:bg-transparent'
                      : 'bg-[#ECEAE4] dark:bg-white/10'
                }`}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3 flex-wrap sm:flex-nowrap shrink-0">
        {spotlightBadge && (
          <button
            type="button"
            onClick={onOpenFull}
            className="flex items-center gap-2.5 pr-3 pl-1.5 py-1 rounded-2xl border border-[#ECEAE4] dark:border-white/12 hover:bg-black/[0.03] dark:hover:bg-white/5 cursor-pointer text-left"
          >
            <BadgeEmblem badge={spotlightBadge} size={38} />
            <div className="leading-tight">
              <div className="text-[11.5px] font-bold truncate max-w-[120px]">{spotlightBadge.title}</div>
              <div className="text-[10.5px] text-[#6E6C66] dark:text-[#A3A3A3] font-mono-num">
                {unlockedCount}/{trackBadges.length} badges
              </div>
            </div>
          </button>
        )}

        <button
          type="button"
          onClick={handleCheckIn}
          disabled={checkingIn || profile.checkedInToday}
          className={`h-9 px-4 rounded-full text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-default whitespace-nowrap shrink-0 ${
            profile.checkedInToday
              ? 'bg-[#ECFDF3] text-[#15803D] border border-[#16A34A]/40 dark:bg-[#071A0E] dark:text-[#4ADE80]'
              : 'bg-[#111111] text-white dark:bg-[#C65D3B] dark:text-white hover:opacity-90'
          }`}
        >
          {checkingIn ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : profile.checkedInToday ? (
            <CheckCircle2 className="h-3.5 w-3.5" />
          ) : (
            <Flame className="h-3.5 w-3.5" />
          )}
          <span>{profile.checkedInToday ? 'Checked In' : 'Check In'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenFull}
          className="h-9 px-3.5 rounded-full border border-[#D8D6CF] dark:border-white/20 text-[12px] font-semibold hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer whitespace-nowrap shrink-0"
        >
          View All
        </button>
      </div>
    </div>
  );
}

/**
 * Full Streaks, 12-Week Calendar, Missions, and Designed Badges view
 * shared across Reader Portal and Writer Studio.
 */
export function GamificationPanel({ defaultTrack = 'reader' }: { defaultTrack?: 'reader' | 'writer' }) {
  const { user, isWriter, toast } = useAqili();
  const [profile, setProfile] = useState<GamificationProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [badgeTrack, setBadgeTrack] = useState<'reader' | 'writer'>(defaultTrack);
  const [checkingIn, setCheckingIn] = useState(false);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [hoveredDay, setHoveredDay] = useState<{ date: string; count: number; active: boolean } | null>(null);

  const loadProfile = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<GamificationProfile>('/gamification/me');
      setProfile(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load streaks and badges.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) void loadProfile();
  }, [user?.id]);

  const handleCheckIn = async () => {
    if (!profile || checkingIn) return;
    setCheckingIn(true);
    try {
      const res = await apiFetch<{ alreadyCheckedIn: boolean; profile: GamificationProfile }>(
        '/gamification/checkin',
        { method: 'POST' }
      );
      setProfile(res.profile);
      toast(
        res.alreadyCheckedIn
          ? 'Already checked in today — keep it going!'
          : `Submitted — Checked in for Day ${res.profile.currentStreak} (+25 XP)`,
        'success'
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Check-in failed', 'error');
    } finally {
      setCheckingIn(false);
    }
  };

  const handleClaim = async (mission: MissionItem) => {
    setClaimingId(mission.id);
    try {
      const res = await apiFetch<{ ok: boolean; xpAwarded: number; profile: GamificationProfile }>(
        `/gamification/missions/${mission.id}/claim`,
        { method: 'POST' }
      );
      setProfile(res.profile);
      toast(`Submitted — Claimed +${res.xpAwarded} XP for "${mission.title}"`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to claim reward', 'error');
    } finally {
      setClaimingId(null);
    }
  };

  const calendarWeeks = useMemo(() => {
    if (!profile) return [];
    const weeks: typeof profile.calendarDays[] = [];
    for (let i = 0; i < profile.calendarDays.length; i += 7) {
      weeks.push(profile.calendarDays.slice(i, i + 7));
    }
    return weeks;
  }, [profile]);

  if (loading) {
    return (
      <div className="py-16 flex items-center justify-center gap-2.5 text-[13px] text-[#6E6C66] dark:text-[#A3A3A3]">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>Loading streaks, missions & badges…</span>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="console-card rounded-[24px] p-8 text-center space-y-3">
        <div className="text-[14px] font-semibold text-[#B91C1C] dark:text-[#F87171]">
          {error || 'Streak data unavailable'}
        </div>
        <button
          type="button"
          onClick={() => void loadProfile()}
          className="h-9 px-4 rounded-full bg-[#111111] text-white dark:bg-white dark:text-black text-[12.5px] font-semibold cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const levelBase = (profile.level - 1) * 300;
  const levelProgressPct = Math.min(100, Math.max(4, Math.round(((profile.xp - levelBase) / 300) * 100)));
  const visibleBadges = badgeTrack === 'writer' ? profile.writerBadges : profile.readerBadges;
  const unlockedTotal = [...profile.readerBadges, ...profile.writerBadges].filter((b) => b.unlocked).length;

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[12px] font-semibold text-[#A84A2C] dark:text-[#C65D3B]">
            Progress & Recognition
          </p>
          <h1 className="text-[26px] sm:text-[32px] font-extrabold tracking-tight leading-tight mt-0.5">
            Streaks, Missions & Badges
          </h1>
          <p className="text-[13px] text-[#6E6C66] dark:text-[#A3A3A3] mt-1">
            Build daily reading and publishing momentum to unlock handcrafted AQILI medallions.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCheckIn}
          disabled={checkingIn || profile.checkedInToday}
          className={`h-11 px-6 rounded-full text-[13px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-default shrink-0 ${
            profile.checkedInToday
              ? 'bg-[#ECFDF3] text-[#15803D] border border-[#16A34A]/40 dark:bg-[#071A0E] dark:text-[#4ADE80]'
              : 'bg-[#111111] text-white dark:bg-[#C65D3B] dark:text-white hover:opacity-90'
          }`}
        >
          {checkingIn ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : profile.checkedInToday ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <Flame className="h-4 w-4" />
          )}
          <span>{profile.checkedInToday ? 'Checked In Today' : 'Daily Check-In (+25 XP)'}</span>
        </button>
      </div>

      {/* Summary Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 console-hero-card rounded-[26px] p-6 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-[12px] font-semibold opacity-75">Level {profile.level} · {profile.levelTitle}</div>
              <div className="text-[38px] font-extrabold font-mono-num leading-none mt-1">
                {profile.xp.toLocaleString()} XP
              </div>
            </div>
            <div className="h-12 w-12 rounded-2xl bg-black/10 flex items-center justify-center shrink-0">
              <Award className="h-6 w-6" />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-[12px] font-semibold opacity-80 font-mono-num">
              <span>Next level at {profile.nextLevelXp} XP</span>
              <span>{levelProgressPct}%</span>
            </div>
            <div className="h-2.5 rounded-full bg-black/12 overflow-hidden">
              <div className="h-full rounded-full bg-[#111111] transition-all duration-300" style={{ width: `${levelProgressPct}%` }} />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-black/10 text-[12px]">
            <div>
              <div className="opacity-70">Current</div>
              <div className="text-[18px] font-extrabold font-mono-num">{profile.currentStreak}d</div>
            </div>
            <div>
              <div className="opacity-70">Longest</div>
              <div className="text-[18px] font-extrabold font-mono-num">{profile.longestStreak}d</div>
            </div>
            <div>
              <div className="opacity-70">Unlocked</div>
              <div className="text-[18px] font-extrabold font-mono-num">{unlockedTotal}/12</div>
            </div>
          </div>
        </div>

        {/* 12-Week Streak Calendar Heatmap */}
        <div className="lg:col-span-7 console-card rounded-[26px] p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <h2 className="text-[16px] font-bold">12-Week Activity Calendar</h2>
              <p className="text-[12px] text-[#6E6C66] dark:text-[#A3A3A3] mt-0.5">
                {profile.totalActiveDays} active day{profile.totalActiveDays === 1 ? '' : 's'} logged across reading, listening, and publishing.
              </p>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-[#6E6C66] dark:text-[#A3A3A3]">
              <span>Less</span>
              <span className="h-3 w-3 rounded-[3px] bg-[#ECEAE4] dark:bg-white/10" />
              <span className="h-3 w-3 rounded-[3px] bg-[#C65D3B]" />
              <span className="h-3 w-3 rounded-[3px] bg-[#16A34A]/65" />
              <span className="h-3 w-3 rounded-[3px] bg-[#15803D]" />
              <span>More</span>
            </div>
          </div>

          <div className="overflow-x-auto pb-1">
            <div className="inline-flex gap-1.5 min-w-max">
              {calendarWeeks.map((week, wi) => (
                <div key={wi} className="flex flex-col gap-1.5">
                  {week.map((day) => {
                    const cellClass = !day.active
                      ? day.isToday
                        ? 'bg-[#F9EAE4] border border-[#A84A2C] dark:bg-white/5 dark:border-[#C65D3B]'
                        : 'bg-[#ECEAE4] dark:bg-white/8'
                      : day.count >= 4
                        ? 'bg-[#15803D] dark:bg-[#22C55E]'
                        : day.count >= 2
                          ? 'bg-[#16A34A]/70 dark:bg-[#4ADE80]/80'
                          : 'bg-[#C65D3B] dark:bg-[#C65D3B]';
                    return (
                      <button
                        key={day.date}
                        type="button"
                        onMouseEnter={() => setHoveredDay(day)}
                        onFocus={() => setHoveredDay(day)}
                        onMouseLeave={() => setHoveredDay(null)}
                        aria-label={`${day.date}: ${day.active ? `${day.count} activities` : 'no activity'}`}
                        className={`h-5 w-5 sm:h-6 sm:w-6 rounded-[6px] transition-transform hover:scale-110 cursor-pointer ${cellClass} ${
                          day.isToday ? 'ring-2 ring-[#111111]/30 dark:ring-white/40' : ''
                        }`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          <div className="h-5 text-[12px] text-[#55534E] dark:text-[#B5B5B5] flex items-center justify-between">
            <span>
              {hoveredDay
                ? `${hoveredDay.date} · ${hoveredDay.active ? `${hoveredDay.count} activity event${hoveredDay.count === 1 ? '' : 's'}` : 'Rest day'}`
                : 'Hover any day to inspect your streak history.'}
            </span>
            <span className="font-mono-num text-[11px] text-[#7A7770]">Last 84 days</span>
          </div>
        </div>
      </div>

      {/* Missions Section */}
      <section className="console-card rounded-[26px] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <Target className="h-5 w-5 text-[#A84A2C] dark:text-[#C65D3B]" />
            <div>
              <h2 className="text-[17px] font-bold">Active Missions</h2>
              <p className="text-[12px] text-[#6E6C66] dark:text-[#A3A3A3]">
                Complete real reading and studio actions to claim bonus XP.
              </p>
            </div>
          </div>
          <span className="text-[12px] font-mono-num text-[#6E6C66] dark:text-[#A3A3A3]">
            {profile.missions.filter((m) => m.completed).length}/{profile.missions.length} completed
          </span>
        </div>

        <div className="divide-y divide-[#ECEAE4] dark:divide-white/10">
          {profile.missions.map((mission) => {
            const pct = mission.target > 0 ? Math.min(100, Math.round((mission.progress / mission.target) * 100)) : 0;
            return (
              <div key={mission.id} className="py-4 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[14px] font-bold">{mission.title}</span>
                    <span className="text-[11px] text-[#7A7770] dark:text-[#9A9A9A]">
                      · {mission.track === 'writer' ? 'Writer' : 'Reader'} · {mission.cadence} · +{mission.xpReward} XP
                    </span>
                  </div>
                  <p className="text-[12.5px] text-[#6E6C66] dark:text-[#A3A3A3]">{mission.description}</p>
                  <div className="flex items-center gap-3 pt-1 max-w-md">
                    <div className="flex-1 h-2 rounded-full bg-[#ECEAE4] dark:bg-white/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          mission.completed ? 'bg-[#16A34A] dark:bg-[#4ADE80]' : 'bg-[#C65D3B]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-[11.5px] font-mono-num text-[#55534E] dark:text-[#B5B5B5] shrink-0">
                      {mission.progress}/{mission.target}
                    </span>
                  </div>
                </div>

                <div className="shrink-0">
                  {mission.claimed ? (
                    <span className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full console-badge-verified text-[12px] font-semibold">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Claimed
                    </span>
                  ) : mission.completed ? (
                    <button
                      type="button"
                      disabled={claimingId === mission.id}
                      onClick={() => void handleClaim(mission)}
                      className="h-9 px-5 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {claimingId === mission.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                      <span>Claim +{mission.xpReward} XP</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center h-9 px-4 rounded-full text-[12px] font-medium text-[#7A7770] dark:text-[#9A9A9A] bg-[#F4F2EE] dark:bg-white/6">
                      In progress
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Designed Badge Collection */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-[18px] font-bold">Badge Showcase</h2>
            <p className="text-[12.5px] text-[#6E6C66] dark:text-[#A3A3A3]">
              Handcrafted vector medallions earned across your AQILI journey.
            </p>
          </div>
          <div className="inline-flex p-1 rounded-full bg-[#ECEAE4] dark:bg-white/10 self-start">
            <button
              type="button"
              onClick={() => setBadgeTrack('reader')}
              className={`h-8 px-4 rounded-full text-[12px] font-semibold cursor-pointer transition-colors ${
                badgeTrack === 'reader'
                  ? 'bg-white text-[#111111] shadow-sm dark:bg-[#C65D3B] dark:text-white'
                  : 'text-[#55534E] dark:text-white/70'
              }`}
            >
              Reader Badges ({profile.readerBadges.filter((b) => b.unlocked).length}/6)
            </button>
            <button
              type="button"
              onClick={() => setBadgeTrack('writer')}
              className={`h-8 px-4 rounded-full text-[12px] font-semibold cursor-pointer transition-colors ${
                badgeTrack === 'writer'
                  ? 'bg-white text-[#111111] shadow-sm dark:bg-[#C65D3B] dark:text-white'
                  : 'text-[#55534E] dark:text-white/70'
              }`}
            >
              Writer Badges ({profile.writerBadges.filter((b) => b.unlocked).length}/6)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleBadges.map((badge) => {
            const pct = badge.target > 0 ? Math.min(100, Math.round((badge.progress / badge.target) * 100)) : 0;
            return (
              <div
                key={badge.id}
                className={`console-card rounded-[24px] p-5 flex items-center gap-4 transition-transform duration-150 hover:-translate-y-0.5 ${
                  badge.unlocked ? 'border-[#16A34A]/35 dark:border-[#4ADE80]/30' : 'opacity-85'
                }`}
              >
                <BadgeEmblem badge={badge} size={74} />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[14.5px] font-bold truncate">{badge.title}</span>
                    <span className={`text-[10.5px] font-bold uppercase tracking-wider shrink-0 ${
                      badge.unlocked ? 'text-[#15803D] dark:text-[#4ADE80]' : 'text-[#8E8B84]'
                    }`}>
                      {badge.tier}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#6E6C66] dark:text-[#A3A3A3] leading-snug">
                    {badge.description}
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    <div className="flex-1 h-1.5 rounded-full bg-[#ECEAE4] dark:bg-white/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${badge.unlocked ? 'bg-[#16A34A] dark:bg-[#4ADE80]' : 'bg-[#C65D3B]'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-mono-num text-[#6E6C66] dark:text-[#A3A3A3]">
                      {badge.unlocked ? 'Unlocked' : `${badge.progress}/${badge.target}`}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {badgeTrack === 'writer' && !isWriter && (
          <p className="text-[12px] text-[#6E6C66] dark:text-[#A3A3A3]">
            Activate Writer Studio from your account drawer to start unlocking creator badges.
          </p>
        )}
      </section>
    </div>
  );
}
