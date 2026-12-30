import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  parseVideoEmbed,
  TOOL_CONFIG_CONSTRAINTS,
} from '../utils/videoEmbed';

export interface ToolConfig {
  toolSlug: string;
  enabled: boolean;
  tutorialVideoUrl: string;
  tutorialTitle: string;
  tutorialDuration: string;
  tutorialNote: string;
}

export interface SiteSettings {
  announcementEnabled: boolean;
  announcementText: string;
  showQuickGuideWhenNoVideo: boolean;
}

const DEFAULT_SITE_SETTINGS: SiteSettings = {
  announcementEnabled: false,
  announcementText: '',
  showQuickGuideWhenNoVideo: true,
};

export interface SaveToolConfigInput {
  toolSlug: string;
  enabled: boolean;
  tutorialVideoUrl: string;
  tutorialTitle: string;
  tutorialDuration: string;
  tutorialNote: string;
}

interface PlatformContextValue {
  authReady: boolean;
  user: User | null;
  isAdmin: boolean;
  adminCheckLoading: boolean;
  configsLoaded: boolean;
  toolConfigs: Record<string, ToolConfig>;
  siteSettings: SiteSettings;
  signInWithGoogle: () => Promise<void>;
  signOutAdmin: () => Promise<void>;
  getToolConfig: (slug: string) => ToolConfig | undefined;
  isToolVisible: (slug: string) => boolean;
  saveToolConfig: (input: SaveToolConfigInput) => Promise<void>;
  deleteToolConfig: (toolSlug: string) => Promise<void>;
  saveSiteSettings: (settings: SiteSettings) => Promise<void>;
  refreshConfigs: () => Promise<void>;
}

const PlatformContext = createContext<PlatformContextValue | null>(null);

function sanitizeToolConfig(input: SaveToolConfigInput): ToolConfig {
  const toolSlug = input.toolSlug.trim();
  if (
    !toolSlug ||
    toolSlug.length > TOOL_CONFIG_CONSTRAINTS.idMaxLength ||
    !TOOL_CONFIG_CONSTRAINTS.idPattern.test(toolSlug)
  ) {
    throw new Error('Invalid tool slug.');
  }

  const tutorialVideoUrl = input.tutorialVideoUrl.trim();
  if (tutorialVideoUrl) {
    const parsed = parseVideoEmbed(tutorialVideoUrl);
    if (parsed.kind === 'invalid') {
      throw new Error(parsed.message);
    }
  }

  const tutorialTitle = input.tutorialTitle.trim().slice(0, TOOL_CONFIG_CONSTRAINTS.titleMaxLength);
  const tutorialDuration = input.tutorialDuration.trim();
  if (
    tutorialDuration &&
    (tutorialDuration.length > TOOL_CONFIG_CONSTRAINTS.durationMaxLength ||
      !TOOL_CONFIG_CONSTRAINTS.durationPattern.test(tutorialDuration))
  ) {
    throw new Error('Duration format should look like 1:30, 02:15, or 60s.');
  }

  const tutorialNote = input.tutorialNote.trim().slice(0, TOOL_CONFIG_CONSTRAINTS.noteMaxLength);

  return {
    toolSlug,
    enabled: Boolean(input.enabled),
    tutorialVideoUrl,
    tutorialTitle,
    tutorialDuration,
    tutorialNote,
  };
}

