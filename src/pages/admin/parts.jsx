import { useCallback, useEffect, useState } from 'react';
import { errText } from '../../lib/format.js';
import { Loading } from '../../components/ui.jsx';

export function useLoad(load, key) {
  const [state, setState] = useState({ key });
  const reload = useCallback(async () => {
    try { const data = await load(); setState({ key, data }); }
    catch (e) { setState({ key, error: errText(e) }); }
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { reload(); }, [reload]);
  return state.key === key ? { ...state, reload } : { reload };
}
export const Waiting = ({ error }) => (error ? <p className="banner bad" role="alert">{error}</p> : <Loading />);

export const nameOf = (u) => u.full_name || u.email;
