import TrackNotes from "../../components/TrackNotes";
import "./artistUpload.css";
import "./projectPlayer.css";
import Link from "next/link";
import AppShell from "../../components/AppShell";
import BeatAudioPlayer from "../../components/BeatAudioPlayer";
import TrackIntakeForm from "../../components/TrackIntakeForm";
import TrackUploadForm from "../../components/TrackUploadForm";
import TrackCatalogPages from "../../components/TrackCatalogPages";
import TrackPlaylist from "../../components/MusicQueue";
import ProjectTracksNavigator from "../../components/ProjectTracksNavigator";
import { createAdminClient } from "../../lib/supabase/admin";
import { createR2PresignedUrl, isR2Configured } from "../../lib/r2";
import { getWorkspace, hasAnyRole } from "../../lib/workspace";
import { commentOnTrack, deleteTrackNote, saveTrackArScore, updateTrack, updateTrackVotingRound } from "./actions";
import { creatorDisplayName } from "../../lib/profileIdentity";
import { resolveArtworkUrl } from "../../lib/artwork";

const trackFileRoles = ["Super Admin", "Project Lead", "A&R", "Artist", "Producer", "Engineer"];
const trackCreateRoles = ["Super Admin", "Admin", "Project Lead", "A&R", "Artist"];
const DEFAULT_PROJECT_COVER = "/images/project-001-default-cover.png";

