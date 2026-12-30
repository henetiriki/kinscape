import { redirect } from 'next/navigation';

import { MapWithPins } from '@ks/app/@map/MapWithPins';
import { signOutAction } from '@ks/app/sign-in/actions';
import { accountInitial } from '@ks/lib/domain/auth/initial.mts';
import { contestedDays } from '@ks/lib/domain/map/contested.mts';
import { boundaryCoverage } from '@ks/lib/domain/map/coverage.mts';
import { districtDays } from '@ks/lib/domain/map/districts.mts';
import { currentSession } from '@ks/server/auth/current.mts';
import { appData } from '@ks/server/boundaries/app-data';

const Home = async () => {
  const session = await currentSession();

  if (session === undefined) {
    redirect('/sign-in');
  }

  const data = appData();

  return (
    <MapWithPins
      contested={contestedDays(data.boundaries)}
      coverage={boundaryCoverage(data)}
      districts={districtDays(data.boundaries)}
      email={session.email}
      initial={accountInitial(session.email)}
      onSignOut={signOutAction}
      sources={data.sources}
    />
  );
};

export default Home;
