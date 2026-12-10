"use client";

// Daily Practice → Speaking. Record audio or video (MediaRecorder) while the Web Speech API
// transcribes live, or upload a recording for server transcription. Recordings stay on this
// device; only the transcript and duration are sent for scoring (P8).
import { Circle, Download, Mic, RefreshCw, Square, Upload, Video } from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
} from "react";
import { ErrorAlert, Spinner } from "@/components/kit";
import { getRecognition, type Recognition } from "@/components/quiz/speech";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage } from "@/lib/client/api";
import { notifyPractised } from "@/lib/client/events";

type Topic = {
  id: string;
  text: string;
  kind: "behavioral" | "technical" | "opinion";
  targetDurationSec: number;
  hint: string;
};
type Recent = {
  id: string;
  topic: string;
  overall: number;
  wpm: number;
  fillerCount: number;
  mode: string;
  createdAt: string;
};
type Scores = { structure: number; relevance: number; clarity: number; length: number };
type Result = {
  attempt: {
    overall: number;
    scores: Scores;
    wpm: number;
    durationSec: number;
    fillerCount: number;
    fillers: Record<string, number>;
    structureDetected: "STAR" | "CRE" | "none";
    missingParts: string[];
    restructured: string;
    tips: string[];
  };
  scoredBy: "ai" | "heuristic";
  aiNote: string | null;
  streak: { current: number } | null;
};
type Mode = "audio" | "video" | "upload";

const MAX_SECONDS = 300;
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const STRUCTURE_FOR: Record<Topic["kind"], string> = {
  behavioral: "STAR: Situation, Task, Action, Result",
  technical: "Claim, Reason, Example",
  opinion: "Claim, Reason, Example",
};
const SCORE_LABELS: Record<keyof Scores, string> = {
  structure: "Structure",
  relevance: "Relevance",
  clarity: "Clarity",
  length: "Length",
};

const noopSubscribe = () => () => undefined;

