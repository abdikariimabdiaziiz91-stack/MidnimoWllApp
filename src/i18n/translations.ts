import { Language } from '../types/app';

export interface TranslationDictionary {
  brandName: string;
  languageLabel: string;
  somali: string;
  english: string;
  themeDark: string;
  themeLight: string;
  nav: {
    features: string;
    communication: string;
    security: string;
    readiness: string;
    signIn: string;
    createAccount: string;
    dashboard: string;
    chats: string;
    contacts: string;
    savedMessages: string;
    messages: string;
    calls: string;
    groups: string;
    channels: string;
    meetings: string;
    friends: string;
    friendRequests: string;
    notifications: string;
    profile: string;
    privacy: string;
    settings: string;
    admin: string;
    more: string;
    backToLanding: string;
    openWorkspace: string;
  };
  landing: {
    heroEyebrow: string;
    heroTitle: string;
    heroSubtitle: string;
    heroPrimaryCta: string;
    heroSecondaryCta: string;
    heroImageAlt: string;
    communityImageAlt: string;
    pillarsHeading: string;
    pillarsSubheading: string;
    pillars: {
      index: string;
      title: string;
      description: string;
      meta: string;
    }[];
    showcaseHeading: string;
    showcaseBody: string;
    showcasePoints: string[];
    securityHeading: string;
    securityBody: string;
    securityItems: {
      title: string;
      detail: string;
    }[];
    readinessHeading: string;
    readinessSubheading: string;
    footerTagline: string;
    footerCopyright: string;
  };
  capabilities: {
    serverLabel: string;
    firebaseLabel: string;
    storageLabel: string;
    livekitLabel: string;
    geminiLabel: string;
    ready: string;
    needsConfig: string;
    checking: string;
    error: string;
    retry: string;
  };
  states: {
    loading: string;
    emptyTitle: string;
    emptyBody: string;
    errorTitle: string;
    errorBody: string;
    successTitle: string;
    stageNoticeTitle: string;
    stageNoticeBody: string;
    firebaseRequiredTitle: string;
    firebaseRequiredBody: string;
    livekitRequiredBody: string;
  };
  auth: {
    loginTitle: string;
    loginSubtitle: string;
    registerTitle: string;
    registerSubtitle: string;
    forgotTitle: string;
    forgotSubtitle: string;
    fullName: string;
    username: string;
    email: string;
    phone: string;
    country: string;
    password: string;
    confirmPassword: string;
    submitLogin: string;
    submitRegister: string;
    submitReset: string;
    noAccount: string;
    haveAccount: string;
    forgotLink: string;
    backToLogin: string;
    authPendingStage: string;
  };
  pages: {
    dashboard: { title: string; subtitle: string; quickLinks: string };
    profile: { title: string; subtitle: string };
    friends: { title: string; subtitle: string };
    friendRequests: { title: string; subtitle: string };
    messages: { title: string; subtitle: string };
    calls: { title: string; subtitle: string };
    groups: { title: string; subtitle: string };
    channels: { title: string; subtitle: string };
    meetings: { title: string; subtitle: string };
    notifications: { title: string; subtitle: string };
    privacy: { title: string; subtitle: string };
    settings: { title: string; subtitle: string };
    admin: { title: string; subtitle: string };
  };
  messenger: {
    all: string;
    unread: string;
    archived: string;
    searchPlaceholder: string;
    searchContactsPlaceholder: string;
    searchInChat: string;
    savedSubtitle: string;
    savedEmptyTitle: string;
    savedEmptyBody: string;
    selectChatTitle: string;
    selectChatBody: string;
    contactInfo: string;
    online: string;
    offline: string;
    lastSeen: string;
    privacyHidden: string;
    typing: string;
    edited: string;
    deleted: string;
    noMessages: string;
    writeMessage: string;
    writeSavedNote: string;
    reply: string;
    edit: string;
    deleteMsg: string;
    reportMsg: string;
    pin: string;
    unpin: string;
    archive: string;
    unarchive: string;
    audioCall: string;
    videoCall: string;
    blockUser: string;
    reportUser: string;
    removeFriend: string;
    startChat: string;
    noResults: string;
    bioLabel: string;
    countryLabel: string;
    languageLabel: string;
    statusLabel: string;
    livekitNote: string;
  };
}

