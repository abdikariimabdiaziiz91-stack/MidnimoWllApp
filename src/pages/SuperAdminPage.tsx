import React, { useEffect, useMemo, useState } from 'react';
import { Search, ShieldAlert, Sparkles } from 'lucide-react';
import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { AppShell } from '../components/layout/AppShell';
import { AvatarBadge } from '../components/ui/AvatarBadge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { StateView } from '../components/ui/StateView';
import { useLanguage } from '../context/LanguageContext';
import { useAuth, UserPublicDoc } from '../context/AuthContext';
import { useCapabilities } from '../context/CapabilitiesContext';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { createClientId } from '../lib/socialService';

interface ReportDoc {
  id: string;
  reporterUid: string;
  targetType: string;
  targetId: string;
  reason: string;
  details: string;
  reportedTextExcerpt?: string;
  aiAnalysis?: string;
  status: 'open' | 'reviewing' | 'resolved' | 'dismissed';
}

interface AuditLogDoc {
  id: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
}

export function SuperAdminPage() {
  const { t, language } = useLanguage();
  const { authReady, firebaseUser, isSuperAdmin } = useAuth();
  const { capabilities } = useCapabilities();

  const [metrics, setMetrics] = useState({
    users: 0,
    online: 0,
    suspended: 0,
    groups: 0,
    channels: 0,
    meetings: 0,
    openReports: 0,
  });
  const [users, setUsers] = useState<UserPublicDoc[]>([]);
  const [reports, setReports] = useState<ReportDoc[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogDoc[]>([]);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [allowRegistrations, setAllowRegistrations] = useState(true);
  const [aiModerationEnabled, setAiModerationEnabled] = useState(true);
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [reportFilter, setReportFilter] = useState<'all' | 'open' | 'reviewing' | 'resolved'>('all');
  const [userSearch, setUserSearch] = useState('');
  const [confirmUserTarget, setConfirmUserTarget] = useState<UserPublicDoc | null>(null);

  const loadAdminData = async () => {
    if (!isSuperAdmin) return;
    try {
      const [
        uCount,
        onlineCount,
        suspCount,
        gCount,
        cCount,
        mCount,
        rCount,
        usersSnap,
        reportsSnap,
        logsSnap,
        settingsSnap,
      ] = await Promise.all([
        getCountFromServer(collection(db, 'users')),
        getCountFromServer(query(collection(db, 'users'), where('online', '==', true))),
        getCountFromServer(query(collection(db, 'users'), where('accountStatus', '==', 'suspended'))),
        getCountFromServer(collection(db, 'groups')),
        getCountFromServer(collection(db, 'channels')),
        getCountFromServer(collection(db, 'meetings')),
        getCountFromServer(query(collection(db, 'reports'), where('status', '==', 'open'))),
        getDocs(query(collection(db, 'users'), limit(40))),
        getDocs(query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(40))),
        getDocs(query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(30))),
        getDoc(doc(db, 'platformSettings', 'global')),
      ]);

      setMetrics({
        users: uCount.data().count,
        online: onlineCount.data().count,
        suspended: suspCount.data().count,
        groups: gCount.data().count,
        channels: cCount.data().count,
        meetings: mCount.data().count,
        openReports: rCount.data().count,
      });
      setUsers(usersSnap.docs.map((d) => d.data() as UserPublicDoc));
      setReports(reportsSnap.docs.map((d) => d.data() as ReportDoc));
      setAuditLogs(logsSnap.docs.map((d) => d.data() as AuditLogDoc));

      if (settingsSnap.exists()) {
        const s = settingsSnap.data() as {
          maintenanceMode?: boolean;
          allowNewRegistrations?: boolean;
          aiModerationEnabled?: boolean;
        };
        setMaintenanceMode(Boolean(s.maintenanceMode));
        setAllowRegistrations(s.allowNewRegistrations !== false);
        setAiModerationEnabled(s.aiModerationEnabled !== false);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, 'admin_dashboard');
    }
  };

  useEffect(() => {
    if (authReady && isSuperAdmin) {
      void loadAdminData();
    }
  }, [authReady, isSuperAdmin]);

  const writeAuditLog = async (
    action: string,
    targetType: string,
    targetId: string,
    summary: string
  ) => {
    if (!firebaseUser) return;
    const id = createClientId('log');
    await setDoc(doc(db, 'auditLogs', id), {
      id,
      actorUid: firebaseUser.uid,
      actorEmail: firebaseUser.email || '',
      action,
      targetType,
      targetId,
      summary,
      createdAt: serverTimestamp(),
    });
  };

  const runAiSecurityAssistant = async (rep: ReportDoc) => {
    setAnalyzingId(rep.id);
    setStatusMsg(null);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('Missing auth token.');
      const res = await fetch('/api/security/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          contentType: 'reported_content',
          textExcerpt: rep.reportedTextExcerpt || rep.details,
          contextReason: rep.reason,
        }),
      });
      const data = (await res.json()) as {
        riskLevel?: string;
        categories?: string[];
        summary?: string;
        recommendedHumanAction?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'AI analysis failed.');

      const formatted = `[Risk: ${data.riskLevel}] ${data.summary} — Suggested: ${data.recommendedHumanAction}`;
      await updateDoc(doc(db, 'reports', rep.id), {
        aiAnalysis: formatted.slice(0, 1500),
        status: 'reviewing',
        reviewedByUid: firebaseUser!.uid,
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog('ai_security_scan', 'report', rep.id, formatted.slice(0, 400));
      await loadAdminData();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Analysis failed.');
    } finally {
      setAnalyzingId(null);
    }
  };

  const toggleSuspendUser = async (u: UserPublicDoc) => {
    const nextStatus = u.accountStatus === 'suspended' ? 'active' : 'suspended';
    await updateDoc(doc(db, 'users', u.uid), {
      accountStatus: nextStatus,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(
      nextStatus === 'suspended' ? 'suspend_user' : 'reactivate_user',
      'user',
      u.uid,
      `Set @${u.username} status to ${nextStatus}`
    );
    await loadAdminData();
  };

  const saveSettings = async () => {
    if (!firebaseUser) return;
    await setDoc(doc(db, 'platformSettings', 'global'), {
      id: 'global',
      maintenanceMode,
      allowNewRegistrations: allowRegistrations,
      aiModerationEnabled,
      maxUploadMb: 25,
      updatedByUid: firebaseUser.uid,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog('update_platform_settings', 'settings', 'global', 'Updated platform controls');
    setStatusMsg(language === 'so' ? 'Dejinta nidaamka waa la keydiyay.' : 'Platform settings saved.');
    await loadAdminData();
  };

  const filteredReports = useMemo(() => {
    if (reportFilter === 'all') return reports;
    return reports.filter((r) => r.status === reportFilter);
  }, [reports, reportFilter]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) => u.fullName.toLowerCase().includes(q) || u.username.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  return (
    <AppShell title={t.pages.admin.title} subtitle={t.pages.admin.subtitle}>
      {!authReady ? (
        <StateView variant="loading" title={t.states.loading} />
      ) : !isSuperAdmin ? (
        <StateView
          variant="error"
          title={language === 'so' ? 'Ogolaansho Lama Haysto' : 'Super Admin Access Restricted'}
          description={
            language === 'so'
              ? 'Kaliya milkiilaha rasmiga ah ee la xaqiijiyay ayaa gali kara Xarunta Maamulka Sare.'
              : 'Only the verified platform owner can access Super Admin controls. Ordinary accounts cannot elevate their own role.'
          }
          icon={<ShieldAlert className="w-6 h-6 text-[#DC2626]" />}
        />
      ) : (
        <div className="space-y-6 animate-fade-up">
          {/* Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: language === 'so' ? 'Wadarta Isticmaalayaasha' : 'Total Users', val: metrics.users },
              { label: language === 'so' ? 'Online Hadda' : 'Online Users', val: metrics.online },
              { label: language === 'so' ? 'Kooxaha' : 'Groups', val: metrics.groups },
              { label: language === 'so' ? 'Kanaalada' : 'Channels', val: metrics.channels },
              { label: language === 'so' ? 'Shirarka' : 'Meetings', val: metrics.meetings },
              { label: language === 'so' ? 'Warbixinada Furan' : 'Open Reports', val: metrics.openReports },
              { label: language === 'so' ? 'Akoonnada La Xannibay' : 'Suspended Accounts', val: metrics.suspended },
              {
                label: language === 'so' ? 'Caafimaadka Nidaamka' : 'System Health',
                val: capabilities?.serverOnline ? 'OK' : 'Check',
              },
            ].map((m) => (
              <Card key={m.label} padding="sm">
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">{m.label}</p>
                <p className="text-xl font-bold tabular-nums mt-1">{m.val}</p>
              </Card>
            ))}
          </div>

          {statusMsg && (
            <StateView variant="success" title={t.states.successTitle} description={statusMsg} />
          )}

          {/* Platform Settings */}
          <Card className="space-y-4">
            <h2 className="text-base font-semibold">
              {language === 'so' ? 'Dejinta Guud ee Madasha' : 'Platform Controls'}
            </h2>
            <div className="flex flex-wrap gap-6 text-sm">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={maintenanceMode}
                  onChange={(e) => setMaintenanceMode(e.target.checked)}
                />
                <span>{language === 'so' ? 'Habka dayactirka' : 'Maintenance mode'}</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowRegistrations}
                  onChange={(e) => setAllowRegistrations(e.target.checked)}
                />
                <span>{language === 'so' ? 'Ogolaaw diiwaangelin cusub' : 'Allow new registrations'}</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={aiModerationEnabled}
                  onChange={(e) => setAiModerationEnabled(e.target.checked)}
                />
                <span>{language === 'so' ? 'Kaaliyaha Amniga AI' : 'AI Security Assistant'}</span>
              </label>
            </div>
            <Button size="sm" variant="primary" onClick={() => void saveSettings()}>
              {language === 'so' ? 'Keydi' : 'Save Platform Settings'}
            </Button>
          </Card>

          {/* Moderation Reports + AI Security Assistant */}
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <h2 className="text-base font-semibold">
                  {language === 'so'
                    ? 'Warbixinada & Kaaliyaha Amniga AI'
                    : 'Authorized Reports & AI Security Assistant'}
                </h2>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  {language === 'so'
                    ? 'Maamulka Sare ma akhrin karo fariimaha gaarka ah. Kaliya waxaa dib loo eegaa waxa si rasmi ah looga soo cawdo.'
                    : 'Private conversations remain inaccessible. Only user-submitted reports and public content are reviewed here.'}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'open', 'reviewing', 'resolved'] as const).map((statusTab) => (
                  <button
                    key={statusTab}
                    type="button"
                    onClick={() => setReportFilter(statusTab)}
                    className={`min-h-[34px] px-3 rounded-xl text-xs font-semibold capitalize border transition-colors cursor-pointer ${
                      reportFilter === statusTab
                        ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                        : 'bg-[#F4F7FB] dark:bg-[#060D1A] border-[#DCE4F0] dark:border-[#1D2F4F] text-[#475569] dark:text-[#94A3B8]'
                    }`}
                  >
                    {statusTab}
                  </button>
                ))}
              </div>
            </div>

            {filteredReports.length === 0 ? (
              <StateView
                variant="empty"
                title={language === 'so' ? 'Ma jiraan warbixino' : 'No moderation reports'}
              />
            ) : (
              <div className="divide-y divide-[#DCE4F0] dark:divide-[#1D2F4F]">
                {filteredReports.map((rep) => (
                  <div key={rep.id} className="py-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold">
                        {rep.targetType} · {rep.reason}
                      </span>
                      <span className="text-xs text-[#64748B] dark:text-[#94A3B8] uppercase font-medium">
                        {rep.status}
                      </span>
                    </div>
                    <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                      {rep.reportedTextExcerpt || rep.details}
                    </p>
                    {rep.aiAnalysis && (
                      <p className="text-xs p-2.5 rounded-xl bg-[#F4F7FB] dark:bg-[#060D1A] border border-[#DCE4F0] dark:border-[#1D2F4F]">
                        {rep.aiAnalysis}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="teal"
                        loading={analyzingId === rep.id}
                        disabled={!aiModerationEnabled}
                        onClick={() => void runAiSecurityAssistant(rep)}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{language === 'so' ? 'Falanqee AI' : 'Analyze with AI'}</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={async () => {
                          await updateDoc(doc(db, 'reports', rep.id), {
                            status: 'resolved',
                            reviewedByUid: firebaseUser!.uid,
                            updatedAt: serverTimestamp(),
                          });
                          await writeAuditLog('resolve_report', 'report', rep.id, 'Marked resolved');
                          await loadAdminData();
                        }}
                      >
                        {language === 'so' ? 'Xalli' : 'Resolve'}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={async () => {
                          await updateDoc(doc(db, 'reports', rep.id), {
                            status: 'dismissed',
                            reviewedByUid: firebaseUser!.uid,
                            updatedAt: serverTimestamp(),
                          });
                          await writeAuditLog('dismiss_report', 'report', rep.id, 'Dismissed report');
                          await loadAdminData();
                        }}
                      >
                        {language === 'so' ? 'Iska dhaaf' : 'Dismiss'}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Users Administration */}
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold">
                {language === 'so' ? 'Maamulka Akoonnada' : 'Account Moderation'}
              </h2>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder={language === 'so' ? 'Raadi akoon...' : 'Filter accounts...'}
                  className="w-full min-h-[36px] pl-8 pr-3 rounded-xl text-xs bg-[#F4F7FB] dark:bg-[#060D1A] border border-[#DCE4F0] dark:border-[#1D2F4F] focus:outline-none focus:ring-2 focus:ring-[#14B8A6]"
                />
              </div>
            </div>
            <div className="divide-y divide-[#DCE4F0] dark:divide-[#1D2F4F]">
              {filteredUsers.map((u) => (
                <div key={u.uid} className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div className="flex items-center gap-3 min-w-0">
                    <AvatarBadge name={u.fullName} avatarUrl={u.avatarUrl} size="sm" online={u.online} />
                    <div className="min-w-0">
                      <p className="font-medium truncate">{u.fullName}</p>
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                        @{u.username} · {u.accountStatus}
                      </p>
                    </div>
                  </div>
                  {u.uid !== firebaseUser?.uid && (
                    <Button
                      size="sm"
                      variant={u.accountStatus === 'suspended' ? 'teal' : 'danger'}
                      onClick={() => setConfirmUserTarget(u)}
                    >
                      {u.accountStatus === 'suspended'
                        ? language === 'so'
                          ? 'Dib u fur'
                          : 'Reactivate'
                        : language === 'so'
                        ? 'Haki akoonka'
                        : 'Suspend'}
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </Card>

          {/* Audit Logs */}
          <Card className="space-y-3">
            <h2 className="text-base font-semibold">
              {language === 'so' ? 'Diiwaanka Baaritaanka (Audit Logs)' : 'Audit Logs'}
            </h2>
            {auditLogs.length === 0 ? (
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">No audit entries yet.</p>
            ) : (
              <div className="divide-y divide-[#DCE4F0] dark:divide-[#1D2F4F] text-xs">
                {auditLogs.map((l) => (
                  <div key={l.id} className="py-2 flex flex-wrap justify-between gap-2">
                    <span className="font-medium">
                      {l.action} · {l.targetType}/{l.targetId}
                    </span>
                    <span className="text-[#64748B] dark:text-[#94A3B8]">{l.summary}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmUserTarget)}
        title={
          confirmUserTarget?.accountStatus === 'suspended'
            ? language === 'so'
              ? `Dib u fur @${confirmUserTarget.username}?`
              : `Reactivate @${confirmUserTarget.username}?`
            : language === 'so'
            ? `Haki akoonka @${confirmUserTarget?.username || ''}?`
            : `Suspend @${confirmUserTarget?.username || ''}?`
        }
        description={
          language === 'so'
            ? 'Tani waxay si rasmi ah u cusbooneysiinaysaa xaaladda akoonka waxayna ku daraysaa diiwaanka baaritaanka.'
            : 'This updates the account status immediately and records an audit log entry.'
        }
        confirmLabel={
          confirmUserTarget?.accountStatus === 'suspended'
            ? language === 'so'
              ? 'Dib u fur'
              : 'Reactivate'
            : language === 'so'
            ? 'Haki akoonka'
            : 'Suspend'
        }
        cancelLabel={language === 'so' ? 'Jooji' : 'Cancel'}
        variant={confirmUserTarget?.accountStatus === 'suspended' ? 'primary' : 'danger'}
        onConfirm={async () => {
          if (!confirmUserTarget) return;
          const target = confirmUserTarget;
          setConfirmUserTarget(null);
          await toggleSuspendUser(target);
        }}
        onCancel={() => setConfirmUserTarget(null)}
      />
    </AppShell>
  );
}