function clock(sec: number): string {
  return `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
}

function pickMime(video: boolean): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  const options = video
    ? ["video/webm;codecs=vp8,opus", "video/webm", "video/mp4"]
    : ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
  return options.find((m) => MediaRecorder.isTypeSupported(m));
}

export function SpeakingPractice() {
  const [shift, setShift] = useState(0);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [recent, setRecent] = useState<Recent[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [mode, setMode] = useState<Mode>("audio");
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [durationSec, setDurationSec] = useState<number | null>(null);
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [mediaIsVideo, setMediaIsVideo] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [transcript, setTranscript] = useState("");
  const [interim, setInterim] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const recordersRef = useRef<MediaRecorder[]>([]);
  const recognitionRef = useRef<Recognition | null>(null);
  const recordingRef = useRef(false);
  const startedAtRef = useRef(0);
  const previewRef = useRef<HTMLVideoElement | null>(null);

  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey((k) => k + 1);

  useEffect(() => {
    let cancelled = false;
    api<{ topic: Topic; recent: Recent[] }>(`/api/speaking?shift=${shift}`).then(
      (data) => {
        if (cancelled) return;
        setLoadError(null);
        setTopic(data.topic);
        setRecent(data.recent);
      },
      (err: unknown) => {
        if (!cancelled) setLoadError(errorMessage(err));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [shift, reloadKey]);

  // Web Speech support is a browser fact; assume yes during server rendering.
  const speechSupported = useSyncExternalStore(
    noopSubscribe,
    () => getRecognition() !== null,
    () => true,
  );

  const releaseMedia = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  // Stop everything if the component unmounts mid-recording.
  useEffect(
    () => () => {
      recordingRef.current = false;
      recognitionRef.current?.stop();
      recordersRef.current.forEach((r) => r.state !== "inactive" && r.stop());
      releaseMedia();
    },
    [releaseMedia],
  );

  useEffect(() => {
    if (!recording) return;
    const id = window.setInterval(() => {
      const sec = (Date.now() - startedAtRef.current) / 1000;
      setElapsed(sec);
      if (sec >= MAX_SECONDS) stop();
    }, 250);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stop is stable for this purpose
  }, [recording]);

  function resetTake() {
    if (mediaUrl) URL.revokeObjectURL(mediaUrl);
    setMediaUrl(null);
    setAudioBlob(null);
    setTranscript("");
    setInterim("");
    setDurationSec(null);
    setElapsed(0);
    setResult(null);
    setError(null);
  }

  function startRecognition() {
    const rec = getRecognition();
    if (!rec) return;
    recognitionRef.current = rec;
    rec.onresult = (event) => {
      let finalText = "";
      let interimText = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const res = event.results[i];
        if (!res) continue;
        const text = res[0]?.transcript ?? "";
        if (res.isFinal) finalText += text;
        else interimText += text;
      }
      if (finalText) setTranscript((t) => `${t} ${finalText}`.trim());
      setInterim(interimText);
    };
    // Chrome ends recognition after silence; restart while still recording.
    rec.onend = () => {
      if (recordingRef.current) {
        try {
          rec.start();
        } catch {
          /* already started */
        }
      }
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed") setError("Microphone access was blocked for speech-to-text.");
    };
    try {
      rec.start();
    } catch {
      /* ignore */
    }
  }

  async function start() {
    resetTake();
    const video = mode === "video";
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("This browser can't record. Use Chrome or Edge, upload a file, or type your answer.");
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true, video });
    } catch {
      setError(
        video
          ? "Camera or microphone permission was denied. Allow access in the address bar and try again."
          : "Microphone permission was denied. Allow access in the address bar and try again.",
      );
      return;
    }
    streamRef.current = stream;
    if (video && previewRef.current) {
      previewRef.current.srcObject = stream;
      void previewRef.current.play().catch(() => undefined);
    }

    const mainChunks: Blob[] = [];
    const audioChunks: Blob[] = [];
    const mainMime = pickMime(video);
    const main = new MediaRecorder(stream, mainMime ? { mimeType: mainMime } : undefined);
    main.ondataavailable = (e) => e.data.size > 0 && mainChunks.push(e.data);
    main.onstop = () => {
      const blob = new Blob(mainChunks, { type: main.mimeType || mainMime || "" });
      setMediaUrl(URL.createObjectURL(blob));
      setMediaIsVideo(video);
      if (!video) setAudioBlob(blob);
    };
    const recorders = [main];
    // For video, also keep an audio-only track: small enough to upload for transcription.
    if (video) {
      const audioMime = pickMime(false);
      const audioOnly = new MediaRecorder(
        new MediaStream(stream.getAudioTracks()),
        audioMime ? { mimeType: audioMime } : undefined,
      );
      audioOnly.ondataavailable = (e) => e.data.size > 0 && audioChunks.push(e.data);
      audioOnly.onstop = () =>
        setAudioBlob(new Blob(audioChunks, { type: audioOnly.mimeType || audioMime || "" }));
      recorders.push(audioOnly);
    }
    recordersRef.current = recorders;
    recorders.forEach((r) => r.start(1000));
    startedAtRef.current = Date.now();
    recordingRef.current = true;
    setRecording(true);
    startRecognition();
  }

  function stop() {
    if (!recordingRef.current) return;
    recordingRef.current = false;
    setRecording(false);
    setDurationSec(Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000)));
    recognitionRef.current?.stop();
    recordersRef.current.forEach((r) => r.state !== "inactive" && r.stop());
    if (previewRef.current) previewRef.current.srcObject = null;
    releaseMedia();
    setInterim("");
  }

  async function transcribeBlob(blob: Blob, name: string) {
    if (!topic) return;
    if (blob.size > MAX_UPLOAD_BYTES) {
      setError("That recording is over 4 MB. Record a shorter answer, or type what you said.");
      return;
    }
    setBusy("Transcribing your recording...");
    setError(null);
    try {
      const form = new FormData();
      form.append("file", new File([blob], name, { type: blob.type }));
      form.append("topicId", topic.id);
      const { transcript: text } = await api<{ transcript: string }>("/api/speaking/transcribe", {
        form,
      });
      setTranscript(text);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  function onUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    resetTake();
    if (!/^(audio|video)\//.test(file.type)) {
      setError("Choose an audio or video file.");
      return;
    }
    const url = URL.createObjectURL(file);
    setMediaUrl(url);
    setMediaIsVideo(file.type.startsWith("video/"));
    // Read the duration from the file's metadata.
    const probe = document.createElement(file.type.startsWith("video/") ? "video" : "audio");
    probe.preload = "metadata";
    probe.onloadedmetadata = () => {
      if (Number.isFinite(probe.duration)) setDurationSec(Math.max(1, Math.round(probe.duration)));
    };
    probe.src = url;
    void transcribeBlob(file, file.name);
  }

  async function submit() {
    if (!topic) return;
    setBusy("Scoring your answer...");
    setError(null);
    try {
      const recorded = mediaUrl !== null;
      const res = await api<Result>("/api/speaking", {
        body: {
          topicId: topic.id,
          transcript: transcript.trim(),
          durationSec,
          mode: recorded ? mode : "typed",
        },
      });
      setResult(res);
      notifyPractised();
      reload();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  if (loadError) return <ErrorAlert message={loadError} onRetry={reload} />;
  if (!topic) return <Spinner label="Picking today's topic..." />;

  const words = transcript.trim() ? transcript.trim().split(/\s+/).length : 0;

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">Topic of the day</Badge>
            <Badge variant="outline">{STRUCTURE_FOR[topic.kind]}</Badge>
            <Badge variant="outline">Aim for about {clock(topic.targetDurationSec)}</Badge>
          </div>
          <CardTitle className="mt-2 text-xl leading-snug">{topic.text}</CardTitle>
          <CardDescription>{topic.hint}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button
            variant="ghost"
            size="sm"
            disabled={recording || busy !== null}
            onClick={() => {
              resetTake();
              setShift((s) => s + 1);
            }}
          >
            <RefreshCw className="size-4" aria-hidden />
            Different topic
          </Button>
        </CardContent>
      </Card>

      {result ? (
        <SpeakingResult
          result={result}
          onRetry={resetTake}
          onNext={() => {
            resetTake();
            setShift((s) => s + 1);
          }}
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Your answer</CardTitle>
            <CardDescription>
              Record your voice or yourself on camera, upload a recording, or type. Recordings stay
              on your device; only the transcript is sent for scoring.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="How to answer">
              {(
                [
                  { id: "audio", label: "Voice", icon: Mic },
                  { id: "video", label: "Video", icon: Video },
                  { id: "upload", label: "Upload file", icon: Upload },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={mode === id}
                  disabled={recording}
                  onClick={() => setMode(id)}
                  className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${
                    mode === id ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"
                  }`}
                >
                  <Icon className="size-4" aria-hidden />
                  {label}
                </button>
              ))}
            </div>

            {mode !== "upload" ? (
              <div className="flex flex-col gap-3">
                {mode === "video" && (
                  <video
                    ref={previewRef}
                    muted
                    playsInline
                    className={`bg-muted aspect-video w-full max-w-md rounded-lg object-cover ${
                      recording ? "" : "hidden"
                    }`}
                  />
                )}
                <div className="flex flex-wrap items-center gap-3">
                  {recording ? (
                    <Button variant="destructive" onClick={stop}>
                      <Square className="size-4" aria-hidden />
                      Stop
                    </Button>
                  ) : (
                    <Button onClick={() => void start()} disabled={busy !== null}>
                      <Circle className="size-4 fill-current" aria-hidden />
                      {mediaUrl ? "Record again" : "Start recording"}
                    </Button>
                  )}
                  {recording && (
                    <span className="flex items-center gap-2 text-sm font-medium tabular-nums" role="status">
                      <span className="size-2.5 animate-pulse rounded-full bg-red-500" aria-hidden />
                      {clock(elapsed)} / {clock(topic.targetDurationSec)}
                    </span>
                  )}
                </div>
                {!speechSupported && (
                  <p className="text-muted-foreground text-sm">
                    Live speech-to-text needs Chrome or Edge. After recording, use “Transcribe
                    recording”, or type what you said.
                  </p>
                )}
              </div>
            ) : (
              <label className="hover:bg-muted flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed p-6 text-center text-sm">
                <Upload className="text-muted-foreground size-5" aria-hidden />
                <span className="font-medium">Choose an audio or video file (under 4 MB)</span>
                <span className="text-muted-foreground">
                  Tip: a phone voice note works well. Long videos are too large; use Voice instead.
                </span>
                <input
                  type="file"
                  accept="audio/*,video/*"
                  className="sr-only"
                  onChange={onUpload}
                />
              </label>
            )}

            {mediaUrl && !recording && (
              <div className="flex flex-col gap-2">
                <p className="text-sm font-medium">Play it back. How did you sound?</p>
                {mediaIsVideo ? (
                  <video src={mediaUrl} controls playsInline className="w-full max-w-md rounded-lg" />
                ) : (
                  <audio src={mediaUrl} controls className="w-full max-w-md" />
                )}
                <div className="flex flex-wrap gap-2">
                  {mode !== "upload" && (
                    <a
                      href={mediaUrl}
                      download="proofprep-speaking.webm"
                      className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-sm underline"
                    >
                      <Download className="size-3.5" aria-hidden />
                      Save recording
                    </a>
                  )}
                  {mode !== "upload" && audioBlob && !transcript.trim() && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy !== null}
                      onClick={() => void transcribeBlob(audioBlob, "recording.webm")}
                    >
                      Transcribe recording
                    </Button>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <label htmlFor="speaking-transcript" className="text-sm font-medium">
                Transcript{" "}
                <span className="text-muted-foreground font-normal">
                  (fix any words the speech-to-text got wrong)
                </span>
              </label>
              <Textarea
                id="speaking-transcript"
                rows={6}
                value={recording && interim ? `${transcript} ${interim}`.trim() : transcript}
                readOnly={recording}
                onChange={(e) => setTranscript(e.target.value)}
                placeholder={recording ? "Listening..." : "Your words appear here as you speak, or type them."}
              />
              <p className="text-muted-foreground text-xs">
                {words} words{durationSec ? ` · ${clock(durationSec)}` : ""}
              </p>
            </div>

            {error && <ErrorAlert message={error} />}
            {busy && <Spinner label={busy} />}

            <Button
              className="self-start"
              disabled={recording || busy !== null || words < 15}
              onClick={() => void submit()}
            >
              Score my answer
            </Button>
          </CardContent>
        </Card>
      )}

      {recent.length > 0 && (
        <section aria-labelledby="recent-speaking">
          <h2 id="recent-speaking" className="mb-3 text-lg font-semibold">
            Recent speaking practice
          </h2>
          <ul className="divide-y rounded-xl border">
            {recent.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                <span className="min-w-0 flex-1 truncate">{r.topic}</span>
                <span className="text-muted-foreground tabular-nums">
                  {r.wpm} wpm · {r.fillerCount} fillers ·{" "}
                  {new Date(r.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                </span>
                <span className="w-14 text-right font-semibold tabular-nums">
                  {Math.round(r.overall)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function SpeakingResult({
  result,
  onRetry,
  onNext,
}: {
  result: Result;
  onRetry: () => void;
  onNext: () => void;
}) {
  const a = result.attempt;
  const fillers = Object.entries(a.fillers).sort((x, y) => y[1] - x[1]);
  const pace = a.wpm < 100 ? "a bit slow" : a.wpm > 170 ? "a bit fast" : "a comfortable pace";
  return (
    <Card>
      <CardHeader>
        <CardDescription>Your score</CardDescription>
        <CardTitle className="text-4xl tabular-nums">{Math.round(a.overall)} / 100</CardTitle>
        {result.streak && (
          <p className="text-sm text-orange-600">
            Streak: {result.streak.current} day{result.streak.current === 1 ? "" : "s"}
          </p>
        )}
        {result.scoredBy === "heuristic" && (
          <p className="text-muted-foreground text-sm">
            Scored with a basic checker because the AI was unavailable{result.aiNote ? `: ${result.aiNote}` : "."}
          </p>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <div className="grid gap-3 sm:grid-cols-2">
          {(Object.keys(SCORE_LABELS) as Array<keyof Scores>).map((k) => (
            <div key={k}>
              <div className="flex justify-between text-sm">
                <span>{SCORE_LABELS[k]}</span>
                <span className="tabular-nums">{a.scores[k]} / 5</span>
              </div>
              <div className="bg-muted mt-1 h-2 rounded-full">
                <div className="bg-primary h-2 rounded-full" style={{ width: `${(a.scores[k] / 5) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
        <div className="grid gap-3 text-sm sm:grid-cols-3">
          <div className="rounded-lg border p-3">
            <p className="text-muted-foreground">Pace</p>
            <p className="font-medium">{a.wpm} words/min, {pace}</p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-muted-foreground">Filler words</p>
            <p className="font-medium">
              {a.fillerCount === 0
                ? "None. Nice."
                : fillers.map(([w, n]) => `“${w}” ×${n}`).join(", ")}
            </p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-muted-foreground">Structure</p>
            <p className="font-medium">
              {a.structureDetected === "none" ? "Not detected" : a.structureDetected}
              {a.missingParts.length > 0 && ` · missing ${a.missingParts.join(", ")}`}
            </p>
          </div>
        </div>
        {a.tips.length > 0 && (
          <div>
            <h3 className="mb-1 font-medium">Tips</h3>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {a.tips.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
        )}
        {a.restructured && (
          <div>
            <h3 className="mb-1 font-medium">Your answer, restructured</h3>
            <p className="bg-muted/50 rounded-lg p-3 text-sm whitespace-pre-line">{a.restructured}</p>
            <p className="text-muted-foreground mt-1 text-xs">
              Built only from what you said. Fill the [placeholders] with your own facts.
            </p>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button onClick={onRetry}>Record it again</Button>
          <Button variant="outline" onClick={onNext}>
            Next topic
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
