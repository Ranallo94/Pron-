export function montaFormulito(
  contenitore: HTMLElement,
  p: {
    granPremi: unknown[];
    risultati: Record<string, unknown>;
    voci: unknown[];
    caschi: Record<string, unknown>;
    partecipanti: { id: string; nome: string }[];
    leggiScheda: (gpId: string, sid: string) => Promise<unknown>;
    io: { id: string; nickname: string };
  },
): () => void;
