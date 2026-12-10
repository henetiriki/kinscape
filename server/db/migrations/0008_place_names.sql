-- EXP-04, NFR-09. A name of a Place, with optional From and To dates. Each date is six columns under
-- one prefix (from_, to_). The `id` is a server default, not a client UUIDv7: a save replaces the
-- whole list, so no client refers to one name. `version` stays 1: the Place `version` guards a save.
create table place_name (
  tree_id uuid not null references tree (id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  place_id uuid not null,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  name text not null,
  from_qualifier text,
  from_date1 text,
  from_date2 text,
  from_precision text,
  from_valid_from integer,
  from_valid_to integer,
  to_qualifier text,
  to_date1 text,
  to_date2 text,
  to_precision text,
  to_valid_from integer,
  to_valid_to integer,
  primary key (tree_id, id),
  foreign key (tree_id, place_id) references place (tree_id, id) on delete cascade,
  check (from_qualifier in ('EXACT', 'ABT', 'BEF', 'AFT', 'BET', 'FROM', 'EST', 'CAL')),
  check (from_precision in ('day', 'month', 'year')),
  check (from_date1 ~ '^\d{4}(-\d{2}(-\d{2})?)?$'),
  check (from_date2 ~ '^\d{4}(-\d{2}(-\d{2})?)?$'),
  check (from_valid_from < from_valid_to),
  check (
    (from_qualifier is null) = (from_date1 is null)
    and (from_qualifier is null) = (from_precision is null)
    and (from_qualifier is null) = (from_valid_from is null)
    and (from_qualifier is null) = (from_valid_to is null)
    and (from_date2 is null or coalesce(from_qualifier in ('BET', 'FROM'), false))
  ),
  check (to_qualifier in ('EXACT', 'ABT', 'BEF', 'AFT', 'BET', 'FROM', 'EST', 'CAL')),
  check (to_precision in ('day', 'month', 'year')),
  check (to_date1 ~ '^\d{4}(-\d{2}(-\d{2})?)?$'),
  check (to_date2 ~ '^\d{4}(-\d{2}(-\d{2})?)?$'),
  check (to_valid_from < to_valid_to),
  check (
    (to_qualifier is null) = (to_date1 is null)
    and (to_qualifier is null) = (to_precision is null)
    and (to_qualifier is null) = (to_valid_from is null)
    and (to_qualifier is null) = (to_valid_to is null)
    and (to_date2 is null or coalesce(to_qualifier in ('BET', 'FROM'), false))
  )
);

create index place_name_place_idx on place_name (tree_id, place_id);
