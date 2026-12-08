type JsQr = typeof import('jsqr').default;

export interface WebScannerOptions {
  /** Longest side (px) frames are downscaled to before decoding. */
  maxDecodeSize?: number;
  /** Minimum ms between decode attempts. */
  intervalMs?: number;
}

/**
 * Browser fallback QR scanner: getUserMedia + jsQR on a downscaled, throttled frame loop.
 * Used on the web/PWA; native Android/iOS uses ML Kit (see QrScannerService).
 */
export class WebQrScanner {
  private stream: MediaStream | null = null;
  private frameId: number | null = null;
  private lastDecode = 0;
  private readonly canvas = document.createElement('canvas');
  private readonly maxDecodeSize: number;
  private readonly intervalMs: number;
  private jsQR: JsQr | null = null;

  constructor(options: WebScannerOptions = {}) {
    this.maxDecodeSize = options.maxDecodeSize ?? 640;
    this.intervalMs = options.intervalMs ?? 150;
  }

  static isSupported(): boolean {
    return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
  }

  get active(): boolean {
    return this.stream !== null;
  }

  /** Starts the camera into `video`; calls `onResult` once with the first decoded QR payload. */
  async start(video: HTMLVideoElement, onResult: (data: string) => void): Promise<void> {
    if (!WebQrScanner.isSupported()) {
      throw new Error('Camera access is unavailable in this browser. Use manual lookup instead.');
    }
    this.stop();
    // Lazy-load the decoder (~130 kB) only when the camera is actually used.
    this.jsQR ??= (await import('jsqr')).default;
    this.stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false
    });
    video.srcObject = this.stream;
    video.setAttribute('playsinline', 'true');
    await video.play();

    const loop = (ts: number) => {
      if (!this.stream) return;
      if (ts - this.lastDecode >= this.intervalMs && video.readyState >= video.HAVE_ENOUGH_DATA) {
        this.lastDecode = ts;
        const data = this.decodeFrame(video);
        if (data) {
          this.stop(video);
          onResult(data);
          return;
        }
      }
      this.frameId = requestAnimationFrame(loop);
    };
    this.frameId = requestAnimationFrame(loop);
  }

  stop(video?: HTMLVideoElement): void {
    if (this.frameId !== null) {
      cancelAnimationFrame(this.frameId);
      this.frameId = null;
    }
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    if (video) video.srcObject = null;
  }

  private decodeFrame(video: HTMLVideoElement): string | null {
    const { videoWidth: w, videoHeight: h } = video;
    if (!w || !h) return null;
    const scale = Math.min(1, this.maxDecodeSize / Math.max(w, h));
    const tw = Math.round(w * scale);
    const th = Math.round(h * scale);
    if (this.canvas.width !== tw) this.canvas.width = tw;
    if (this.canvas.height !== th) this.canvas.height = th;
    const ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx || !this.jsQR) return null;
    ctx.drawImage(video, 0, 0, tw, th);
    const img = ctx.getImageData(0, 0, tw, th);
    const result = this.jsQR(img.data, tw, th, { inversionAttempts: 'dontInvert' });
    return result?.data?.trim() || null;
  }
}
