/**
 * Build a contacts-sidebar preview from a conversation lastMessage object/string.
 * Handles empty content for photo/video/voice so the sidebar doesn't show "No messages yet".
 */
export function getLastMessagePreview(lastMessage, { t, myUserId, otherUserId } = {}) {
  const translate = typeof t === 'function' ? t : (key, fallback) => fallback || key;
  const empty = translate('sidebar.noMessagesYet', 'No messages yet');

  if (!lastMessage) return empty;

  if (typeof lastMessage === 'string') {
    return lastMessage.trim() || empty;
  }

  const content = String(
    lastMessage.content || lastMessage.message || lastMessage.text || ''
  ).trim();
  const type = String(lastMessage.messageType || lastMessage.type || '').toLowerCase();
  const senderId = lastMessage.sender ?? lastMessage.sender_id;
  const lower = content.toLowerCase();

  if (lower.includes('removed you from my contacts') && String(senderId) === String(myUserId)) {
    return null; // hide from list
  }
  if (lower.includes('added you to my contacts') && String(senderId) === String(myUserId)) {
    return translate('sidebar.addedToContacts', 'Added to my contacts');
  }

  if (type === 'gift') {
    const fromThem = String(senderId) === String(otherUserId);
    return fromThem
      ? translate('sidebar.receivedGift', 'Received a gift')
      : translate('sidebar.youSentGift', 'You sent a gift');
  }

  if (content) return content;

  if (type === 'video') return translate('sidebar.sentVideo', '🎥 Video');
  if (type === 'voice' || type === 'audio') return translate('sidebar.sentVoice', '🎤 Voice message');
  if (type === 'image' || type === 'photo') return translate('sidebar.sentPhoto', '📷 Photo');
  if (type === 'email') return translate('sidebar.sentEmail', '✉ Email');
  if (lastMessage.mediaUrl) return translate('sidebar.sentPhoto', '📷 Photo');

  return empty;
}

/** Prefer chat last-message over an older call for sidebar preview. */
export function pickNewerActivity(messageAt, callAt) {
  const m = messageAt ? new Date(messageAt).getTime() : 0;
  const c = callAt ? new Date(callAt).getTime() : 0;
  if (!m && !c) return 'none';
  if (c > m) return 'call';
  return 'message';
}
