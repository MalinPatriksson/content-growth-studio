const maxTranscriptionMs = 120_000;
const maxAudioBytes = 3_500_000;

export type VideoPreview = {
  thumbnail: Blob;
  audio: Blob | null;
  audioError: string | null;
  audioTruncated: boolean;
};

type LoadedVideo = { video: HTMLVideoElement; objectUrl: string | null };

function waitForEvent(target: EventTarget, name: string, timeoutMs = 15_000) {
  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error("Videon tog för lång tid att läsa."));
    }, timeoutMs);
    const onEvent = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error("Videon kunde inte läsas i webbläsaren."));
    };
    const cleanup = () => {
      window.clearTimeout(timer);
      target.removeEventListener(name, onEvent);
      target.removeEventListener("error", onError);
    };
    target.addEventListener(name, onEvent, { once: true });
    target.addEventListener("error", onError, { once: true });
  });
}

function canvasBlob(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Videons bildruta kunde inte sparas."));
    }, "image/jpeg", 0.84);
  });
}

async function loadVideo(source: Blob | string): Promise<LoadedVideo> {
  const objectUrl = typeof source === "string" ? null : URL.createObjectURL(source);
  const video = document.createElement("video");
  video.preload = "auto";
  video.playsInline = true;
  video.crossOrigin = objectUrl ? null : "anonymous";
  const sourceUrl = typeof source === "string" ? source : objectUrl;
  if (!sourceUrl) throw new Error("Videon kunde inte öppnas.");
  video.src = sourceUrl;
  video.load();
  try {
    if (video.readyState < 1) await waitForEvent(video, "loadedmetadata");
    if (!video.videoWidth || !video.videoHeight) throw new Error("Videon saknar en läsbar bildruta.");
    return { video, objectUrl };
  } catch (error) {
    video.removeAttribute("src");
    video.load();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

async function readThumbnail(video: HTMLVideoElement) {
  const targetTime = Number.isFinite(video.duration) && video.duration > 0
    ? Math.min(video.duration * 0.4, Math.max(0, video.duration - 0.1))
    : 0;
  if (targetTime > 0) {
    const seeked = waitForEvent(video, "seeked");
    video.currentTime = targetTime;
    await seeked;
  } else if (video.readyState < 2) {
    await waitForEvent(video, "loadeddata");
  }

  const scale = Math.min(1, 640 / video.videoWidth, 640 / video.videoHeight);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
  canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Videons bildruta kunde inte läsas.");
  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvasBlob(canvas);
}

async function captureAudio(video: HTMLVideoElement): Promise<Pick<VideoPreview, "audio" | "audioError" | "audioTruncated">> {
  if (!("AudioContext" in window) || !("MediaRecorder" in window)) {
    return { audio: null, audioError: "Webbläsaren kan inte läsa ljudet automatiskt.", audioTruncated: false };
  }

  let audioContext: AudioContext | null = null;
  let audioStream: MediaStream | null = null;
  let recorder: MediaRecorder | null = null;
  let timer: number | undefined;
  let truncated = false;
  try {
    audioContext = new AudioContext();
    const source = audioContext.createMediaElementSource(video);
    const destination = audioContext.createMediaStreamDestination();
    audioStream = destination.stream;
    source.connect(destination);
    await audioContext.resume();

    const preferredType = ["audio/webm;codecs=opus", "audio/mp4"].find((type) => MediaRecorder.isTypeSupported(type));
    recorder = preferredType ? new MediaRecorder(audioStream, { mimeType: preferredType }) : new MediaRecorder(audioStream);
    const chunks: Blob[] = [];
    recorder.addEventListener("dataavailable", (event) => {
      if (event.data.size) chunks.push(event.data);
    });

    const stopped = new Promise<void>((resolve, reject) => {
      recorder?.addEventListener("stop", () => resolve(), { once: true });
      recorder?.addEventListener("error", () => reject(new Error("Ljudet kunde inte läsas.")), { once: true });
      video.addEventListener("ended", () => resolve(), { once: true });
      timer = window.setTimeout(() => {
        truncated = true;
        video.pause();
        resolve();
      }, maxTranscriptionMs);
    });

    recorder.start(250);
    video.currentTime = 0;
    await video.play();
    await stopped;
    if (timer !== undefined) window.clearTimeout(timer);

    if (recorder.state !== "inactive") {
      await new Promise<void>((resolve) => {
        recorder?.addEventListener("stop", () => resolve(), { once: true });
        recorder?.stop();
      });
    }

    const audio = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
    if (!audio.size) return { audio: null, audioError: "Ljudspåret saknas eller är tomt.", audioTruncated: truncated };
    if (audio.size > maxAudioBytes) return { audio: null, audioError: "Ljudspåret är för stort för automatisk transkribering.", audioTruncated: truncated };
    return { audio, audioError: null, audioTruncated: truncated };
  } catch {
    return { audio: null, audioError: "Webbläsaren kunde inte läsa ljudet automatiskt.", audioTruncated: truncated };
  } finally {
    if (timer !== undefined) window.clearTimeout(timer);
    video.pause();
    audioStream?.getTracks().forEach((track) => track.stop());
    if (audioContext && audioContext.state !== "closed") await audioContext.close();
  }
}

export async function captureVideoThumbnail(source: Blob | string): Promise<Blob> {
  const { video, objectUrl } = await loadVideo(source);
  try {
    return await readThumbnail(video);
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

export async function captureVideoPreview(source: Blob | string): Promise<VideoPreview> {
  const { video, objectUrl } = await loadVideo(source);
  try {
    const thumbnail = await readThumbnail(video);
    const audioResult = await captureAudio(video);
    return { thumbnail, ...audioResult };
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}
