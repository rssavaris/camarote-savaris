export const TAMANHOS = ["P", "M", "G", "GG"] as const;
export type Tamanho = (typeof TAMANHOS)[number];

/** Tamanhos sem estoque: aparecem na inscrição como "Esgotado" e o servidor recusa. Para liberar, tire da lista. */
export const ESGOTADOS: readonly string[] = ["GG"];
