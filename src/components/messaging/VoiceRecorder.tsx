import React, { useEffect, useRef, useState } from 'react';
import { Mic, Send, Square, Trash2 } from 'lucide-react';
import { Button } from '../ui/Button';

interface VoiceRecorderProps {
  language: 'so' | 'en';
  disabled?: boolean;
  onSendVoice: (blob: Blob, durationSec: number, waveform: number[]) => Promise<void>;
}

export function VoiceRecorder({ language, disabled, onSendVoice }: VoiceRecorderProps) {
  const [recording, setRecording] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [durationSec, setDurationSec] = useState(0);
  const [waveform, setWaveform] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const samplesRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close();
      }
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const startRecording = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError(
        language === 'so'
          ? 'Browser-kan ma taageero duubista codka.'
          : 'Voice recording is not supported in this browser.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const audioCtx = new AudioContext();
      audioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      const dataArr = new Uint8Array(analyser.frequencyBinCount);

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];
      samplesRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        setRecordedBlob(blob);
        setPreviewUrl(URL.createObjectURL(blob));
        const raw = samplesRef.current;
        const step = Math.max(1, Math.floor(raw.length / 28));
        const normalized: number[] = [];
        for (let i = 0; i < raw.length && normalized.length < 28; i += step) {
          normalized.push(Math.max(12, Math.min(100, raw[i])));
        }
        setWaveform(normalized.length > 0 ? normalized : [25, 45, 70, 50, 35]);
        stream.getTracks().forEach((t) => t.stop());
        if (audioCtx.state !== 'closed') void audioCtx.close();
      };

      recorder.start();
      setRecording(true);
      setDurationSec(0);
      setRecordedBlob(null);
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
      }

      const startTime = Date.now();
      timerRef.current = window.setInterval(() => {
        setDurationSec(Math.floor((Date.now() - startTime) / 1000));
        analyser.getByteFrequencyData(dataArr);
        const avg = dataArr.reduce((a, b) => a + b, 0) / dataArr.length;
        samplesRef.current.push(Math.round((avg / 255) * 100));
      }, 250);
    } catch {
      setError(
        language === 'so'
          ? 'Ogolaanshaha makarafoonka waa la diiday ama lama helin.'
          : 'Microphone permission denied or unavailable.'
      );
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
  };

  const cancelPreview = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setRecordedBlob(null);
    setDurationSec(0);
    setWaveform([]);
  };

  const handleSend = async () => {
    if (!recordedBlob) return;
    setSending(true);
    try {
      await onSendVoice(recordedBlob, Math.max(1, durationSec), waveform);
      cancelPreview();
    } finally {
      setSending(false);
    }
  };

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (error) {
    return (
      <div className="flex items-center gap-2 text-xs text-[#DC2626] dark:text-[#F87171]">
        <span>{error}</span>
        <button type="button" onClick={() => setError(null)} className="underline cursor-pointer">
          {language === 'so' ? 'Xir' : 'Dismiss'}
        </button>
      </div>
    );
  }

  if (recording) {
    return (
      <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#FEF2F2] dark:bg-[#2A0E12] border border-[#FECACA] dark:border-[#7F1D1D]">
        <span className="font-mono text-xs text-[#DC2626] dark:text-[#F87171] tabular-nums">
          {formatDuration(durationSec)}
        </span>
        <Button size="sm" variant="danger" onClick={stopRecording}>
          <Square className="w-3.5 h-3.5" />
          <span>{language === 'so' ? 'Jooji' : 'Stop'}</span>
        </Button>
      </div>
    );
  }

  if (previewUrl && recordedBlob) {
    return (
      <div className="flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-xl bg-[#F4F7FB] dark:bg-[#101E36] border border-[#DCE4F0] dark:border-[#1D2F4F]">
        <audio src={previewUrl} controls className="h-8 max-w-[200px]" />
        <span className="font-mono text-xs tabular-nums text-[#64748B] dark:text-[#94A3B8]">
          {formatDuration(durationSec)}
        </span>
        <Button size="sm" variant="ghost" onClick={cancelPreview} disabled={sending}>
          <Trash2 className="w-3.5 h-3.5" />
        </Button>
        <Button size="sm" variant="teal" onClick={() => void handleSend()} loading={sending}>
          <Send className="w-3.5 h-3.5" />
          <span>{language === 'so' ? 'Dir codka' : 'Send voice'}</span>
        </Button>
      </div>
    );
  }

  return (
    <Button
      type="button"
      size="sm"
      variant="secondary"
      disabled={disabled}
      onClick={() => void startRecording()}
      title={language === 'so' ? 'Duub fariin cod ah' : 'Record voice message'}
    >
      <Mic className="w-4 h-4 text-[#0D9488] dark:text-[#14B8A6]" />
      <span className="hidden sm:inline">{language === 'so' ? 'Cod' : 'Voice'}</span>
    </Button>
  );
}
