import {
  useParentLinks,
  usePeople,
  usePlaces,
  useReloadParentLinks,
  useReloadPeople,
  useReloadPlaces,
} from '@ks/features/people/query';

/** Makes a reader of a list query. It shows its name with the row count or the error. */
export const countReader = (
  useRows: () => { data?: readonly unknown[]; isError: boolean }
) => {
  const CountReader = ({ name }: { name: string }) => {
    const { data, isError } = useRows();

    return (
      <p>{`${name}: ${isError ? 'error' : (data?.length ?? 'loading')}`}</p>
    );
  };

  return CountReader;
};

/** Makes a button that marks a query as stale, as a save does. */
export const reloadButton = (useReload: () => () => void, label: string) => {
  const Reload = () => {
    const reload = useReload();

    return (
      <button onClick={() => reload()} type='button'>
        {label}
      </button>
    );
  };

  return Reload;
};

/** A reader of the parent links, as the map is. */
export const LinksReader = countReader(useParentLinks);

/** A reader of the Persons, as the map is: it holds the query while it is mounted. */
export const PeopleReader = countReader(usePeople);

/** A reader of the named Places, as the map is. */
export const PlacesReader = countReader(usePlaces);

/** A button that marks the parent links as stale, as a Relationship save does. */
export const ReloadLinksButton = reloadButton(
  useReloadParentLinks,
  'Reload links'
);

/** A button that marks the named Places as stale, as a Pin save does. */
export const ReloadPlacesButton = reloadButton(
  useReloadPlaces,
  'Reload places'
);

/** A button that marks the Persons as stale, as a Person save does. */
export const ReloadButton = reloadButton(useReloadPeople, 'Reload');
