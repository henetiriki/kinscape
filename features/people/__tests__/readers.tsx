import { usePeople, useReloadPeople } from '@ks/features/people/query';

/** A reader of the Persons, as the map is: it holds the query while it is mounted. */
export const PeopleReader = ({ name }: { name: string }) => {
  const { data, isError } = usePeople();

  return <p>{`${name}: ${isError ? 'error' : (data?.length ?? 'loading')}`}</p>;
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
