import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  RemoteParticipant,
  RemoteTrack,
  Room,
  RoomEvent,
  Track,
} from 'livekit-client';
import { auth } from '../../lib/firebase';
import { Button } from '../ui/Button';
import { StateView } from '../ui/StateView';

interface LiveKitRoomPanelProps {
  roomName: string;
  participantName: string;
  initialVideo: boolean;
  isHost?: boolean;
  language: 'so' | 'en';
  onLeave: (durationSec: number) => void;
}

interface RemoteTile {
  identity: string;
  name: string;
  videoTrack: RemoteTrack | null;
}

export function LiveKitRoomPanel({
  roomName,
  participantName,
  initialVideo,
  isHost = false,
  language,
  onLeave,
}: LiveKitRoomPanelProps) {
  const [status, setStatus] = useState<'connecting' | 'connected' | 'error'>('connecting');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [micEnabled, setMicEnabled] = useState(true);
  const [camEnabled, setCamEnabled] = useState(initialVideo);
  const [screenEnabled, setScreenEnabled] = useState(false);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [remoteTiles, setRemoteTiles] = useState<RemoteTile[]>([]);

  const roomRef = useRef<Room | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioContainerRef = useRef<HTMLDivElement | null>(null);
  const startMsRef = useRef<number>(Date.now());

  useEffect(() => {
    let active = true;
    const room = new Room();
    roomRef.current = room;

    const syncTiles = () => {
      const tiles: RemoteTile[] = [];
      room.remoteParticipants.forEach((p: RemoteParticipant) => {
        let videoTrack: RemoteTrack | null = null;
        p.trackPublications.forEach((pub) => {
          if (pub.track && pub.track.kind === Track.Kind.Video) {
            videoTrack = pub.track;
          }
        });
        tiles.push({
          identity: p.identity,
          name: p.name || p.identity,
          videoTrack,
        });
      });
      setRemoteTiles(tiles);
    };

    room.on(RoomEvent.ParticipantConnected, syncTiles);
    room.on(RoomEvent.ParticipantDisconnected, syncTiles);
    room.on(RoomEvent.TrackSubscribed, (track) => {
      if (track.kind === Track.Kind.Audio && remoteAudioContainerRef.current) {
        const el = track.attach();
        el.muted = speakerMuted;
        remoteAudioContainerRef.current.appendChild(el);
      }
      syncTiles();
    });
    room.on(RoomEvent.TrackUnsubscribed, (track) => {
      track.detach().forEach((el) => el.remove());
      syncTiles();
    });

    const connectRoom = async () => {
      try {
        const tokenId = await auth.currentUser?.getIdToken();
        if (!tokenId) throw new Error('Authentication required.');

        const res = await fetch('/api/livekit/token', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenId}`,
          },
          body: JSON.stringify({ roomName, participantName, isHost }),
        });

        const data = (await res.json()) as {
          token?: string;
          url?: string;
          error?: string;
        };
        if (!res.ok || !data.token || !data.url) {
          throw new Error(data.error || 'LiveKit server unavailable.');
        }

        await room.connect(data.url, data.token);
        if (!active) {
          await room.disconnect();
          return;
        }

        await room.localParticipant.setMicrophoneEnabled(true);
        if (initialVideo) {
          await room.localParticipant.setCameraEnabled(true);
          room.localParticipant.videoTrackPublications.forEach((pub) => {
            if (pub.track && localVideoRef.current) {
              pub.track.attach(localVideoRef.current);
            }
          });
        }

        startMsRef.current = Date.now();
        setStatus('connected');
        syncTiles();
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Unable to connect to LiveKit.');
      }
    };

    void connectRoom();

    const timer = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startMsRef.current) / 1000));
    }, 1000);

    return () => {
      active = false;
      window.clearInterval(timer);
      void room.disconnect();
    };
  }, [roomName, participantName, initialVideo, isHost]);

  useEffect(() => {
    if (!remoteAudioContainerRef.current) return;
    const audios = remoteAudioContainerRef.current.querySelectorAll('audio');
    audios.forEach((a) => {
      a.muted = speakerMuted;
    });
  }, [speakerMuted]);

  const toggleMic = async () => {
    const room = roomRef.current;
    if (!room) return;
    const next = !micEnabled;
    await room.localParticipant.setMicrophoneEnabled(next);
    setMicEnabled(next);
  };

  const toggleCam = async () => {
    const room = roomRef.current;
    if (!room) return;
    const next = !camEnabled;
    await room.localParticipant.setCameraEnabled(next);
    setCamEnabled(next);
    if (next && localVideoRef.current) {
      room.localParticipant.videoTrackPublications.forEach((pub) => {
        if (pub.track && localVideoRef.current) {
          pub.track.attach(localVideoRef.current);
        }
      });
    }
  };

  const toggleScreenShare = async () => {
    const room = roomRef.current;
    if (!room) return;
    try {
      const next = !screenEnabled;
      await room.localParticipant.setScreenShareEnabled(next);
      setScreenEnabled(next);
    } catch {
      setErrorMsg(
        language === 'so'
          ? 'Wadaagga shaashadda lagama taageero qalabkan.'
          : 'Screen sharing is not supported or was cancelled.'
      );
    }
  };

  const handleLeave = () => {
    const sec = Math.floor((Date.now() - startMsRef.current) / 1000);
    void roomRef.current?.disconnect();
    onLeave(sec);
  };

  const mins = Math.floor(elapsedSec / 60);
  const secs = elapsedSec % 60;

  if (status === 'error') {
    return (
      <div className="space-y-4">
        <StateView
          variant="error"
          title={language === 'so' ? 'LiveKit Diyaar Ma Aha' : 'LiveKit Connection Unavailable'}
          description={errorMsg || undefined}
          actionLabel={language === 'so' ? 'Xir' : 'Close'}
          onAction={handleLeave}
        />
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-[#060D1A] text-[#F1F5F9] border border-[#1D2F4F] p-4 sm:p-5 space-y-4">
      <div ref={remoteAudioContainerRef} className="hidden" />

      <div className="flex items-center justify-between gap-4 border-b border-[#1D2F4F] pb-3">
        <div>
          <p className="text-sm font-semibold">{roomName}</p>
          <p className="text-xs text-[#94A3B8]">
            {status === 'connecting'
              ? language === 'so'
                ? 'Waa lagu xirayaa...'
                : 'Connecting...'
              : `${remoteTiles.length + 1} ${language === 'so' ? 'qof' : 'participants'}`}
          </p>
        </div>
        <span className="font-mono text-xs tabular-nums text-[#14B8A6]">
          {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-h-[220px]">
        <div className="relative rounded-xl bg-[#0B1528] border border-[#1D2F4F] overflow-hidden min-h-[180px] flex items-center justify-center">
          <video
            ref={localVideoRef}
            autoPlay
            muted
            playsInline
            className={`w-full h-full object-cover ${camEnabled ? '' : 'hidden'}`}
          />
          {!camEnabled && (
            <span className="text-xs text-[#94A3B8]">
              {participantName} ({language === 'so' ? 'Adiga' : 'You'})
            </span>
          )}
        </div>

        {remoteTiles.length === 0 ? (
          <div className="rounded-xl bg-[#0B1528] border border-[#1D2F4F] min-h-[180px] flex items-center justify-center p-4 text-xs text-[#94A3B8]">
            {language === 'so'
              ? 'Waxaa la sugayaa ka qaybgalayaasha kale...'
              : 'Waiting for other participants to join...'}
          </div>
        ) : (
          remoteTiles.map((tile) => (
            <RemoteVideoBox key={tile.identity} tile={tile} />
          ))
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
        <Button size="sm" variant={micEnabled ? 'secondary' : 'danger'} onClick={() => void toggleMic()}>
          {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
          <span>{micEnabled ? 'Mic On' : 'Muted'}</span>
        </Button>

        <Button size="sm" variant={camEnabled ? 'secondary' : 'danger'} onClick={() => void toggleCam()}>
          {camEnabled ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
          <span>{camEnabled ? 'Camera On' : 'Camera Off'}</span>
        </Button>

        <Button
          size="sm"
          variant={speakerMuted ? 'danger' : 'secondary'}
          onClick={() => setSpeakerMuted(!speakerMuted)}
        >
          {speakerMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          <span>{speakerMuted ? 'Speaker Off' : 'Speaker On'}</span>
        </Button>

        <Button
          size="sm"
          variant={screenEnabled ? 'teal' : 'secondary'}
          onClick={() => void toggleScreenShare()}
        >
          <MonitorUp className="w-4 h-4" />
          <span>{language === 'so' ? 'Shaashad' : 'Share Screen'}</span>
        </Button>

        <Button size="sm" variant="danger" onClick={handleLeave}>
          <PhoneOff className="w-4 h-4" />
          <span>{language === 'so' ? 'Dhamee' : 'End'}</span>
        </Button>
      </div>
    </div>
  );
}

function RemoteVideoBox({ tile }: { tile: RemoteTile }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !tile.videoTrack) return;
    tile.videoTrack.attach(el);
    return () => {
      tile.videoTrack?.detach(el);
    };
  }, [tile.videoTrack]);

  return (
    <div className="relative rounded-xl bg-[#0B1528] border border-[#1D2F4F] overflow-hidden min-h-[180px] flex items-center justify-center">
      {tile.videoTrack ? (
        <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
      ) : (
        <span className="text-xs text-[#94A3B8]">{tile.name}</span>
      )}
      <span className="absolute bottom-2 left-2 text-[11px] bg-black/60 px-2 py-0.5 rounded-md">
        {tile.name}
      </span>
    </div>
  );
}
