const KEY = "conradworld-save-v1";

export function loadGame() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : { wood: 12, placed: [], player: { x: 0, z: 8 } };
  } catch {
    return { wood: 12, placed: [], player: { x: 0, z: 8 } };
  }
}

export function saveGame(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch (error) {
    console.warn("Não foi possível salvar:", error);
    return false;
  }
}

export function resetGame() {
  localStorage.removeItem(KEY);
}
