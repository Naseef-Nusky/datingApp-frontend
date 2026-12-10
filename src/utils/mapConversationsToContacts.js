import axios from 'axios';
import { getLastMessagePreview, pickNewerActivity } from './lastMessagePreview';

/**
 * Shared contacts-sidebar mapper (Profile behavior) for Dashboard / Profile / Inbox / Header.
 */
export function mapConversationsToContacts(
  conversations,
  { myUserId, t, callRequests = [], blurInboundPreviews = false } = {}
) {
  const translate = typeof t === 'function' ? t : (key, fallback) => fallback || key;
  const empty = translate('sidebar.noMessagesYet', 'No messages yet');
  const calls = Array.isArray(callRequests) ? callRequests : [];

  if (!Array.isArray(conversations)) return [];

  const contactsList = conversations
    .map((conv) => {
      const otherUser = conv.user || conv.otherUser || {};
      const profile = otherUser?.profile || {};

      let contactName = 'Unknown';
      if (profile?.firstName) {
        contactName = profile.firstName;
        if (profile.lastName) contactName += ` ${profile.lastName}`;
      } else if (otherUser?.email) {
        contactName = otherUser.email.split('@')[0];
      }

      let avatar = null;
      if (profile?.photos && Array.isArray(profile.photos) && profile.photos.length > 0) {
        avatar = profile.photos[0]?.url || (typeof profile.photos[0] === 'string' ? profile.photos[0] : null);
      }

      const userId = conv.userId || otherUser?.id;
      if (!userId) return null;

      const rawLastMsg = conv.lastMessage;
      let lastMessage = getLastMessagePreview(rawLastMsg, {
        t: translate,
        myUserId,
        otherUserId: userId,
      });
      if (lastMessage === null) return null;

      // Fallback to Chat.lastMessage string (e.g. "📷 Photo") when Message row has empty content
      if (
        (!lastMessage || lastMessage === empty) &&
        typeof conv.chatPreview === 'string' &&
        conv.chatPreview.trim()
      ) {
        lastMessage = conv.chatPreview.trim();
      }

      let lastMessageAt =
        rawLastMsg?.createdAt ||
        rawLastMsg?.created_at ||
        conv.lastMessageAt ||
        null;

      const recentCall = calls
        .filter((call) => {
          const isContactCaller = call.callerId === userId;
          const isContactReceiver = call.receiverId === userId;
          const isCurrentUserCaller = call.callerId === myUserId;
          const isCurrentUserReceiver = call.receiverId === myUserId;
          return (
            (isContactCaller || isContactReceiver) &&
            (isCurrentUserCaller || isCurrentUserReceiver) &&
            (call.status === 'missed' || call.status === 'completed') &&
            (call.createdAt || call.created_at)
          );
        })
        .sort((a, b) => {
          const dateA = new Date(a.endedAt || a.ended_at || a.createdAt || a.created_at);
          const dateB = new Date(b.endedAt || b.ended_at || b.createdAt || b.created_at);
          return dateB - dateA;
        })[0];

      const callAt = recentCall
        ? recentCall.endedAt || recentCall.ended_at || recentCall.createdAt || recentCall.created_at
        : null;
      const useCall = pickNewerActivity(lastMessageAt, callAt) === 'call';

      if (useCall && recentCall) {
        const callDate = new Date(callAt);
        const formattedDate = callDate.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
        const callType = recentCall.callType === 'video' ? 'Video Chat' : 'Voice Call';
        if (recentCall.status === 'missed') {
          const isReceiver = recentCall.receiverId === myUserId;
          lastMessage = isReceiver
            ? `You missed a ${callType} on ${formattedDate}`
            : `${callType} was missed on ${formattedDate}`;
        } else {
          lastMessage = `${callType} has ended on ${formattedDate}`;
        }
        lastMessageAt = callAt;
      }

      const lastMsgSender = rawLastMsg?.sender ?? rawLastMsg?.sender_id;
      const giftFromThem =
        !useCall && rawLastMsg?.messageType === 'gift' && String(lastMsgSender) === String(userId);

      const hasCallHistory = calls.some((call) => {
        const isContactCaller = call.callerId === userId;
        const isContactReceiver = call.receiverId === userId;
        const isCurrentUserCaller = call.callerId === myUserId;
        const isCurrentUserReceiver = call.receiverId === myUserId;
        return (
          (isContactCaller || isContactReceiver) &&
          (isCurrentUserCaller || isCurrentUserReceiver) &&
          (call.status === 'missed' || call.status === 'completed')
        );
      });

      if (!lastMessageAt && (!lastMessage || lastMessage === empty)) {
        return null;
      }

      const inboundFromThem =
        !useCall &&
        rawLastMsg &&
        String(lastMsgSender) === String(userId) &&
        String(lastMsgSender) !== String(myUserId);

      return {
        id: userId,
        name: contactName,
        type: null,
        message: lastMessage,
        unreadCount: conv.unreadCount || 0,
        avatar,
        lastMessageAt,
        hasCallHistory,
        recentCallType: useCall ? recentCall?.callType || null : null,
        isBirthday: false,
        isCallMessage: !!useCall,
        giftFromThem: !!giftFromThem,
        // Blur sidebar preview only when that inbound msg is locked (first receive stays clear)
        messageLocked: Boolean(
          inboundFromThem && (rawLastMsg?.contentLocked || rawLastMsg?.receivedChatLocked)
        ),
      };
    })
    .filter(Boolean);

  contactsList.sort((a, b) => {
    const dateA = a.lastMessageAt ? new Date(a.lastMessageAt) : new Date(0);
    const dateB = b.lastMessageAt ? new Date(b.lastMessageAt) : new Date(0);
    return dateB - dateA;
  });

  return contactsList;
}

/** Fetch conversations + call requests and map with Profile sidebar rules. */
export async function loadContactsSidebarData({ myUserId, t, client = axios } = {}) {
  const [convRes, callRes, accessRes] = await Promise.all([
    client.get('/api/messages/conversations'),
    client.get('/api/messages/call-requests').catch(() => ({ data: [] })),
    client.get('/api/credits/chat-access').catch(() => ({ data: {} })),
  ]);
  const blurInboundPreviews = Boolean(accessRes.data?.receivedChatLocked);
  return mapConversationsToContacts(convRes.data || [], {
    myUserId,
    t,
    callRequests: callRes.data || [],
    blurInboundPreviews,
  });
}
