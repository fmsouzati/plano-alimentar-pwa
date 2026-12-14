// Mesma regra de senha do servidor (worker/security.ts): 10+ caracteres, com letras e números.
export const PASSWORD_HINT = "10+ caracteres, letras e números";

export function passwordProblem(password: string) {
  if (password.length < 10) return "A senha precisa ter pelo menos 10 caracteres.";
  if (password.length > 200) return "A senha pode ter até 200 caracteres.";
  if (!/[A-Za-zÀ-ÿ]/.test(password) || !/\d/.test(password)) return "A senha precisa ter letras e números.";
  return null;
}
