import {billboardSelections} from "../../lib/billboardGuest";
import { chart, currentChartWeek } from '../../lib/community';
import {playlistRotation} from '../../lib/playlistRotation';
import { discoveryContent } from '../../lib/discoveryContent';
import { publicMusicArtists } from '../../lib/musicArtists';
import { fanHeroSettings } from '../../lib/fanHero';
import { selectedDiscoverArtistId } from '../../lib/featuredArtist';
import { returningUser } from '../../lib/returningUser';
import { createAdminClient } from '../../lib/supabase/admin';
import EcosystemFrame from './EcosystemFrame';
import ListenerExperience from '../ListenerExperience';
export default async function PublicMusicPage({initialTab='For You',edition}:{initialTab?:string;edition?:string}={}) {
  const [identity, music, editorial, artists, heroes, featuredArtist] =
    await Promise.allSettled([
      returningUser(),
      chart(),
      discoveryContent(),
      publicMusicArtists(true),
      fanHeroSettings(),
      selectedDiscoverArtistId(),
    ]);
  const viewer = identity.status === 'fulfilled' ? identity.value : null;
  const [library, votes] = viewer
    ? await Promise.all([
        createAdminClient()
          .from('fan_music_library')
          .select('kind,item_id,label,track_ids,updated_at')
          .eq('user_id', viewer.id)
          .limit(1000),
        createAdminClient()
          .from('music_votes')
          .select('release_id')
          .eq('user_id', viewer.id)
          .eq('week_start', currentChartWeek()),
      ])
    : [{ data: [] }, { data: [] }];
  const rotation=await playlistRotation(music.status==='fulfilled'?music.value:[]);
  const selections=await billboardSelections(viewer?.id).catch(()=>({likedIds:[]}));
  const incomplete = [music, editorial, artists, heroes].some(
    (result) => result.status === 'rejected',
  );
  return (
    <EcosystemFrame identity={viewer} active="listener">
      <ListenerExperience
        initialTab={initialTab}
        rotation={rotation.current}
        rotationArchive={rotation.archive}
        requestedEdition={edition}
        releases={music.status === 'fulfilled' ? music.value : []}
        editorial={editorial.status === 'fulfilled' ? editorial.value : []}
        artistsDirectory={artists.status === 'fulfilled' ? artists.value : []}
        featuredArtistId={featuredArtist.status === 'fulfilled' ? featuredArtist.value : ''}
        heroSettings={heroes.status === 'fulfilled' ? heroes.value : undefined}
        userId={viewer?.id}
        name={viewer?.name}
        initialLibrary={library.data || []}
        likedIds={selections.likedIds}
        votedIds={(votes.data || []).map((row) => row.release_id)}
        showFanNav={false}
        loadWarning={
          incomplete
            ? 'Some music information is temporarily unavailable. Please try again in a moment.'
            : undefined
        }
      />
    </EcosystemFrame>
  );
}
