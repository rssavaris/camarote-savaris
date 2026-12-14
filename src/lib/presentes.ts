// Lista de presentes. O servidor cobra SEMPRE o preço daqui, nunca o que vem do navegador.
export interface Presente {
  id: string;
  nome: string;
  preco: number; // em reais
  emoji: string;
  tipo: "PIX" | "Experiência";
  descricao?: string;
  livre?: boolean; // a pessoa escolhe o valor (preco é ignorado)
}

/** Limites do presente de valor livre, conferidos também no servidor. */
export const VALOR_MIN = 1;
export const VALOR_MAX = 10000;

export const PRESENTES: Presente[] = [
  { id: "coracao",      nome: "Pix do coração", preco: 0, emoji: "❤️", tipo: "PIX", descricao: "Você escolhe o valor, do tamanho do seu carinho.", livre: true },
  { id: "samba",        nome: "Não deixa o samba morrer, manda um Pix!", preco: 50, emoji: "🥁", tipo: "PIX" },
  { id: "bom-humor",    nome: "Um vale pra eu acordar de bom humor nesse dia.", preco: 150, emoji: "☀️", tipo: "PIX" },
  { id: "sorriso",      nome: "Quer meu sorriso? Patrocina!", preco: 200, emoji: "😁", tipo: "PIX" },
  { id: "glitter-aniv", nome: "Patrocine o glitter do aniversariante!", preco: 350, emoji: "🌟", tipo: "PIX" },
  { id: "bota-glitter", nome: "Bota glitter nessa desgraça, mana!", preco: 100, emoji: "✨", tipo: "PIX" },
  { id: "paciencia",    nome: "Kit paciência, porque a minha acabou.", preco: 150, emoji: "🧘", tipo: "PIX" },
  { id: "terapia",      nome: "Vale 1 mês de terapia pra suportar os meses de preparativos.", preco: 480, emoji: "🛋️", tipo: "PIX" },
  { id: "simpatia",     nome: "Vale 1 hora de simpatia do aniversariante.", preco: 50, emoji: "😇", tipo: "PIX" },
  { id: "mais-brilho",  nome: "Bora maninha, mais brilho, por favor!", preco: 100, emoji: "💎", tipo: "PIX" },
  { id: "chopp",        nome: "Maninho, ajuda aí com o chopp!", preco: 400, emoji: "🍺", tipo: "PIX" },
  { id: "dj",           nome: "Pedido para o DJ", preco: 50, emoji: "🎧", tipo: "Experiência", descricao: "Seu hit no set do DJ entre os shows." },
  { id: "telao",        nome: "Dedicatória no telão", preco: 200, emoji: "📺", tipo: "Experiência", descricao: "Sua mensagem aparece no telão durante a festa." },
  { id: "chuva-glitter", nome: "Chuva de glitter", preco: 150, emoji: "🎉", tipo: "Experiência", descricao: "Glitter sobre a galera no momento que você escolher." },
];

export const presentePorId = (id: string) => PRESENTES.find((p) => p.id === id);

export const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
