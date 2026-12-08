// O motor é agnóstico de plataforma (navegador, Electron, Node no servidor).
// Só usamos esta API global, disponível em todos eles.
declare function structuredClone<T>(value: T): T;
