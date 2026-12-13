import { useEffect, useState } from 'react';

// Каждый запрос отменяется при смене страницы или фильтров. Ключ перечисляет все входы загрузки.
export function useResource<T>(loader: (signal: AbortSignal) => Promise<T>, key: string) {
  const [state, setState] = useState<{ data?: T; error?: Error; loading: boolean }>({ loading: true });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const controller = new AbortController(); setState({ loading: true });
    loader(controller.signal).then(data => { if (!controller.signal.aborted) setState({ data, loading: false }); })
      .catch(error => { if (!controller.signal.aborted) setState({ error, loading: false }); });
    return () => controller.abort();
    // loader замыкает значения из key; отдельный ресурс для каждого ключа.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version]);
  return { ...state, reload: () => setVersion(v => v + 1) };
}
