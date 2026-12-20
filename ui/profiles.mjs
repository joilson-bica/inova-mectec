export const levels = ["Operador", "Cliente", "Técnico"];
export const scope = [
  "Operação e pagamento",
  "Operação e instalação sem senhas",
  "Tudo, inclusive senhas e acionamentos",
];
export function allows(level, b) {
  const n = levels.indexOf(level);
  return (
    n >= 0 &&
    Number.isInteger(b) &&
    ((b >= 10 && b <= 12) ||
      (n >= 1 && b >= 13 && b <= 14) ||
      (n === 2 && b >= 1 && b <= 9))
  );
}