export function PlatformProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminCheckLoading, setAdminCheckLoading] = useState(false);
  const [configsLoaded, setConfigsLoaded] = useState(false);
  const [toolConfigs, setToolConfigs] = useState<Record<string, ToolConfig>>({});
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);

  // Track auth state and resolve admin role
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setIsAdmin(false);
        setAdminCheckLoading(false);
        setAuthReady(true);
        return;
      }

      const isVerifiedBootstrapped =
        nextUser.emailVerified &&
        typeof nextUser.email === 'string' &&
        nextUser.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;

      if (isVerifiedBootstrapped) {
        setIsAdmin(true);
        setAdminCheckLoading(false);
        setAuthReady(true);
        return;
      }

      if (!nextUser.emailVerified) {
        setIsAdmin(false);
        setAdminCheckLoading(false);
        setAuthReady(true);
        return;
      }

      setAdminCheckLoading(true);
      try {
        const snap = await getDoc(doc(db, 'admins', nextUser.uid));
        setIsAdmin(snap.exists());
      } catch {
        setIsAdmin(false);
      } finally {
        setAdminCheckLoading(false);
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, []);

  // Load public catalog configs & site settings once on startup (quota-efficient)
  const refreshConfigs = useCallback(async () => {
    try {
      const q = query(
        collection(db, 'toolConfigs'),
        where('enabled', 'in', [true, false]),
        limit(200),
      );
      const [configsSnap, settingsSnap] = await Promise.all([
        getDocs(q),
        getDoc(doc(db, 'siteSettings', 'general')),
      ]);

      const map: Record<string, ToolConfig> = {};
      configsSnap.forEach((docSnap) => {
        const data = docSnap.data();
        if (typeof data.toolSlug === 'string' && typeof data.enabled === 'boolean') {
          map[data.toolSlug] = {
            toolSlug: data.toolSlug,
            enabled: data.enabled,
            tutorialVideoUrl: typeof data.tutorialVideoUrl === 'string' ? data.tutorialVideoUrl : '',
            tutorialTitle: typeof data.tutorialTitle === 'string' ? data.tutorialTitle : '',
            tutorialDuration: typeof data.tutorialDuration === 'string' ? data.tutorialDuration : '',
            tutorialNote: typeof data.tutorialNote === 'string' ? data.tutorialNote : '',
          };
        }
      });
      setToolConfigs(map);

      if (settingsSnap.exists()) {
        const sd = settingsSnap.data();
        setSiteSettings({
          announcementEnabled: Boolean(sd.announcementEnabled),
          announcementText: typeof sd.announcementText === 'string' ? sd.announcementText : '',
          showQuickGuideWhenNoVideo:
            typeof sd.showQuickGuideWhenNoVideo === 'boolean' ? sd.showQuickGuideWhenNoVideo : true,
        });
      }
    } catch (error) {
      console.warn('Could not load live tool configs:', error);
    } finally {
      setConfigsLoaded(true);
    }
  }, []);

  useEffect(() => {
    void refreshConfigs();
  }, [refreshConfigs]);

  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const signOutAdmin = useCallback(async () => {
    await signOut(auth);
  }, []);

  const getToolConfig = useCallback(
    (slug: string) => toolConfigs[slug],
    [toolConfigs],
  );

  const isToolVisible = useCallback(
    (slug: string) => {
      const cfg = toolConfigs[slug];
      return cfg ? cfg.enabled : true;
    },
    [toolConfigs],
  );

  const saveToolConfig = useCallback(
    async (input: SaveToolConfigInput) => {
      const currentUser = auth.currentUser;
      if (!currentUser || !isAdmin) {
        throw new Error('Admin login required.');
      }

      const clean = sanitizeToolConfig(input);
      const docRef = doc(db, 'toolConfigs', clean.toolSlug);
      const existingCfg = toolConfigs[clean.toolSlug];

      try {
        if (existingCfg) {
          await updateDoc(docRef, {
            enabled: clean.enabled,
            tutorialVideoUrl: clean.tutorialVideoUrl,
            tutorialTitle: clean.tutorialTitle,
            tutorialDuration: clean.tutorialDuration,
            tutorialNote: clean.tutorialNote,
            updatedBy: currentUser.uid,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(docRef, {
            toolSlug: clean.toolSlug,
            enabled: clean.enabled,
            tutorialVideoUrl: clean.tutorialVideoUrl,
            tutorialTitle: clean.tutorialTitle,
            tutorialDuration: clean.tutorialDuration,
            tutorialNote: clean.tutorialNote,
            updatedBy: currentUser.uid,
            updatedAt: serverTimestamp(),
          });
        }
        setToolConfigs((prev) => ({ ...prev, [clean.toolSlug]: clean }));
      } catch (error) {
        handleFirestoreError(
          error,
          existingCfg ? OperationType.UPDATE : OperationType.CREATE,
          `toolConfigs/${clean.toolSlug}`,
        );
      }
    },
    [isAdmin, toolConfigs],
  );

  const deleteToolConfig = useCallback(
    async (toolSlug: string) => {
      const currentUser = auth.currentUser;
      if (!currentUser || !isAdmin) {
        throw new Error('Admin login required.');
      }
      try {
        await deleteDoc(doc(db, 'toolConfigs', toolSlug));
        setToolConfigs((prev) => {
          const next = { ...prev };
          delete next[toolSlug];
          return next;
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `toolConfigs/${toolSlug}`);
      }
    },
    [isAdmin],
  );

  const saveSiteSettings = useCallback(
    async (settings: SiteSettings) => {
      const currentUser = auth.currentUser;
      if (!currentUser || !isAdmin) {
        throw new Error('Admin login required.');
      }

      const clean: SiteSettings = {
        announcementEnabled: Boolean(settings.announcementEnabled),
        announcementText: settings.announcementText
          .trim()
          .slice(0, TOOL_CONFIG_CONSTRAINTS.announcementMaxLength),
        showQuickGuideWhenNoVideo: Boolean(settings.showQuickGuideWhenNoVideo),
      };

      const docRef = doc(db, 'siteSettings', 'general');
      try {
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          await updateDoc(docRef, {
            announcementEnabled: clean.announcementEnabled,
            announcementText: clean.announcementText,
            showQuickGuideWhenNoVideo: clean.showQuickGuideWhenNoVideo,
            updatedBy: currentUser.uid,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(docRef, {
            announcementEnabled: clean.announcementEnabled,
            announcementText: clean.announcementText,
            showQuickGuideWhenNoVideo: clean.showQuickGuideWhenNoVideo,
            updatedBy: currentUser.uid,
            updatedAt: serverTimestamp(),
          });
        }
        setSiteSettings(clean);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'siteSettings/general');
      }
    },
    [isAdmin],
  );

  const value = useMemo<PlatformContextValue>(
    () => ({
      authReady,
      user,
      isAdmin,
      adminCheckLoading,
      configsLoaded,
      toolConfigs,
      siteSettings,
      signInWithGoogle,
      signOutAdmin,
      getToolConfig,
      isToolVisible,
      saveToolConfig,
      deleteToolConfig,
      saveSiteSettings,
      refreshConfigs,
    }),
    [
      authReady,
      user,
      isAdmin,
      adminCheckLoading,
      configsLoaded,
      toolConfigs,
      siteSettings,
      signInWithGoogle,
      signOutAdmin,
      getToolConfig,
      isToolVisible,
      saveToolConfig,
      deleteToolConfig,
      saveSiteSettings,
      refreshConfigs,
    ],
  );

  return (
    <PlatformContext.Provider value={value}>
      {children}
    </PlatformContext.Provider>
  );
}

export function usePlatform() {
  const ctx = useContext(PlatformContext);
  if (!ctx) {
    throw new Error('usePlatform must be used within a PlatformProvider');
  }
  return ctx;
}