export default async function TracksPage({ searchParams }: { searchParams: Promise<{ q?: string; upload?: string }> }) {
  const params = await searchParams;
  const search = String(params.q || "").trim().replace(/[,%()]/g, " ");
  const { project, membership, roles, user, activeProjects } = await getWorkspace();
  if (!project || !membership) {
    return (
      <AppShell>
        <div className="content empty-state">
          <h2>Project invitation required</h2>
        </div>
      </AppShell>
    );
  }

  const admin = createAdminClient();
  const canDevelop = hasAnyRole(roles, trackFileRoles);
  const canCreate = hasAnyRole(roles, trackCreateRoles);
  const canManageVoting = hasAnyRole(roles, ["Super Admin", "Project Lead", "A&R"]);
  const canScoreAr = hasAnyRole(roles, ["Super Admin", "A&R"]);
  const canViewPrivateVotingStats = roles.includes("Super Admin");
  let tracksQuery = admin
    .from("tracks")
    .select("*,beats(title,producer_name,producer_user_id,beat_code),track_contributors(id,user_id,contribution_role,profiles(full_name,stage_name,nickname))")
    .eq("project_id", project.id)
    .order("created_at", { ascending: false });
  if (search) tracksQuery = tracksQuery.or(`working_title.ilike.%${search}%,track_code.ilike.%${search}%`);

  const [tracksResult, beatsResult, membersResult] = await Promise.all([
    tracksQuery,

    canCreate
      ? admin
          .from("beats")
          .select("id,title,beat_code,producer_name,producer_user_id")
          .eq("project_id", project.id)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    admin
      .from("project_members")
      .select("user_id,profiles(full_name,stage_name,nickname)")
      .eq("project_id", project.id)
      .eq("status", "active")
      .order("joined_at", { ascending: true }),
  ]);

  const { data: trackRows, error: tracksError } = tracksResult;

  if (tracksError) {
    console.error("FACKTS MUSIC TRACK LIBRARY ERROR:", tracksError.message);
  }

  const creatorIds = Array.from(new Set((trackRows ?? []).flatMap((track: any) => {
    const beat = Array.isArray(track.beats) ? track.beats[0] : track.beats;
    return [track.created_by, beat?.producer_user_id];
  }).filter(Boolean)));
  const { data: creatorProfiles = [] } = creatorIds.length
    ? await admin.from("profiles").select("id,full_name,stage_name,nickname").in("id", creatorIds)
    : { data: [] as any[] };
  const creators = new Map((creatorProfiles ?? []).map((profile: any) => [profile.id, profile]));

  const trackIds = (trackRows ?? []).map((track: any) => track.id);
  const { data: votingRound } = await admin
    .from("track_voting_rounds")
    .select("id,title,status,results_visible,closes_at")
    .eq("project_id", project.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const [commentsResult, assetsResult, rankingsResult, listensResult, arScoresResult] = trackIds.length
    ? await Promise.all([
        admin
          .from("comments")
          .select("id,entity_id,body,kind,created_at,profiles!comments_user_id_fkey(full_name,stage_name)")
          .eq("project_id", project.id)
          .eq("entity_type", "track")
          .in("entity_id", trackIds)
          .order("created_at", { ascending: true }),
        admin
          .from("project_assets")
          .select("id,entity_id,bucket_id,storage_path,file_name,mime_type,asset_kind,version_note,created_at,profiles!project_assets_uploaded_by_fkey(full_name,stage_name,nickname)")
          .eq("project_id", project.id)
          .eq("entity_type", "track")
          .in("entity_id", trackIds)
          .or(`visibility.in.(project,public),uploaded_by.eq.${user.id}`)
      .order("created_at", { ascending: false }),
        votingRound
          ? admin.from("track_version_rankings").select("track_id,asset_id,user_id,rank,points").eq("round_id", votingRound.id).in("track_id", trackIds)
          : Promise.resolve({ data: [], error: null }),
        admin.from("track_version_listens").select("track_id,asset_id,progress_percent").eq("project_id", project.id).eq("user_id", user.id).in("track_id", trackIds),
        votingRound
          ? admin.from("track_ar_scores").select("track_id,evaluator_id,song_quality,originality,replay_value,performance_potential,release_readiness,note").eq("round_id", votingRound.id).in("track_id", trackIds)
          : Promise.resolve({ data: [], error: null }),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }, { data: [] }];

  const tracks = (trackRows ?? []).map((track: any) => ({
    ...track,
    comments: (commentsResult.data ?? []).filter((comment: any) => comment.entity_id === track.id),
    assets: (assetsResult.data ?? []).filter((asset: any) => asset.entity_id === track.id),
  }));

  const usedBeatIds = new Set((trackRows ?? []).map((track: any) => track.beat_id).filter(Boolean));
  const availableBeats = (beatsResult.data ?? []).filter((beat: any) => !usedBeatIds.has(beat.id));
  const projectMembers = (membersResult.data ?? []).map((member: any) => {
    const profile = Array.isArray(member.profiles) ? member.profiles[0] : member.profiles;
    return {
      id: member.user_id,
      name: creatorDisplayName(profile),
    };
  });

  // Use the selected project's real cover when a track has no individual artwork.
  // No asset records are created or modified by this fallback.
  const projectCover = await resolveArtworkUrl((project as any).artwork_storage_key, (project as any).artwork_url).catch(() => null);
  const coverFallback = projectCover || DEFAULT_PROJECT_COVER;
  const assetAudioUrls: Record<string, string> = {};
  const artworkUrls: Record<string, string> = {};
  if (isR2Configured()) {
    await Promise.all([
      ...(assetsResult.data ?? []).map(async (asset: any) => {
        if (asset.bucket_id !== "r2" || !asset.storage_path || !asset.mime_type?.startsWith("audio/")) return;
        try {
          assetAudioUrls[asset.id] = await createR2PresignedUrl("GET", asset.storage_path, 3600);
        } catch (cause) {
          console.error(
            `FACKTS MUSIC TRACK AUDIO ERROR (${asset.id}):`,
            cause instanceof Error ? cause.message : cause,
          );
        }
      }),
      ...tracks.map(async (track: any) => {
        try {
          const artwork = await resolveArtworkUrl(track.artwork_storage_key, track.artwork_url);
          artworkUrls[track.id] = artwork || coverFallback;
        } catch (cause) {
          artworkUrls[track.id] = coverFallback;
          console.error(
            `FACKTS MUSIC TRACK ARTWORK ERROR (${track.id}):`,
            cause instanceof Error ? cause.message : cause,
          );
        }
      }),
    ]);
  } else {
    await Promise.all(tracks.map(async (track: any) => {
      try { const artwork = await resolveArtworkUrl(track.artwork_storage_key, track.artwork_url); artworkUrls[track.id] = artwork || coverFallback; }
      catch { artworkUrls[track.id] = coverFallback; }
    }));
  }

  const resultsVisible = Boolean(votingRound?.results_visible || votingRound?.status === "closed");
  const displayVotingStats = resultsVisible || canViewPrivateVotingStats;
  const playlist = tracks.flatMap((track: any) => {
    const creditedIds = new Set((track.track_contributors || []).map((credit: any) => credit.user_id).filter(Boolean));
    const eligibleVoters = Math.max(0, projectMembers.length - creditedIds.size);
    const arRows = (arScoresResult.data ?? []).filter((score: any) => score.track_id === track.id);
    const arScore = arRows.length
      ? arRows.reduce((sum: number, score: any) => sum + ((Number(score.song_quality) + Number(score.originality) + Number(score.replay_value) + Number(score.performance_potential) + Number(score.release_readiness)) / 5) * 10, 0) / arRows.length
      : 0;
    const artists = (track.track_contributors || []).filter((credit: any) => ["artist", "featured_artist", "vocalist"].includes(String(credit.contribution_role).toLowerCase())).map((credit: any) => creatorDisplayName(Array.isArray(credit.profiles) ? credit.profiles[0] : credit.profiles));
    return track.assets
      .filter((asset: any) => asset.mime_type?.startsWith("audio/") && assetAudioUrls[asset.id])
      .map((asset: any, versionIndex: number) => {
        const rankings = (rankingsResult.data ?? []).filter((ranking: any) => ranking.asset_id === asset.id);
        const myRanking = rankings.find((ranking: any) => ranking.user_id === user.id);
        const myListen = (listensResult.data ?? []).find((listen: any) => listen.asset_id === asset.id);
        const communityPoints = rankings.reduce((sum: number, ranking: any) => sum + Number(ranking.points || 0), 0);
        const communityScore = eligibleVoters ? Math.min(100, (communityPoints / (eligibleVoters * 5)) * 100) : 0;
        const finalScore = arRows.length ? communityScore * .7 + arScore * .3 : communityScore;
        const versionLabel = String(asset.asset_kind || "version").replaceAll("_", " ");
        return {
          id: asset.id,
          title: track.working_title || "Untitled track",
          subtitle: `${artists.join(" · ") || "FACKTS Music"} · ${versionLabel} V${track.assets.length - versionIndex}`,
          src: assetAudioUrls[asset.id],
          artwork: artworkUrls[track.id],
          ranking: myRanking?.rank,
          listened: Number(myListen?.progress_percent || 0) >= 60,
          eligible: !creditedIds.has(user.id),
          finalScore,
          communityScore,
          arScore,
          firstPlaceVotes: rankings.filter((ranking: any) => ranking.rank === 1).length,
        };
      });
  }).sort((a: any, b: any) => displayVotingStats
    ? b.finalScore - a.finalScore || b.firstPlaceVotes - a.firstPlaceVotes || b.arScore - a.arScore || a.title.localeCompare(b.title)
    : a.title.localeCompare(b.title));

  return (
    <AppShell>
      <div data-native-catalogue className="content fackts-tracks-page">
        <ProjectTracksNavigator projects={activeProjects as {id:string;name?:string;code?:string}[]} currentProjectId={project.id}/>
        <div className="heading">
          <div>
            <span className="eyebrow">{project.code || project.name} / PROJECT AUDIO</span>
            <h1>{project.name} — tracks</h1>
            <p>Audio added here stays within your project workflow; it is not a public release. <Link href="/billboard/submit">Publish finished music on FACKTS →</Link></p>
          </div>
          <div className="date"><span>{tracks.length} TRACKS</span></div>
        </div>

        <section id="project-player" className="panel track-billboard-section" aria-label="Current project audio player">
          <div className="track-billboard-heading">
            <div>
              <span className="eyebrow">PROJECT LISTENING ROOM</span>
              <h2>Listen to {project.name}</h2>
              <p>Listen to recordings from this project only. Playback, playlists and eligible voting are available below. Open a track further down to manage its files and credits.</p>
            </div>
            <span>{tracks.length} TRACKS · {playlist.length} PLAYABLE VERSIONS</span>
          </div>
          {canViewPrivateVotingStats && !resultsVisible && votingRound && <div className="track-private-stats-note">PRIVATE ADMIN STATISTICS · Members still see hidden results</div>}
          {canManageVoting && votingRound && (
            <form action={updateTrackVotingRound} className="track-round-controls">
              <input type="hidden" name="round_id" value={votingRound.id} />
              <span>{votingRound.status === "closed" ? "Round closed" : resultsVisible ? "Results visible" : "Results hidden"}</span>
              {votingRound.status === "open" && <button name="intent" value={resultsVisible ? "hide" : "reveal"}>{resultsVisible ? "Hide from members" : "Reveal to members"}</button>}
              {votingRound.status === "open" && <button className="primary" name="intent" value="close">Close &amp; publish chart</button>}
              {votingRound.status === "closed" && <button className="primary" name="intent" value="reopen">Reopen this round</button>}
              {votingRound.status === "closed" && <button name="intent" value="start_new">Start fresh round</button>}
            </form>
          )}
          {canManageVoting && !votingRound && <form action={updateTrackVotingRound} className="track-round-controls"><span>No voting round</span><button className="primary" name="intent" value="start_new">Start voting round</button></form>}
          {tracksError||assetsResult.error?<p role="alert">Project audio is temporarily unavailable. Your recordings remain saved; please retry.</p>:
          playlist.length?<TrackPlaylist storageKey={`fackts-project-playlists:${user.id}:${project.id}`} persistenceKey={`fackts-project-player:${user.id}:${project.id}`} tracks={playlist as any} itemLabel="audio versions" votingOpen={votingRound?.status === "open"} resultsVisible={displayVotingStats} showDetailedStats={canViewPrivateVotingStats} />:
          <div className="project-listening-empty" role="status"><strong>No playable recordings in {project.name} yet.</strong><p>{search?"No audio matches this search. Clear it to see all project tracks.":tracks.length?"Tracks exist, but no playable audio versions are currently available. Check the files on each track below.":"This project has no tracks yet. Music from other projects will not appear here."}</p>{canDevelop&&!search&&tracks.length>0?<Link href="#project-tracks">Resume audio on an existing track →</Link>:canCreate&&!search&&<Link href="/tracks?upload=1#upload-track">Add a private recording →</Link>}</div>}
        </section>

        {canCreate && (
          <details className="beat-intake-disclosure track-intake-disclosure" id="upload-track" open={params.upload === "1"}>
            <summary className="beat-intake-summary">
              <span>PROJECT RECORDING · NOT PUBLIC</span>
              <strong>Upload to this project</strong>
              <small>Audio, optional recording details and required credits. Listeners cannot see it as a public release.</small>
              <b>Open +</b>
            </summary>
            <TrackIntakeForm beats={availableBeats} members={projectMembers} scope={`${user.id}:${project.id}`} />
          </details>
        )}

        <div id="project-tracks" className="project-tracks-directory" aria-label="Selected project track directory"><div className="project-directory-heading"><h2>All tracks in {project.name}</h2><p>Find your song by title or code, then open its files and notes.</p></div>
        <form method="get" action="/tracks#project-tracks" className="operations-form" role="search"><label>Search tracks<input type="search" name="q" defaultValue={search} placeholder="Title or code"/></label><button>Search tracks</button>{search && <Link href="/tracks">Clear search</Link>}</form>
    <div className="operations-list track-operations-list">
          {!tracks.length && (
            <div className="empty-state">
              <h2>{search?"No tracks match your search":"No tracks in this project yet"}</h2>
              <p>{search?"Try a different title or clear the search.":canCreate?"Start by uploading a private recording.":"Ask an authorised project member to add a recording."}</p>
            </div>
          )}

          <TrackCatalogPages key={`${project.id}:${search}`} ids={tracks.map((track:any)=>`track-${track.id}`)}>{tracks.map((track: any) => {
            const beat = Array.isArray(track.beats) ? track.beats[0] : track.beats;
            const producerCredit = (track.track_contributors || []).find((credit: any) => ["producer", "co_producer"].includes(String(credit.contribution_role).toLowerCase()));
            const producerName = producerCredit
              ? creatorDisplayName(Array.isArray(producerCredit.profiles) ? producerCredit.profiles[0] : producerCredit.profiles)
              : beat?.producer_user_id
                ? creatorDisplayName(creators.get(beat.producer_user_id))
                : beat?.producer_name || "Uncredited";
            const uploaderName = creatorDisplayName(creators.get(track.created_by));
            const myArScore = (arScoresResult.data ?? []).find((score: any) => score.track_id === track.id && score.evaluator_id === user.id);
            return (
              <details className="panel track-development-card compact-track-card" id={`track-${track.id}`} key={track.id}>
                <summary className="compact-track-summary">
                {artworkUrls[track.id] && (
                  <div
                    className="track-catalog-artwork"
                    style={{
                      backgroundImage: `linear-gradient(90deg, rgba(3, 9, 18, .12), rgba(3, 9, 18, .7)), url("${artworkUrls[track.id]}")`,
                    }}
                    aria-label={`${track.working_title || "Track"} cover image`}
                  />
                )}
                <div className="track-card-heading">
                  <div>
                    <span className="eyebrow">{track.track_code || "TRACK"} · {beat?.beat_code || "SOURCE BEAT"}</span>
                    <h2>{track.working_title || beat?.title || "Untitled track"}</h2>
                    <p>Produced by {producerName}</p>
                    <small className="music-uploader-label">Uploaded by {uploaderName}</small>
                  </div>
                  <span className={`status-pill ${track.development_status}`}>
                    {String(track.development_status).replaceAll("_", " ")}
                  </span>
                </div>

                <span className="track-expand-label">{!track.assets.some((asset:any)=>asset.mime_type?.startsWith("audio/"))?"Audio not attached · Open to upload/resume":`${track.assets.length} files`} <b aria-hidden="true">⌄</b></span>
                </summary>
                <div className="compact-track-body"><Link href={`/track-records/${track.id}`} className="secondary-button-inline">Open song details →</Link>
                <div className="contributor-row">
                  {(track.track_contributors || []).map((contributor: any) => {
                    const profile = Array.isArray(contributor.profiles) ? contributor.profiles[0] : contributor.profiles;
                    return <span key={contributor.id}>{profile?.stage_name || profile?.full_name} · {contributor.contribution_role}</span>;
                  })}
                </div>

                {canScoreAr && votingRound && (
                  <details className="track-ar-score-panel">
                    <summary>A&amp;R evaluation</summary>
                    <form action={saveTrackArScore}>
                      <input type="hidden" name="track_id" value={track.id} />
                      <input type="hidden" name="round_id" value={votingRound.id} />
                      {[
                        ["song_quality", "Song quality"],
                        ["originality", "Originality"],
                        ["replay_value", "Replay value"],
                        ["performance_potential", "Performance potential"],
                        ["release_readiness", "Release readiness"],
                      ].map(([name, label]) => (
                        <label key={name}>{label}<input type="number" name={name} min="1" max="10" required defaultValue={(myArScore as any)?.[name] || 7} /></label>
                      ))}
                      <label className="wide">Private A&amp;R note<textarea name="note" defaultValue={myArScore?.note || ""} placeholder="What should happen next?" /></label>
                      <button>Save evaluation</button>
                    </form>
                  </details>
                )}

                {canDevelop && (
                  <form action={updateTrack} className="track-stage-form">
                    <input type="hidden" name="track_id" value={track.id} />
                    <select name="status" defaultValue={track.development_status || "in_development"}>
                      <option value="in_development">In Development</option>
                      <option value="revision">Revision</option>
                      <option value="in_studio">In Studio</option>
                      <option value="mixing">Mixing</option>
                      <option value="mastering">Mastering</option>
                      <option value="release_ready">Release Ready</option>
                      <option value="complete">Complete</option>
                    </select>
                    <button>Update stage</button>
                  </form>
                )}

                <section className="track-file-room">
                  <div className="track-file-heading">
                    <div>
                      <span className="eyebrow">FILES &amp; VERSIONS</span>
                      <h3>Creative delivery</h3>
                    </div>
                    <span>{track.assets.length} file{track.assets.length === 1 ? "" : "s"}</span>
                  </div>

                  {!track.assets.length && (
                    <p className="track-file-empty">No demo, mix, master or stems have been attached yet.</p>
                  )}

                  <div className="track-version-list">
                    {track.assets.map((asset: any, index: number) => {
                      const uploader = Array.isArray(asset.profiles) ? asset.profiles[0] : asset.profiles;
                      const version = track.assets.length - index;
                      return (
                        <article className="track-version-card" key={asset.id}>
                          <div className="track-version-meta">
                            <span>{asset.asset_kind.replaceAll("_", " ")}</span>
                            <strong>{asset.file_name}</strong>
                            <small>
                              Version {version} · Uploaded by {creatorDisplayName(uploader)} · {new Intl.DateTimeFormat("en-KE", { day: "numeric", month: "short", year: "numeric" }).format(new Date(asset.created_at))}
                            </small>
                            {asset.version_note && <p className="track-version-note">{asset.version_note}</p>}
                          </div>
                          {assetAudioUrls[asset.id] ? (
                            <BeatAudioPlayer
                              beatId={asset.id}
                              src={assetAudioUrls[asset.id]}
                              eventName="track_file_played"
                              entityType="asset"
                            />
                          ) : (
                            <span className="track-download-note">
                              {asset.mime_type?.startsWith("audio/") ? "Playback unavailable" : "Stored project file"}
                            </span>
                          )}
                          <a className="track-file-download" href={`/api/track-assets/${asset.id}/download`}>
                            {asset.asset_kind === "stems" ? "Download stems" : "Download file"}
                          </a>
                        </article>
                      );
                    })}
                  </div>

                  {canDevelop && <TrackUploadForm trackId={track.id} />}
                </section>

                <TrackNotes trackId={track.id} initial={track.comments||[]} canDelete={roles.includes("Super Admin")} ar={roles.includes("A&R")}/>

                </div>
              </details>
            );
          })}</TrackCatalogPages>
        </div>
        </div>
      </div>
    </AppShell>
  );
}
