import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { AppShell } from '../components/layout/AppShell';
import { AvatarBadge } from '../components/ui/AvatarBadge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { StateView } from '../components/ui/StateView';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  acceptFriendRequest,
  cancelFriendRequest,
  declineFriendRequest,
  FriendRequestDoc,
} from '../lib/socialService';

export function FriendRequestsPage() {
  const { t, language } = useLanguage();
  const { authReady, firebaseUser, profile, isVerified } = useAuth();
  const navigate = useNavigate();

  const [incoming, setIncoming] = useState<FriendRequestDoc[]>([]);
  const [outgoing, setOutgoing] = useState<FriendRequestDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady || !firebaseUser || !isVerified) {
      setLoading(false);
      return;
    }
    const uid = firebaseUser.uid;

    const unsubIn = onSnapshot(
      query(collection(db, 'friendRequests'), where('toUid', '==', uid), limit(50)),
      (snap) => {
        setIncoming(
          snap.docs
            .map((d) => d.data() as FriendRequestDoc)
            .filter((r) => r.status === 'pending')
        );
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'friendRequests');
      }
    );

    const unsubOut = onSnapshot(
      query(collection(db, 'friendRequests'), where('fromUid', '==', uid), limit(50)),
      (snap) => {
        setOutgoing(
          snap.docs
            .map((d) => d.data() as FriendRequestDoc)
            .filter((r) => r.status === 'pending')
        );
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'friendRequests');
      }
    );

    return () => {
      unsubIn();
      unsubOut();
    };
  }, [authReady, firebaseUser, isVerified]);

  const handleAccept = async (req: FriendRequestDoc) => {
    if (!profile) return;
    setError(null);
    try {
      await acceptFriendRequest(req, profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to accept request.');
    }
  };

  return (
    <AppShell title={t.pages.friendRequests.title} subtitle={t.pages.friendRequests.subtitle}>
      {!authReady || loading ? (
        <StateView variant="loading" title={t.states.loading} />
      ) : !firebaseUser ? (
        <StateView
          variant="empty"
          title={language === 'so' ? 'Soo gal akoonkaaga' : 'Sign in required'}
          description={t.auth.loginSubtitle}
          actionLabel={t.nav.signIn}
          onAction={() => navigate('/login')}
        />
      ) : (
        <div className="space-y-6 animate-fade-up">
          {error && <StateView variant="error" title={t.states.errorTitle} description={error} />}

          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">
                {language === 'so' ? 'Codsiyada Soo Galay' : 'Incoming Requests'}
              </h2>
              <span className="text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                {incoming.length}
              </span>
            </div>
            {incoming.length === 0 ? (
              <StateView
                variant="empty"
                title={language === 'so' ? 'Ma jiraan codsiyo cusub' : 'No incoming requests'}
              />
            ) : (
              <div className="divide-y divide-[#DCE4F0] dark:divide-[#1D2F4F]">
                {incoming.map((req) => (
                  <div key={req.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <AvatarBadge name={req.fromName} size="md" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{req.fromName}</p>
                        <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">
                          @{req.fromUsername}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button size="sm" variant="teal" onClick={() => void handleAccept(req)}>
                        <Check className="w-3.5 h-3.5" />
                        <span>{language === 'so' ? 'Aqbal' : 'Accept'}</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void declineFriendRequest(req.id)}
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>{language === 'so' ? 'Diid' : 'Decline'}</span>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">
                {language === 'so' ? 'Codsiyada Aad Dirtay' : 'Sent Requests'}
              </h2>
              <span className="text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                {outgoing.length}
              </span>
            </div>
            {outgoing.length === 0 ? (
              <StateView
                variant="empty"
                title={language === 'so' ? 'Ma jiraan codsiyo diran' : 'No pending sent requests'}
              />
            ) : (
              <div className="divide-y divide-[#DCE4F0] dark:divide-[#1D2F4F]">
                {outgoing.map((req) => (
                  <div key={req.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <AvatarBadge name={req.toName} size="md" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{req.toName}</p>
                        <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">
                          @{req.toUsername}
                        </p>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => void cancelFriendRequest(req.id)}
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>{language === 'so' ? 'Jooji' : 'Cancel'}</span>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </AppShell>
  );
}
