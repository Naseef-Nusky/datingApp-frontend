import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useRefillModal } from '../context/RefillModalContext';
import { FaSearch, FaInbox, FaHeart, FaComments, FaBell, FaEnvelope, FaTimes, FaGift, FaBars } from 'react-icons/fa';
import { Heart as LucideHeart, Users, Rose, CheckCircle, Smile } from 'lucide-react';
import ContactsSidebar from './ContactsSidebar';
import axios from 'axios';
import { connectAppSocket } from '../utils/socketServerUrl';
import Logo from './Logo';
import ProfileDropdown from './ProfileDropdown';
import SettingsModal from './SettingsModal';
import QuickPresentsModal from './QuickPresentsModal';
import TodayIAmModal from './TodayIAmModal';
import SearchFilterModal from './SearchFilterModal';
import AboutModal from './AboutModal';
import VerifyIdentityModal from './VerifyIdentityModal';
import PrivacyPolicyModal from './PrivacyPolicyModal';
import RefundPolicyModal from './RefundPolicyModal';
import SafetyPolicyModal from './SafetyPolicyModal';
import TermsOfUseModal from './TermsOfUseModal';
import HelpCenterModal from './HelpCenterModal';
import { useUpgradeModal } from '../context/UpgradeModalContext';
import { useLanguage } from '../context/LanguageContext';
import { hasActiveSubscription } from '../utils/subscription';
import { loadContactsSidebarData } from '../utils/mapConversationsToContacts';
import { markTypingUser, clearTypingUser } from '../utils/typingUsers';
import {
  mapChatRequestFromApi,
  enrichChatRequestsWithProfiles,
  acceptChatRequestAndNavigate,
} from '../utils/chatRequests';
import { isRegistrationRoute } from '../utils/routePaths';
import CreditsOfferButton from './CreditsOfferButton';

