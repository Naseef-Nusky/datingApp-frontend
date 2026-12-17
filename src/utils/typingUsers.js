/** Keep a contact marked as typing, refreshing the timeout on each event. */
export function markTypingUser(setTypingUsers, timeoutsRef, userId, ttlMs = 4000) {
  const id = String(userId || '');
  if (!id) return;

  setTypingUsers((prev) => {
    if (prev.has(id)) return prev;
    const next = new Set(prev);
    next.add(id);
    return next;
  });

  if (timeoutsRef.current[id]) clearTimeout(timeoutsRef.current[id]);
  timeoutsRef.current[id] = setTimeout(() => {
    setTypingUsers((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    delete timeoutsRef.current[id];
  }, ttlMs);
}

export function clearTypingUser(setTypingUsers, timeoutsRef, userId) {
  const id = String(userId || '');
  if (!id) return;
  if (timeoutsRef.current[id]) {
    clearTimeout(timeoutsRef.current[id]);
    delete timeoutsRef.current[id];
  }
  setTypingUsers((prev) => {
    if (!prev.has(id)) return prev;
    const next = new Set(prev);
    next.delete(id);
    return next;
  });
}
