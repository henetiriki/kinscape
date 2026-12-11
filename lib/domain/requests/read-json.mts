import { requestError } from '#ks/lib/domain/requests/request-error.mts';

/** The JSON of `response`. A response that is not OK throws; `label` names its route. */
export const readJson = async <T,>(
  response: Response,
  label: string
): Promise<T> => {
  if (!response.ok) {
    throw requestError(label, response.status);
  }

  return (await response.json()) as T;
};
