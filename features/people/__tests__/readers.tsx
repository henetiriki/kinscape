import {
  useParentLinks,
  usePeople,
  usePlaces,
  useReloadParentLinks,
  useReloadPeople,
  useReloadPlaces,
} from '@ks/features/people/query';

/** A reader of the parent links, as the map is. */
export const LinksReader = ({ name }: { name: string }) => {
  const { data, isError } = useParentLinks();

  return <p>{`${name}: ${isError ? 'error' : (data?.length ?? 'loading')}`}</p>;
};

/** A button that marks the parent links as stale, as a Relationship save does. */
export const ReloadLinksButton = () => {
  const reload = useReloadParentLinks();

  return (
    <button onClick={reload} type='button'>
      Reload links
    </button>
  );
};

/** A reader of the Persons, as the map is: it holds the query while it is mounted. */
export const PeopleReader = ({ name }: { name: string }) => {
  const { data, isError } = usePeople();

  return <p>{`${name}: ${isError ? 'error' : (data?.length ?? 'loading')}`}</p>;
};

/** A reader of the named Places, as the map is. */
export const PlacesReader = ({ name }: { name: string }) => {
  const { data, isError } = usePlaces();

  return <p>{`${name}: ${isError ? 'error' : (data?.length ?? 'loading')}`}</p>;
};

/** A button that marks the named Places as stale, as a Pin save does. */
export const ReloadPlacesButton = () => {
  const reload = useReloadPlaces();

  return (
    <button onClick={reload} type='button'>
      Reload places
    </button>
  );
};

/** A button that marks the Persons as stale, as a Person save does. */
export const ReloadButton = () => {
  const reload = useReloadPeople();

  return (
    <button onClick={reload} type='button'>
      Reload
    </button>
  );
};
