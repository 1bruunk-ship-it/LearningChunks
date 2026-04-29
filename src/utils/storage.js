const KEY = "chunklearn_v1";

export function saveLesson(lessonId, data) {
  const store = JSON.parse(localStorage.getItem(KEY) || "{}");
  store[lessonId] = data;
  localStorage.setItem(KEY, JSON.stringify(store));
}

export function getLesson(lessonId) {
  const store = JSON.parse(localStorage.getItem(KEY) || "{}");
  return store[lessonId] || null;
}