const Header = () => {
  const { user } = useAuth();
  const { openRefillModal } = useRefillModal();
  const { openUpgradeModal } = useUpgradeModal();
  const { t, translatePageNow } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const [todayStatus, setTodayStatus] = useState(null);
  const [showContactsModal, setShowContactsModal] = useState(false);
  const [showChatRequestsModal, setShowChatRequestsModal] = useState(false);
  const [showLessChatRequests, setShowLessChatRequests] = useState(false);
  const [showTodayIAmModal, setShowTodayIAmModal] = useState(false);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showPresentsModal, setShowPresentsModal] = useState(false);
  const [presentsReceiverId, setPresentsReceiverId] = useState(null);
  const [presentsReceiverPool, setPresentsReceiverPool] = useState([]);
  const [showAboutModal, setShowAboutModal] = useState(false);
  const [aboutSectionId, setAboutSectionId] = useState(null);
  const [showVerifyIdentityModal, setShowVerifyIdentityModal] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showRefundModal, setShowRefundModal] = useState(false);
  const [showSafetyModal, setShowSafetyModal] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [showHelpCenterModal, setShowHelpCenterModal] = useState(false);
  const [showGuestMenu, setShowGuestMenu] = useState(false);
  const [contacts, setContacts] = useState([]);
  const [chatRequests, setChatRequests] = useState([]);
  const [typingUsers, setTypingUsers] = useState(new Set());
  const typingTimeoutsRef = useRef({});
  const [showChatRequestTeaser, setShowChatRequestTeaser] = useState(false);
  const [chatRequestTeaserProgress, setChatRequestTeaserProgress] = useState(0);
  const [dismissedChatRequestKey, setDismissedChatRequestKey] = useState(null);

  const applySearchFilters = (filters) => {
    if (location.pathname === '/dashboard') {
      window.dispatchEvent(new CustomEvent('applySearchFilters', { detail: filters }));
      setShowSearchModal(false);
      return;
    }

    navigate('/dashboard', {
      state: { applySearchFilters: filters },
    });
    setShowSearchModal(false);
  };
  const socketRef = useRef(null);
  // Popup only for requests that arrive after load (socket). Not for requests already present on refresh.
  const seenRequestKeysRef = useRef(new Set());
  const initialLoadDoneRef = useRef(false);

  const handleSettingsModalOpen = useCallback(() => {
    setTimeout(translatePageNow, 150);
  }, [translatePageNow]);

  useEffect(() => {
    if (user) {
      fetchTodayStatus();
      fetchContacts();
      fetchChatRequests();
    }
  }, [user]);

  // Socket: real-time updates for My Contacts sidebar (new message, gift, contact list change)
  useEffect(() => {
    if (!user?.id) return;
    const socket = connectAppSocket();
    socketRef.current = socket;
    socket.emit('join-room', String(user.id));
    socket.on('new-message', (data) => {
      if (data?.senderId) clearTypingUser(setTypingUsers, typingTimeoutsRef, data.senderId);
      fetchContacts();
    });
    socket.on('contact-update', () => {
      fetchContacts();
      fetchChatRequests();
    });
    socket.on('new-chat-request', () => {
      fetchChatRequests();
    });
    socket.on('user-typing', (data) => {
      if (data.userId && data.userId !== String(user.id)) {
        markTypingUser(setTypingUsers, typingTimeoutsRef, data.userId);
      }
    });
    socket.on('user-stopped-typing', (data) => {
      if (data.userId && data.userId !== String(user.id)) {
        clearTypingUser(setTypingUsers, typingTimeoutsRef, data.userId);
      }
    });
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [user?.id]);

  const fetchContacts = async () => {
    try {
      const contactsList = await loadContactsSidebarData({ myUserId: user?.id, t });
      setContacts(contactsList);
    } catch (error) {
      console.error('Error fetching contacts:', error);
    }
  };

  const fetchChatRequests = async () => {
    try {
      const response = await axios.get('/api/messages/chat-requests');
      if (response.data && Array.isArray(response.data)) {
        const mapped = response.data.map((r) =>
          mapChatRequestFromApi(r, t('sidebar.newMessage'))
        );
        const requests = (await enrichChatRequestsWithProfiles(mapped)).filter(
          (r) => r.senderId
        );
        setChatRequests(requests);
      }
    } catch (error) {
      console.error('Error fetching chat requests:', error);
    }
  };

  const acceptChatRequestAndOpenChat = (request) =>
    acceptChatRequestAndNavigate(request, {
      navigate,
      fetchChatRequests,
      fetchContacts,
    });

  const fetchTodayStatus = async () => {
    try {
      const apiUrl = getSocketServerUrl();
      const base = apiUrl ? apiUrl.replace(/\/$/, '') : '';
      const response = await axios.get(base ? `${base}/api/user/status` : '/api/user/status');
      setTodayStatus(response.data.status ?? null);
    } catch (error) {
      if (error.response?.status !== 404) {
        console.error('Fetch status error:', error);
      }
      setTodayStatus(null);
    }
  };

  // Listen for status updates (when user changes status)
  useEffect(() => {
    const handleStatusUpdate = () => {
      fetchTodayStatus();
    };
    window.addEventListener('statusUpdated', handleStatusUpdate);
    return () => window.removeEventListener('statusUpdated', handleStatusUpdate);
  }, []);

  // Listen for "learn more" from badge popups – open About modal and scroll to section
  useEffect(() => {
    const handleOpenAbout = (e) => {
      const sectionId = e.detail?.sectionId;
      setAboutSectionId(sectionId || null);
      setShowAboutModal(true);
    };
    window.addEventListener('openAboutWithSection', handleOpenAbout);
    return () => window.removeEventListener('openAboutWithSection', handleOpenAbout);
  }, []);

  // Open Privacy Policy modal when visiting /privacy or when event is dispatched
  useEffect(() => {
    if (location.pathname === '/privacy') setShowPrivacyModal(true);
  }, [location.pathname]);
  useEffect(() => {
    const handleOpenPrivacy = () => setShowPrivacyModal(true);
    window.addEventListener('openPrivacyPolicy', handleOpenPrivacy);
    return () => window.removeEventListener('openPrivacyPolicy', handleOpenPrivacy);
  }, []);
  useEffect(() => {
    if (location.pathname === '/refund') setShowRefundModal(true);
  }, [location.pathname]);
  useEffect(() => {
    const handleOpenRefund = () => setShowRefundModal(true);
    window.addEventListener('openRefundPolicy', handleOpenRefund);
    return () => window.removeEventListener('openRefundPolicy', handleOpenRefund);
  }, []);
  useEffect(() => {
    if (location.pathname === '/safety') setShowSafetyModal(true);
  }, [location.pathname]);
  useEffect(() => {
    const handleOpenSafety = () => setShowSafetyModal(true);
    window.addEventListener('openSafetyPolicy', handleOpenSafety);
    return () => window.removeEventListener('openSafetyPolicy', handleOpenSafety);
  }, []);
  useEffect(() => {
    if (location.pathname === '/terms') setShowTermsModal(true);
  }, [location.pathname]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const shouldOpenQuickPresents = params.get('openQuickPresents') === '1';
    const presentReceiverId = params.get('presentReceiverId');

    if (!shouldOpenQuickPresents || !presentReceiverId) return;

    setPresentsReceiverId(String(presentReceiverId));
    setShowPresentsModal(true);

    navigate(location.pathname, { replace: true, state: location.state || {} });
  }, [location.search, location.pathname, location.state, navigate]);
  useEffect(() => {
    const handleOpenTerms = () => setShowTermsModal(true);
    window.addEventListener('openTermsOfUse', handleOpenTerms);
    return () => window.removeEventListener('openTermsOfUse', handleOpenTerms);
  }, []);

  useEffect(() => {
    const handleOpenVerify = () => setShowVerifyIdentityModal(true);
    window.addEventListener('openVerifyIdentityModal', handleOpenVerify);
    return () => window.removeEventListener('openVerifyIdentityModal', handleOpenVerify);
  }, []);

  const getStatusLabel = (status) => {
    const statusMap = {
      serious: 'SERIOUS',
      penpal: 'PEN PAL',
      romantic: 'ROMANTIC',
      flirty: 'FLIRTY',
      naughty: 'NAUGHTY',
    };
    return statusMap[status] || 'TODAY I AM';
  };

  const getStatusIconComponent = (status) => {
    const iconMap = {
      serious: CheckCircle,
      penpal: Users,
      romantic: Rose,
      flirty: LucideHeart,
      naughty: Smile,
    };
    return iconMap[status] || null;
  };

  const handleOpenPresents = async () => {
    const match = location.pathname.match(/^\/profile\/([^/]+)$/);
    if (match && match[1] !== 'me') {
      setPresentsReceiverId(match[1]);
      setPresentsReceiverPool([String(match[1])]);
      setShowPresentsModal(true);
      return;
    }

    // From non-profile pages, use recent contacted people (max 3).
    try {
      const convRes = await axios.get('/api/messages/conversations');
      const convIds = Array.isArray(convRes.data)
        ? convRes.data.map((c) => c?.userId).filter(Boolean).map(String)
        : [];
      const receiverPool = Array.from(new Set(convIds)).slice(0, 3);
      if (receiverPool.length > 0) {
        setPresentsReceiverId(String(receiverPool[0]));
        setPresentsReceiverPool(receiverPool.map(String));
        setShowPresentsModal(true);
        return;
      }
      alert('No contacted people found yet.');
    } catch {
      alert('No contacted people found yet.');
    }
  };

  const latestPendingChatRequest =
    [...chatRequests]
      .filter((r) => !r.status || r.status === 'pending')
      .sort((a, b) => {
        const da = a.createdAt ? new Date(a.createdAt) : new Date(0);
        const db = b.createdAt ? new Date(b.createdAt) : new Date(0);
        return db - da;
      })[0] || null;

  const latestPendingChatRequestKey = latestPendingChatRequest
    ? `${latestPendingChatRequest.id}-${latestPendingChatRequest.updatedAt || latestPendingChatRequest.createdAt || ''}-${latestPendingChatRequest.message || ''}`
    : null;

  // Mark all pending requests present on first load so we never show popup for them on refresh
  useEffect(() => {
    if (!user?.id || chatRequests.length === 0) return;
    if (initialLoadDoneRef.current) return;
    initialLoadDoneRef.current = true;
    const pending = chatRequests.filter((r) => !r.status || r.status === 'pending');
    pending.forEach((r) => {
      const key = `${r.id}-${r.updatedAt || r.createdAt || ''}-${r.message || ''}`;
      seenRequestKeysRef.current.add(key);
    });
  }, [user?.id, chatRequests]);

  // Show popup only for requests that arrived after load (socket), not on refresh
  useEffect(() => {
    const requestKey = latestPendingChatRequestKey;
    if (!requestKey) {
      setShowChatRequestTeaser(false);
      setChatRequestTeaserProgress(0);
      return;
    }
    if (seenRequestKeysRef.current.has(requestKey)) {
      setShowChatRequestTeaser(false);
      return;
    }
    if (dismissedChatRequestKey === requestKey) {
      setShowChatRequestTeaser(false);
      return;
    }

    seenRequestKeysRef.current.add(requestKey);
    setShowChatRequestTeaser(true);
    setChatRequestTeaserProgress(0);

    const durationMs = 9000;
    const tickMs = 100;
    const step = (100 * tickMs) / durationMs;
    const timer = setInterval(() => {
      setChatRequestTeaserProgress((prev) => {
        const next = prev + step;
        if (next >= 100) {
          clearInterval(timer);
          setShowChatRequestTeaser(false);
          setDismissedChatRequestKey(requestKey);
          return 100;
        }
        return next;
      });
    }, tickMs);

    return () => clearInterval(timer);
  }, [latestPendingChatRequestKey, dismissedChatRequestKey]);

  const handleRefillOrUpgrade = () => {
    if (hasActiveSubscription(user)) {
      openRefillModal();
    } else {
      openUpgradeModal();
    }
  };

  const onRegistrationWizard = isRegistrationRoute(location.pathname);

  useEffect(() => {
    const showBottomNav = Boolean(user) && !onRegistrationWizard;
    if (!showBottomNav) return undefined;
    document.body.classList.add('has-mobile-bottom-nav');
    return () => document.body.classList.remove('has-mobile-bottom-nav');
  }, [user, onRegistrationWizard]);

  if (user && onRegistrationWizard) {
    return (
      <header className="bg-nex-blue shadow-md sticky top-0 z-50 pt-[env(safe-area-inset-top,0px)]">
        <div className="container mx-auto px-4 py-2 sm:py-3 flex justify-center">
          <Logo />
        </div>
      </header>
    );
  }

  const inboxActive = location.pathname.startsWith('/inbox');
  const profileActive = location.pathname.startsWith('/profile/me');
  const unreadContacts = contacts.filter((c) => c.unreadCount > 0).length;
  const tabClass = (active) =>
    `flex items-center justify-center min-w-0 px-1 h-full transition ${
      active ? 'text-[#E97672]' : 'text-white/85'
    }`;

  return (
    <>
    <header className="bg-nex-blue shadow-md sticky top-0 z-50 overflow-x-clip pt-[env(safe-area-inset-top,0px)]">
      <div className="w-full px-[max(0.5rem,env(safe-area-inset-left,0px))] pr-[max(0.5rem,env(safe-area-inset-right,0px))] sm:px-4 py-2 sm:py-3">
        <div className="flex items-center justify-between gap-1 sm:gap-2 min-w-0">
          {/* Logo - Hidden on mobile, show on larger screens */}
          <Link to="/dashboard" className="hidden sm:block shrink-0">
            <Logo />
          </Link>

          {/* Mobile Logo - Smaller version */}
          <Link to="/dashboard" className="sm:hidden shrink min-w-0">
            <Logo className="h-8 w-auto max-w-[4.75rem] object-contain" />
          </Link>

          {/* Navigation */}
          {user && (
            <nav className="flex min-w-0 flex-1 items-center justify-end space-x-2 sm:space-x-4 lg:space-x-6">
              {/* Desktop Navigation */}
              <div className="hidden lg:flex items-center space-x-6">
                <div className="relative">
                  <button
                    onClick={() => setShowTodayIAmModal(!showTodayIAmModal)}
                    className="flex items-center space-x-1 text-white hover:text-nex-orange transition"
                  >
                    {(() => {
                      const StatusIcon = getStatusIconComponent(todayStatus);
                      return (
                        StatusIcon && (
                          <StatusIcon className="w-4 h-4 mr-1" />
                        )
                      );
                    })()}
                    <span>{getStatusLabel(todayStatus)}</span>
                    <span className="text-xs">?</span>
                  </button>
                  
                  {/* Today I Am Dropdown */}
                  <TodayIAmModal
                    isOpen={showTodayIAmModal}
                    onClose={() => setShowTodayIAmModal(false)}
                    currentStatus={todayStatus}
                    onStatusUpdate={(status) => {
                      setTodayStatus(status);
                      fetchTodayStatus();
                      setShowTodayIAmModal(false);
                    }}
                  />
                </div>
                <div className="relative">
                  <button
                    onClick={() => setShowSearchModal(!showSearchModal)}
                    className="text-white hover:text-nex-orange transition"
                  >
                    {t('nav.search')}
                  </button>
                  
                  {/* Search Dropdown */}
                  <SearchFilterModal
                    isOpen={showSearchModal}
                    onClose={() => setShowSearchModal(false)}
                    onApplyFilters={applySearchFilters}
                  />
                </div>
                <Link
                  to="/inbox"
                  className="relative text-white hover:text-nex-orange transition"
                >
                  {t('nav.inbox')}
                  <span className="absolute -top-1 -right-1 w-2 h-2 bg-nex-pink rounded-full"></span>
                </Link>
                {/* Upgrade / Refill button (hidden for streamers/talents) */}
                {!(user.userType === 'streamer' || user.userType === 'talent') && (
                  <CreditsOfferButton
                    onClick={handleRefillOrUpgrade}
                    fallbackLabel={hasActiveSubscription(user) ? t('common.refillAccount') : t('common.upgradeAccount')}
                  />
                )}
              </div>

              {/* Mobile header: alerts and offer stay at the top */}
              <div className="flex lg:hidden min-w-0 items-center gap-0.5 sm:gap-2">
                <button
                  onClick={() => {
                    fetchChatRequests();
                    setShowChatRequestsModal(true);
                  }}
                  className="relative shrink-0 text-white hover:text-nex-orange transition p-1 sm:p-2"
                  aria-label={t('nav.chatRequests')}
                >
                  <FaBell className="text-base sm:text-xl" />
                  {chatRequests.length > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 w-5 h-4 bg-red-500 text-white text-[10px] rounded-full flex items-center justify-center font-bold px-1">
                      {chatRequests.length > 9 ? '9+' : chatRequests.length}
                    </span>
                  )}
                </button>

                {!(user.userType === 'streamer' || user.userType === 'talent') && (
                  <CreditsOfferButton
                    compact
                    onClick={handleRefillOrUpgrade}
                    fallbackLabel={hasActiveSubscription(user) ? t('common.refillAccount') : t('common.upgradeAccount')}
                  />
                )}
              </div>

              {/* Desktop Profile Dropdown */}
              <div className="hidden lg:block">
                <ProfileDropdown
                  onOpenSettings={() => setShowSettingsModal(true)}
                  onOpenPresents={handleOpenPresents}
                  onOpenAbout={() => setShowAboutModal(true)}
                  onOpenHelp={() => setShowHelpCenterModal(true)}
                />
              </div>
            </nav>
          )}

          {!user && (
            <nav className="flex items-center">
              {/* Mobile: hamburger menu */}
              <button
                type="button"
                onClick={() => setShowGuestMenu(true)}
                className="sm:hidden text-white hover:text-nex-orange transition p-1.5"
                aria-label="Open menu"
              >
                <FaBars className="text-2xl" />
              </button>

              {/* Desktop: inline links */}
              <div className="hidden sm:flex items-center space-x-4">
                <Link to="/login" className="text-white hover:text-nex-orange transition">
                  {t('home.login')}
                </Link>
                <Link
                  to="/register"
                  className="bg-gradient-nex text-white px-4 py-2 rounded hover:opacity-90 transition"
                >
                  {t('home.getStarted')}
                </Link>
              </div>
            </nav>
          )}
        </div>
      </div>

      {/* Global floating chat-request teaser (works anywhere in site) */}
      {latestPendingChatRequest &&
        showChatRequestTeaser &&
        latestPendingChatRequestKey !== dismissedChatRequestKey && (
          <div className="fixed bottom-[calc(1rem+var(--mobile-bottom-nav,0px))] lg:bottom-4 left-1/2 -translate-x-1/2 z-[60] px-2 sm:px-0 pointer-events-none">
            <div className="w-[275px] sm:w-[300px] rounded-xl shadow-2xl overflow-hidden border border-gray-200 pointer-events-auto bg-white">
              <div className="h-60 sm:h-72 w-full overflow-hidden relative">
                {latestPendingChatRequest.avatar ? (
                  <img
                    src={latestPendingChatRequest.avatar}
                    alt={latestPendingChatRequest.name || 'Chat request'}
                    className="w-full h-full object-cover object-center"
                    onError={(e) => {
                      e.target.style.display = 'none';
                    }}
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-gray-300 to-gray-500" />
                )}
                <button
                  type="button"
                  onClick={() => {
                    setShowChatRequestTeaser(false);
                    setDismissedChatRequestKey(latestPendingChatRequestKey);
                  }}
                  className="absolute top-2 right-2 z-30 w-7 h-7 rounded-full bg-white/90 hover:bg-white text-gray-600 hover:text-gray-800 flex items-center justify-center shadow"
                  title="Remove"
                >
                  <FaTimes className="text-xs" />
                </button>
                <div className="absolute inset-0 z-10 bg-gradient-to-t from-black/30 via-black/15 to-transparent" />
                <div className="absolute left-3 right-3 bottom-12 z-20 text-white">
                  <div className="flex items-center gap-2 mb-1">
                    <h4 className="font-bold text-2xl leading-none">
                      {latestPendingChatRequest.name}
                      {latestPendingChatRequest.age ? `, ${latestPendingChatRequest.age}` : ''}
                    </h4>
                    <span className="w-3 h-3 rounded-full bg-teal-400 animate-pulse inline-block" />
                  </div>
                  <p className="text-sm opacity-95 line-clamp-1">
                    {latestPendingChatRequest.message}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => acceptChatRequestAndOpenChat(latestPendingChatRequest)}
                  className="absolute bottom-0 left-0 right-0 bg-teal-600 hover:bg-teal-700 text-white font-semibold py-3 text-sm transition flex items-center justify-center gap-2 overflow-hidden"
                >
                  <span
                    className="absolute inset-y-0 left-0 bg-teal-700 transition-[width] duration-100 linear"
                    style={{ width: `${chatRequestTeaserProgress}%` }}
                  />
                  <span className="relative z-10 flex items-center justify-center gap-2">
                    <FaComments className="text-sm" />
                    <span>REPLY</span>
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

      {/* Contacts sidebar modal - My Contacts + Chat Requests (same as page sidebars) */}
      {(showContactsModal || showChatRequestsModal) && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4"
          onClick={() => {
            setShowContactsModal(false);
            setShowChatRequestsModal(false);
          }}
        >
          <div
            className="bg-white rounded-lg shadow-xl w-full max-w-md max-h-[calc(85*var(--vh))] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-gray-200 flex items-center justify-between flex-shrink-0">
              <h2 className="text-xl font-semibold text-gray-800">{t('common.contacts')}</h2>
              <button
                type="button"
                onClick={() => {
                  setShowContactsModal(false);
                  setShowChatRequestsModal(false);
                }}
                className="text-gray-600 hover:text-gray-800"
              >
                <FaTimes />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto min-h-0">
              <ContactsSidebar
                contacts={contacts}
                chatRequests={chatRequests}
                typingUsers={typingUsers}
                onContactClick={(contact) => {
                  if (contact.id) {
                    navigate(`/profile/${contact.id}`, { state: { openChat: true } });
                    setShowContactsModal(false);
                    setShowChatRequestsModal(false);
                  }
                }}
                onAcceptChatRequest={(request) => {
                  setShowContactsModal(false);
                  setShowChatRequestsModal(false);
                  acceptChatRequestAndOpenChat(request);
                }}
                showLessChatRequests={showLessChatRequests}
                onToggleShowMoreChatRequests={() => setShowLessChatRequests(!showLessChatRequests)}
                contactsMaxHeight="max-h-64"
                chatRequestsMaxHeight="max-h-80"
                chatRequestLimit={5}
                compact
              />
            </div>
          </div>
        </div>
      )}

      <SettingsModal
        isOpen={showSettingsModal}
        onClose={() => setShowSettingsModal(false)}
        onOpen={handleSettingsModalOpen}
      />

      <QuickPresentsModal
        isOpen={showPresentsModal}
        onClose={() => {
          setShowPresentsModal(false);
          setPresentsReceiverPool([]);
        }}
        receiverId={presentsReceiverId}
        receiverPool={presentsReceiverPool}
      />

      <AboutModal
        isOpen={showAboutModal}
        onClose={() => { setShowAboutModal(false); setAboutSectionId(null); }}
        initialSectionId={aboutSectionId}
      />

      <VerifyIdentityModal
        isOpen={showVerifyIdentityModal}
        onClose={() => setShowVerifyIdentityModal(false)}
      />

      <PrivacyPolicyModal
        isOpen={showPrivacyModal}
        onClose={() => {
          setShowPrivacyModal(false);
          if (location.pathname === '/privacy') navigate('/');
        }}
      />

      <RefundPolicyModal
        isOpen={showRefundModal}
        onClose={() => {
          setShowRefundModal(false);
          if (location.pathname === '/refund') navigate('/');
        }}
      />

      <SafetyPolicyModal
        isOpen={showSafetyModal}
        onClose={() => {
          setShowSafetyModal(false);
          if (location.pathname === '/safety') navigate('/');
        }}
      />

      <HelpCenterModal
        isOpen={showHelpCenterModal}
        onClose={() => {
          setShowHelpCenterModal(false);
          if (location.pathname === '/help') navigate('/');
        }}
      />

      {/* Guest mobile full-screen menu */}
      {!user && showGuestMenu && (
        <div className="fixed inset-0 z-[120] bg-black/90 text-white flex flex-col px-6 py-6">
          <div className="flex items-center justify-between mb-8">
            <Logo />
            <button
              type="button"
              onClick={() => setShowGuestMenu(false)}
              className="p-2 text-gray-300 hover:text-white"
              aria-label="Close menu"
            >
              <FaTimes className="text-2xl" />
            </button>
          </div>

          <div className="space-y-3">
            <button
              type="button"
              onClick={() => {
                setShowGuestMenu(false);
                navigate('/login');
              }}
              className="w-full rounded-lg bg-[#2b2b2b] text-white py-3 text-center text-sm font-semibold hover:bg-[#3a3a3a] transition"
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => {
                setShowGuestMenu(false);
                navigate('/online-dating-advice');
              }}
              className="w-full rounded-lg bg-[#2b2b2b] text-white py-3 text-center text-sm font-semibold hover:bg-[#3a3a3a] transition"
            >
              Online Dating Advice
            </button>
            <button
              type="button"
              onClick={() => {
                setShowGuestMenu(false);
                navigate('/online-dating-singles');
              }}
              className="w-full rounded-lg bg-[#2b2b2b] text-white py-3 text-center text-sm font-semibold hover:bg-[#3a3a3a] transition"
            >
              Singles Online
            </button>
            <button
              type="button"
              onClick={() => {
                setShowGuestMenu(false);
                navigate('/about');
              }}
              className="w-full rounded-lg bg-[#2b2b2b] text-white py-3 text-center text-sm font-semibold hover:bg-[#3a3a3a] transition"
            >
              About
            </button>
          </div>
        </div>
      )}

      <TermsOfUseModal
        isOpen={showTermsModal}
        onClose={() => {
          setShowTermsModal(false);
          if (location.pathname === '/terms') navigate('/');
        }}
      />

    </header>

      {user && (
        <nav
          className="lg:hidden fixed bottom-0 inset-x-0 z-[45] bg-nex-blue border-t border-white/10 pb-[env(safe-area-inset-bottom,0px)]"
          aria-label="Mobile navigation"
        >
          <div className="grid grid-cols-4 h-14 px-[max(0.25rem,env(safe-area-inset-left,0px))] pr-[max(0.25rem,env(safe-area-inset-right,0px))]">
            <button
              type="button"
              onClick={() => setShowSearchModal((open) => !open)}
              className={tabClass(showSearchModal)}
              aria-label={t('nav.search')}
            >
              <FaSearch className="text-xl" />
            </button>

            <button
              type="button"
              onClick={() => {
                fetchContacts();
                setShowContactsModal(true);
              }}
              className={`relative ${tabClass(showContactsModal)}`}
              aria-label={t('nav.messages')}
            >
              <span className="relative">
                <FaComments className="text-xl" />
                {unreadContacts > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[1rem] h-4 px-1 bg-red-500 text-white text-[10px] rounded-full flex items-center justify-center font-bold">
                    {unreadContacts > 9 ? '9+' : unreadContacts}
                  </span>
                )}
              </span>
            </button>

            <Link
              to="/inbox"
              className={`relative ${tabClass(inboxActive)}`}
              aria-label={t('nav.inbox')}
            >
              <span className="relative">
                <FaEnvelope className="text-xl" />
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-red-500 rounded-full" />
              </span>
            </Link>

            <div className={`relative ${tabClass(profileActive)}`}>
              <ProfileDropdown
                compact
                fullScreen
                onOpenSettings={() => setShowSettingsModal(true)}
                onOpenPresents={handleOpenPresents}
                onOpenAbout={() => setShowAboutModal(true)}
                onOpenHelp={() => setShowHelpCenterModal(true)}
              />
            </div>
          </div>
          <SearchFilterModal
            isOpen={showSearchModal}
            onClose={() => setShowSearchModal(false)}
            onApplyFilters={applySearchFilters}
          />
        </nav>
      )}
    </>
  );
};

export default Header;

