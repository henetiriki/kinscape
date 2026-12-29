/** Opens a store for one test of a store contract. */
export type MakeStore<Store> = () => Promise<{
  close: () => Promise<void>;
  store: Store;
}>;
