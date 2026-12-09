/**
 * Media controls: the piece that is playing appears on the lock screen, in the browser's media
 * hub and on a watch, and the play, pause, next and previous keys of a keyboard or a pair of
 * headphones work (the Media Session API).
 *
 * The organ's sound comes from Web Audio alone, and not every browser gives such a page a
 * media session (Firefox does not; iOS only does while it counts the page as playing media).
 * So a second, inaudible sound plays beside it in an ordinary <audio> element for as long as a
 * piece is playing. That element is what the system sees: it holds the session, and when the
 * system pauses it (a phone call, headphones pulled out, another app starting to play) the
 * piece pauses with it.
 *
 * The app owns all playback state. It calls `hold()` inside the gesture that starts a piece
 * and `update()` whenever the state changes; this module never decides anything by itself.
 */

const ANCHOR_SECONDS = 10;  // Chrome only shows controls for media longer than five seconds
const ARTWORK = [{ src: new URL('../assets/artwork-512.jpg', import.meta.url).href, sizes: '512x512', type: 'image/jpeg' }];

/**
 * A WAV file of noise one step either side of zero (90 dB below full scale, far under what any
 * loudspeaker turns into sound). True silence will not do: Firefox only gives media keys to
 * something it measures as audible. It is made at the audio context's own sample rate, because
 * iOS has been known to switch the output's rate to that of whatever media starts playing.
 */
function quietWavUrl(sampleRate) {
  const frames = Math.round(sampleRate * ANCHOR_SECONDS);
  const bytes = new ArrayBuffer(44 + frames * 2);
  const view = new DataView(bytes);
  const text = (at, s) => { for (let i = 0; i < s.length; i++) view.setUint8(at + i, s.charCodeAt(i)); };
  text(0, 'RIFF'); view.setUint32(4, 36 + frames * 2, true); text(8, 'WAVE');
  text(12, 'fmt '); view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);              // PCM
  view.setUint16(22, 1, true);              // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // bytes a second
  view.setUint16(32, 2, true);              // bytes a frame
  view.setUint16(34, 16, true);             // bits a sample
  text(36, 'data'); view.setUint32(40, frames * 2, true);
  let seed = 22222;
  for (let i = 0; i < frames; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    view.setInt16(44 + i * 2, seed >>> 31 ? 1 : -1, true);
  }
  return URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }));
}

export class MediaControls {
  /**
   * @param {object} handlers  onPlay, onPause, onNext, onPrevious, onSeek(seconds): what the
   *                           system's buttons do. Each is the same call as the button on screen.
   */
  constructor(handlers) {
    this.handlers = handlers;
    this.session = typeof navigator !== 'undefined' && 'mediaSession' in navigator ? navigator.mediaSession : null;
    this.anchor = null;
    this._wantSound = false;
    this._pauseTimer = null;
    this._metaKey = '';
    this._retryBound = false;

    if (!this.session) return;
    const bind = (action, fn) => {
      try {
        this.session.setActionHandler(action, fn);
      } catch {
        // an action this browser does not know
      }
    };
    bind('play', () => handlers.onPlay?.());
    bind('pause', () => handlers.onPause?.());
    bind('stop', () => handlers.onPause?.());
    bind('nexttrack', () => handlers.onNext?.());
    bind('previoustrack', () => handlers.onPrevious?.());
    bind('seekto', (details) => {
      if (typeof details?.seekTime === 'number') handlers.onSeek?.(details.seekTime);
    });
    // No seekbackward or seekforward: where they are set, iOS shows them on the lock screen in
    // place of next and previous.
  }

  /**
   * Start the inaudible sound. Call it synchronously inside a click, tap or key press: a
   * browser that blocks unasked-for sound only lets a gesture start an <audio> element.
   */
  hold(sampleRate) {
    if (!this.session) return;
    this._wantSound = true;
    clearTimeout(this._pauseTimer);
    if (!this.anchor) {
      try {
        const el = new Audio();
        el.src = quietWavUrl(sampleRate || 48000);
        el.loop = true;
        el.preload = 'auto';
        el.setAttribute('playsinline', '');
        // Paused, and not by this module: the system did it. The piece stops with it.
        el.addEventListener('pause', () => {
          if (this._wantSound) this.handlers.onPause?.();
        });
        this.anchor = el;
      } catch {
        return;
      }
    }
    if (!this.anchor.paused) return;
    const started = this.anchor.play();
    if (started && started.catch) {
      started.catch(() => {
        // Not allowed outside a gesture (a piece that started after a file was read, say).
        // The next gesture of any kind starts it.
        if (this._retryBound) return;
        this._retryBound = true;
        const retry = () => {
          this._retryBound = false;
          window.removeEventListener('pointerdown', retry, true);
          window.removeEventListener('keydown', retry, true);
          if (this._wantSound) this.hold(sampleRate);
        };
        window.addEventListener('pointerdown', retry, true);
        window.addEventListener('keydown', retry, true);
      });
    }
  }

  /**
   * Tell the system what is going on.
   * @param {object} now  { title, artist, playing, duration, position } with times in seconds;
   *                      `null` before anything has been played.
   */
  update(now) {
    if (!this.session || !now) return;
    const key = `${now.title}\n${now.artist}`;
    if (key !== this._metaKey && typeof MediaMetadata === 'function') {
      this._metaKey = key;
      this.session.metadata = new MediaMetadata({
        title: now.title,
        artist: now.artist || '',
        album: 'Grand Chœur',
        artwork: ARTWORK,
      });
    }
    this.session.playbackState = now.playing ? 'playing' : 'paused';

    if (this.session.setPositionState) {
      try {
        if (now.duration > 0) {
          this.session.setPositionState({
            duration: now.duration,
            playbackRate: 1,
            position: Math.min(Math.max(0, now.position || 0), now.duration),
          });
        } else {
          this.session.setPositionState(); // nothing loaded: no timeline to show
        }
      } catch {
        // a position the browser will not accept; the controls still work
      }
    }

    if (now.playing) {
      // Normally already going (hold() started it); this covers a piece that follows another.
      this._wantSound = true;
      clearTimeout(this._pauseTimer);
      if (this.anchor && this.anchor.paused) this.anchor.play()?.catch?.(() => {});
    } else if (this._wantSound) {
      // Not at once: stopping one piece to start the next passes through here, and pausing and
      // restarting the element in one breath makes some browsers drop the session.
      this._wantSound = false;
      clearTimeout(this._pauseTimer);
      this._pauseTimer = setTimeout(() => {
        if (!this._wantSound) this.anchor?.pause();
      }, 60);
    }
  }
}