export const translations: Record<Language, TranslationDictionary> = {
  so: {
    brandName: 'MidnimoWllApp',
    languageLabel: 'Luuqadda',
    somali: 'Soomaali',
    english: 'English',
    themeDark: 'Madow',
    themeLight: 'Iftiin',
    nav: {
      features: 'Astaamaha',
      communication: 'Isgaarsiinta',
      security: 'Amniga',
      readiness: 'Diyaargarowga',
      signIn: 'Soo gal',
      createAccount: 'Fur Akoon',
      dashboard: 'Xarunta',
      chats: 'Sheekooyinka',
      contacts: 'Xiriirrada',
      savedMessages: 'Fariimaha Kaydsan',
      messages: 'Fariimaha',
      calls: 'Wicitaanada',
      groups: 'Kooxaha',
      channels: 'Kanaalada',
      meetings: 'Shirarka',
      friends: 'Asxaabta',
      friendRequests: 'Codsiyada',
      notifications: 'Ogeysiisyada',
      profile: 'Astaan-qofeed',
      privacy: 'Asturnaanta',
      settings: 'Dejinta',
      admin: 'Maamulka Sare',
      more: 'Kale',
      backToLanding: 'Bogga Hore',
      openWorkspace: 'Gudaha u gal',
    },
    landing: {
      heroEyebrow: 'Madal Isgaarsiineed oo Soomaali-Hore ah · Caalami ah',
      heroTitle: 'Ku xirnow qoyska, asxaabta, iyo bulshada adduunka meel kasta oo aad joogto.',
      heroSubtitle:
        'MidnimoWllApp waxay mideysaa fariimaha gaarka ah, codadka, wicitaanada maqalka iyo muuqaalka, kooxaha, kanaalada, iyo shirarka online-ka ah iyadoo leh asturnaan adag.',
      heroPrimaryCta: 'Abuur Akoonkaaga',
      heroSecondaryCta: 'Eeg Xarunta App-ka',
      heroImageAlt: 'Xirfadlayaal Soomaaliyeed oo ku wada shaqeynaya qol casri ah oo leh aragti badda ah',
      communityImageAlt: 'Koox dhalinyaro iyo injineero Soomaaliyeed ah oo ku jira shir muuqaal ah',
      pillarsHeading: 'Isgaarsiin dhab ah oo loo dhisay bulshada casriga ah',
      pillarsSubheading:
        'Dhammaan adeegyada waaweyn ee xiriirka waxay ku jiraan hal goob oo nadiif ah, degdeg ah, oo u diyaarsan taleefanka iyo kombiyuutarka.',
      pillars: [
        {
          index: '01',
          title: 'Fariimo Gaar ah & Codad Degdeg ah',
          description:
            'Dir qoraal, sawirro, dukumeentiyo, iyo fariimo cod ah oo leh calaamadaha dirista, gaarsiinta, iyo akhriska waqtiga dhabta ah.',
          meta: 'Waqtiga dhabta ah · Kayd ammaan ah',
        },
        {
          index: '02',
          title: 'Wicitaano & Shirar ilaa 100 Qof',
          description:
            'Wicitaano maqal iyo muuqaal ah oo ku dhisan LiveKit, qolka sugitaanka, wadaagga shaashadda, iyo maamulka marti-geliyaha.',
          meta: 'Maqal iyo Muuqaal HD · LiveKit',
        },
        {
          index: '03',
          title: 'Kooxo & Kanaalo Bulsho',
          description:
            'Abuur kooxo wada-sheekeysi oo leh maamulayaal iyo ogolaansho cad, iyo kanaalo lagu wadaago wararka rasmiga ah.',
          meta: 'Maamul cad · Wadaagis degdeg ah',
        },
        {
          index: '04',
          title: 'Asturnaan Buuxda & Xakamayn',
          description:
            'Adiga ayaa go’aaminaya cidda arki karta xaaladdaada online-ka, markii u dambeysay, cidda ku soo wici karta, iyo cidda kugu dari karta kooxaha.',
          meta: 'Xakamayn qofeed · Xeerar adag',
        },
      ],
      showcaseHeading: 'Lagu habeeyay taleefanka, tablet-ka, iyo desktop-ka',
      showcaseBody:
        'MidnimoWllApp waxay u shaqeysaa si siman Android, iPhone, iyo kombiyuutarka iyadoo leh qaabeyn madow oo indhaha u roon iyo iftiin nadiif ah.',
      showcasePoints: [
        'Luuqadda Soomaaliga oo ah tan aasaasiga ah, iyadoo Ingiriis si fudud loogu beddelan karo.',
        'Xiriir asxaab ku dhisan oggolaansho labada dhinac ah, xannibaad, iyo ka warbixin xadgudub.',
        'Kormeere amni oo AI ah oo calaamadiya spam-ka iyo khiyaanada fagaaraha iyada oo aan la daalacan fariimaha gaarka ah.',
      ],
      securityHeading: 'Amni iyo Daacadnimo Farsamo',
      securityBody:
        'Qeyb kasta oo xasaasi ah waxay ku xiran tahay adeegyo dhab ah iyo xaqiijin server-ka ah. Ma jiraan wax been-abuur ah ama furayaal qarsoodi ah oo ku jira browser-ka.',
      securityItems: [
        {
          title: 'Ilaalinta Fariimaha Gaarka ah',
          detail: 'Maamulayaashu ma akhrin karaan wada-sheekeysiga gaarka ah; waxaa la eegaa oo kaliya waxa si rasmi ah looga soo cawdo.',
        },
        {
          title: 'Maamulka Sare ee Xaddidan',
          detail: 'Kaliya milkiilaha rasmiga ah ee la xaqiijiyay ayaa leh awoodda Super Admin; isticmaalayaasha caadiga ahi isma dalacsiin karaan.',
        },
        {
          title: 'Kaaliyaha Amniga AI',
          detail: 'Waxaa loo isticmaalaa oo kaliya in lagu calaamadiyo spam-ka iyo dhaqdhaqaaqa shakiga leh si bani’aadamku dib ugu eego.',
        },
      ],
      readinessHeading: 'Xaaladda Adeegyada Nidaamka',
      readinessSubheading:
        'Tani waxay si daacad ah u muujinaysaa adeegyada hadda ku xiran server-ka iyo kuwa u baahan dejin dibadda ah.',
      footerTagline: 'MidnimoWllApp — Isgaarsiin mideysan oo ammaan ah.',
      footerCopyright: '© 2026 MidnimoWllApp. Dhammaan xuquuqdu way dhowran tahay.',
    },
    capabilities: {
      serverLabel: 'Server-ka Express & API',
      firebaseLabel: 'Firebase Auth & Firestore',
      storageLabel: 'Firebase Storage (Faylasha & Codka)',
      livekitLabel: 'LiveKit (Wicitaanada & Shirarka)',
      geminiLabel: 'Gemini AI (Kaaliyaha Amniga)',
      ready: 'Waa diyaar',
      needsConfig: 'Wuxuu sugayaa dejin',
      checking: 'Waa la hubinayaa...',
      error: 'Lama hubin karin xaaladda server-ka.',
      retry: 'Isku day mar kale',
    },
    states: {
      loading: 'Waxaa la soo rarayaa xogta...',
      emptyTitle: 'Weli wax xog ah lama helin',
      emptyBody: 'Marka xogtu diyaar noqoto ama aad ku darto wax cusub, halkan ayay ka soo muuqan doontaa.',
      errorTitle: 'Khalad ayaa dhacay',
      errorBody: 'Codsigii lama dhammaystirin. Fadlan hubi xiriirkaaga oo isku day mar kale.',
      successTitle: 'Guul',
      stageNoticeTitle: 'Marxaladda 1: Qaab-dhismeedka & Naqshadda',
      stageNoticeBody:
        'Boggan wuxuu qayb ka yahay qaab-dhismeedka rasmiga ah ee MidnimoWllApp. Howlgallada kaydka iyo aqoonsiga waxaa la xiriirin doonaa marxaladda xigta marka Firebase la diyaariyo.',
      firebaseRequiredTitle: 'Dejinta Firebase ayaa loo baahan yahay',
      firebaseRequiredBody:
        'Si diiwaangelinta, gelitaanka, asxaabta, iyo fariimaha waqtiga dhabta ah u shaqeeyaan, fadlan oggolow dejinta Firebase.',
      livekitRequiredBody:
        'Wicitaanada maqalka/muuqaalka iyo shirarka waxay u baahan yihiin LIVEKIT_URL, LIVEKIT_API_KEY, iyo LIVEKIT_API_SECRET oo ku jira deegaanka server-ka.',
    },
    auth: {
      loginTitle: 'Ku soo gal MidnimoWllApp',
      loginSubtitle: 'Geli iimaylkaaga iyo eraygaaga sirta ah si aad u sii waddo.',
      registerTitle: 'Abuur Akoon Cusub',
      registerSubtitle: 'Buuxi macluumaadkaaga saxda ah si aad ugu biirto MidnimoWllApp.',
      forgotTitle: 'Dib u deji Erayga Sirta ah',
      forgotSubtitle: 'Geli iimaylkaaga si aan kuugu dirno xiriirka dib-u-dejinta.',
      fullName: 'Magaca buuxa',
      username: 'Magaca isticmaalaha (@username)',
      email: 'Cinwaanka Iimaylka',
      phone: 'Lambarka Telefoonka (oo leh koodhka dalka)',
      country: 'Dalka',
      password: 'Erayga sirta ah',
      confirmPassword: 'Xaqiiji erayga sirta ah',
      submitLogin: 'Soo gal',
      submitRegister: 'Abuur Akoon',
      submitReset: 'Dir Xiriirka Dib-u-dejinta',
      noAccount: 'Akoon ma lihid?',
      haveAccount: 'Horey ma u lahayd akoon?',
      forgotLink: 'Erayga sirta ah ma ilowday?',
      backToLogin: 'Ku noqo bogga gelitaanka',
      authPendingStage:
        'Foomka aqoonsiga waa la habeeyay. Xaqiijinta dhabta ah ee Firebase Auth waxay hawlgalaysaa isla marka Firebase la ansixiyo (Marxaladda 2).',
    },
    pages: {
      dashboard: {
        title: 'Xarunta Guud',
        subtitle: 'Dulmar guud oo ku saabsan dhaqdhaqaaqaaga iyo adeegyada MidnimoWllApp.',
        quickLinks: 'Meelaha Muhiimka ah',
      },
      profile: {
        title: 'Astaan-qofeedka',
        subtitle: 'Muuqaalkaaga, taariikhdaada kooban, dalka, iyo luuqadda aad doorbidayso.',
      },
      friends: {
        title: 'Asxaabta',
        subtitle: 'Raadi dadka magacooda ama @username-kooda oo maamul liiska asxaabtaada.',
      },
      friendRequests: {
        title: 'Codsiyada Saaxiibtinimada',
        subtitle: 'Aqbal, diid, ama jooji codsiyada saaxiibtinimada ee diran ama soo galay.',
      },
      messages: {
        title: 'Fariimaha Gaarka ah',
        subtitle: 'Wada-sheekeysi waqtiga dhabta ah oo leh cod, sawirro, iyo dukumeentiyo.',
      },
      calls: {
        title: 'Wicitaanada Maqalka & Muuqaalka',
        subtitle: 'Wicitaano toos ah oo qof-ka-qof ah iyo taariikhda wicitaanada.',
      },
      groups: {
        title: 'Kooxaha',
        subtitle: 'Kooxo wada-sheekeysi oo leh maamulayaal, ogolaansho, iyo faylal wadaag.',
      },
      channels: {
        title: 'Kanaalada',
        subtitle: 'Kanaalo lagu daabaco warar iyo qoraallo loogu talagalay taageerayaasha.',
      },
      meetings: {
        title: 'Shirarka Online-ka ah',
        subtitle: 'Abuur ama ku biir shirar leh qol sugitaan, wadaag shaashad, iyo xakamayn marti-geliye.',
      },
      notifications: {
        title: 'Ogeysiisyada',
        subtitle: 'Dhammaan fariimaha cusub, codsiyada, wicitaanada la waayay, iyo martiqaadyada.',
      },
      privacy: {
        title: 'Dejinta Asturnaanta',
        subtitle: 'Xakamee cidda arki karta xaaladdaada, fariimaha, iyo xannibaadda.',
      },
      settings: {
        title: 'Dejinta Akoonka',
        subtitle: 'Maamul luuqadda, muuqaalka (Madow/Iftiin), iimaylka, iyo amniga akoonka.',
      },
      admin: {
        title: 'Xarunta Maamulka Sare',
        subtitle: 'Kormeerka guud ee nidaamka, warbixinada xadgudubka, iyo kaaliyaha amniga AI.',
      },
    },
    messenger: {
      all: 'Dhammaan',
      unread: 'Aan la akhrin',
      archived: 'La kaydiyay',
      searchPlaceholder: 'Raadi sheeko ama qof...',
      searchContactsPlaceholder: 'Raadi asxaabta ama @username...',
      searchInChat: 'Raadi fariimo...',
      savedSubtitle: 'Kaydkaaga gaarka ah ee fariimaha iyo faylasha',
      savedEmptyTitle: 'Fariimahaaga Kaydsan',
      savedEmptyBody: 'Halkan ku kaydi qoraallo, xiriiriyo, sawirro, dukumeentiyo, iyo fariimo cod ah oo adiga kuu gaar ah.',
      selectChatTitle: 'Dooro wada-sheekeysi',
      selectChatBody: 'Ka dooro qof liiska bidix si aad u bilowdo sheekada, ama fur Fariimaha Kaydsan.',
      contactInfo: 'Xogta Qofka',
      online: 'Online hadda',
      offline: 'Offline',
      lastSeen: 'Markii u dambeysay',
      privacyHidden: 'Asturnaantu way qarisay',
      typing: 'Wuu qorayaa...',
      edited: 'la tafatiray',
      deleted: 'Fariintan waa la tirtiray',
      noMessages: 'Weli fariimo lama dirin. Dir salaanta ugu horreysa!',
      writeMessage: 'Qor fariin...',
      writeSavedNote: 'Ku qor xusuus-qor ama kayd halkan...',
      reply: 'Jawaab',
      edit: 'Tafatir',
      deleteMsg: 'Tirtir',
      reportMsg: 'Warbixi',
      pin: 'Ku dheji kor',
      unpin: 'Ka fur kor',
      archive: 'Kaydi',
      unarchive: 'Ka saar kaydka',
      audioCall: 'Wicitaan Maqal',
      videoCall: 'Wicitaan Muuqaal',
      blockUser: 'Xannib isticmaalaha',
      reportUser: 'Ka warbixi xadgudub',
      removeFriend: 'Ka saar asxaabta',
      startChat: 'Bilow sheeko',
      noResults: 'Wax natiijo ah lama helin.',
      bioLabel: 'Taariikh kooban',
      countryLabel: 'Dalka',
      languageLabel: 'Luuqadda',
      statusLabel: 'Xaaladda',
      livekitNote: 'Wicitaanadu waxay ku xiran yihiin dejinta LiveKit ee server-ka.',
    },
  },
  en: {
    brandName: 'MidnimoWllApp',
    languageLabel: 'Language',
    somali: 'Somali',
    english: 'English',
    themeDark: 'Dark',
    themeLight: 'Light',
    nav: {
      features: 'Features',
      communication: 'Communication',
      security: 'Security',
      readiness: 'System Status',
      signIn: 'Sign In',
      createAccount: 'Create Account',
      dashboard: 'Dashboard',
      chats: 'Chats',
      contacts: 'Contacts',
      savedMessages: 'Saved Messages',
      messages: 'Messages',
      calls: 'Calls',
      groups: 'Groups',
      channels: 'Channels',
      meetings: 'Meetings',
      friends: 'Friends',
      friendRequests: 'Requests',
      notifications: 'Notifications',
      profile: 'Profile',
      privacy: 'Privacy',
      settings: 'Settings',
      admin: 'Super Admin',
      more: 'More',
      backToLanding: 'Home Page',
      openWorkspace: 'Open Workspace',
    },
    landing: {
      heroEyebrow: 'Somali-First Global Communication Platform',
      heroTitle: 'Connect with family, friends, and communities worldwide from anywhere.',
      heroSubtitle:
        'MidnimoWllApp unifies private messaging, voice notes, HD audio and video calls, groups, broadcast channels, and online meetings with strict privacy controls.',
      heroPrimaryCta: 'Create Your Account',
      heroSecondaryCta: 'Explore Workspace',
      heroImageAlt: 'Somali professionals collaborating inside a modern twilight studio overlooking the coast',
      communityImageAlt: 'Somali engineers and creators collaborating in a bright studio video meeting',
      pillarsHeading: 'Real communication built for global communities',
      pillarsSubheading:
        'Every essential communication channel lives in one fast, structured workspace designed for mobile phones, tablets, and desktops.',
      pillars: [
        {
          index: '01',
          title: 'Private Messaging & Voice Notes',
          description:
            'Send text, images, documents, and recorded voice notes with waveform previews, replies, edits, and real-time read indicators.',
          meta: 'Real-time sync · Secure storage',
        },
        {
          index: '02',
          title: 'HD Calls & Meetings up to 100 People',
          description:
            'Audio/video calls and LiveKit meetings featuring waiting rooms, screen sharing, raised hands, and host moderation controls.',
          meta: 'HD Audio & Video · LiveKit',
        },
        {
          index: '03',
          title: 'Groups & Broadcast Channels',
          description:
            'Create moderated community groups with granular permissions and broadcast channels for announcements and updates.',
          meta: 'Role permissions · Media sharing',
        },
        {
          index: '04',
          title: 'Strict Privacy & User Control',
          description:
            'Decide exactly who sees your online status, last seen timestamp, who can message you, or who can add you to groups.',
          meta: 'Granular rules · Zero guesswork',
        },
      ],
      showcaseHeading: 'Engineered for Android, iPhone, tablets, and desktop',
      showcaseBody:
        'MidnimoWllApp adapts seamlessly between a desktop navigation sidebar and a thumb-friendly mobile bottom bar with dark navy and crisp light themes.',
      showcasePoints: [
        'Somali as the default interface language, with instant switching to English.',
        'Consent-based friend connections with request management, blocking, and abuse reporting.',
        'AI Security Assistant that flags public spam and phishing for human review without inspecting private chats.',
      ],
      securityHeading: 'Honest Architecture & Security Boundaries',
      securityBody:
        'Every sensitive capability relies on verified server infrastructure and strict rules. No credentials are exposed to the browser, and unconfigured external services are clearly marked.',
      securityItems: [
        {
          title: 'Private Conversation Confidentiality',
          detail: 'Administrators cannot silently read private chats; content is only reviewed through an authorized user report flow.',
        },
        {
          title: 'Protected Super Admin Access',
          detail: 'Only the verified platform owner can access Super Admin controls; standard accounts can never escalate their own role.',
        },
        {
          title: 'Responsible AI Security Assistant',
          detail: 'Flags suspicious spam or phishing patterns for human moderators without impersonating users or auto-banning.',
        },
      ],
      readinessHeading: 'Live System Capabilities',
      readinessSubheading:
        'Real-time verification from the backend showing which services are active and which await external credentials.',
      footerTagline: 'MidnimoWllApp — Unified, privacy-first global communication.',
      footerCopyright: '© 2026 MidnimoWllApp. All rights reserved.',
    },
    capabilities: {
      serverLabel: 'Express Server & API',
      firebaseLabel: 'Firebase Auth & Firestore',
      storageLabel: 'Firebase Storage (Media & Voice)',
      livekitLabel: 'LiveKit (Calls & Meetings)',
      geminiLabel: 'Gemini AI (Security Assistant)',
      ready: 'Configured',
      needsConfig: 'Awaiting setup',
      checking: 'Checking status...',
      error: 'Unable to reach server status.',
      retry: 'Retry',
    },
    states: {
      loading: 'Loading workspace data...',
      emptyTitle: 'Nothing here yet',
      emptyBody: 'Once data is connected or you create your first item, it will appear here.',
      errorTitle: 'Something went wrong',
      errorBody: 'The request could not be completed. Please check your connection and try again.',
      successTitle: 'Success',
      stageNoticeTitle: 'Stage 1: Architecture & Responsive Shell',
      stageNoticeBody:
        'This view is part of the MidnimoWllApp route architecture. Live database and authentication workflows connect in the upcoming stages once Firebase is provisioned.',
      firebaseRequiredTitle: 'Firebase Setup Required',
      firebaseRequiredBody:
        'To enable registration, login, friend requests, and real-time messaging, please confirm Firebase provisioning.',
      livekitRequiredBody:
        'Real audio/video calls and meetings require LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET configured on the server.',
    },
    auth: {
      loginTitle: 'Sign in to MidnimoWllApp',
      loginSubtitle: 'Enter your email address and password to access your account.',
      registerTitle: 'Create Your Account',
      registerSubtitle: 'Provide accurate details to join MidnimoWllApp.',
      forgotTitle: 'Reset Your Password',
      forgotSubtitle: 'Enter your email address and we will send a password reset link.',
      fullName: 'Full name',
      username: 'Username (@handle)',
      email: 'Email address',
      phone: 'Phone number (with country code)',
      country: 'Country',
      password: 'Password',
      confirmPassword: 'Confirm password',
      submitLogin: 'Sign In',
      submitRegister: 'Create Account',
      submitReset: 'Send Reset Link',
      noAccount: "Don't have an account?",
      haveAccount: 'Already have an account?',
      forgotLink: 'Forgot password?',
      backToLogin: 'Back to sign in',
      authPendingStage:
        'Authentication form layout is ready. Live Firebase Auth verification activates as soon as Firebase is provisioned (Stage 2).',
    },
    pages: {
      dashboard: {
        title: 'User Dashboard',
        subtitle: 'Overview of your communication workspace and active MidnimoWllApp services.',
        quickLinks: 'Workspace Destinations',
      },
      profile: {
        title: 'User Profile',
        subtitle: 'Your profile photo, cover banner, biography, country, and language preference.',
      },
      friends: {
        title: 'Friends',
        subtitle: 'Search users by full name or @username and manage your accepted connections.',
      },
      friendRequests: {
        title: 'Friend Requests',
        subtitle: 'Accept, decline, or cancel incoming and outgoing friend requests.',
      },
      messages: {
        title: 'Private Messaging',
        subtitle: 'Real-time 1-to-1 conversations with voice messages, images, and documents.',
      },
      calls: {
        title: 'Audio & Video Calls',
        subtitle: 'One-to-one audio and video calls powered by real communication services.',
      },
      groups: {
        title: 'Groups',
        subtitle: 'Moderated group chats with member invitations, roles, and shared files.',
      },
      channels: {
        title: 'Channels',
        subtitle: 'Broadcast channels for followers, announcements, and channel admins.',
      },
      meetings: {
        title: 'Online Meetings',
        subtitle: 'Create or join meetings with waiting rooms, screen sharing, and host controls.',
      },
      notifications: {
        title: 'Notifications',
        subtitle: 'Alerts for messages, friend requests, missed calls, groups, channels, and meetings.',
      },
      privacy: {
        title: 'Privacy Settings',
        subtitle: 'Control online visibility, last seen, messaging permissions, and blocked users.',
      },
      settings: {
        title: 'Account Settings',
        subtitle: 'Manage language preference, light/dark theme, email verification, and account security.',
      },
      admin: {
        title: 'Super Admin Dashboard',
        subtitle: 'Protected platform oversight, abuse reports, moderation, audit logs, and AI security.',
      },
    },
    messenger: {
      all: 'All',
      unread: 'Unread',
      archived: 'Archived',
      searchPlaceholder: 'Search chats or contacts...',
      searchContactsPlaceholder: 'Search friends or @username...',
      searchInChat: 'Search messages...',
      savedSubtitle: 'Your private space for saved notes and media',
      savedEmptyTitle: 'Saved Messages',
      savedEmptyBody: 'Store private notes, links, photos, documents, and voice memos accessible anytime across your devices.',
      selectChatTitle: 'Select a conversation',
      selectChatBody: 'Choose a conversation from the left panel to message, or open Saved Messages.',
      contactInfo: 'Contact Info',
      online: 'Online',
      offline: 'Offline',
      lastSeen: 'Last seen',
      privacyHidden: 'Hidden by privacy settings',
      typing: 'Typing...',
      edited: 'edited',
      deleted: 'Message deleted',
      noMessages: 'No messages yet. Say hello to start the conversation.',
      writeMessage: 'Write a message...',
      writeSavedNote: 'Write a saved note...',
      reply: 'Reply',
      edit: 'Edit',
      deleteMsg: 'Delete',
      reportMsg: 'Report',
      pin: 'Pin chat',
      unpin: 'Unpin chat',
      archive: 'Archive',
      unarchive: 'Unarchive',
      audioCall: 'Audio Call',
      videoCall: 'Video Call',
      blockUser: 'Block user',
      reportUser: 'Report user',
      removeFriend: 'Remove friend',
      startChat: 'Start chat',
      noResults: 'No matching results found.',
      bioLabel: 'Biography',
      countryLabel: 'Country',
      languageLabel: 'Language',
      statusLabel: 'Status',
      livekitNote: 'Live audio/video calls require LiveKit credentials configured on the server.',
    },
  },
};
