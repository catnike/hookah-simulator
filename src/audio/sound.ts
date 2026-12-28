export class Sound {
  ctx?: AudioContext;
  volume = 0.5;
  last = -1;
  unlock() {
    try {
      this.ctx ??= new AudioContext();
      if (this.ctx.state === "suspended") void this.ctx.resume();
    } catch {}
  }
  play(kind = "click") {
    const a = this.ctx;
    if (
      !a ||
      !this.volume ||
      a.state !== "running" ||
      a.currentTime - this.last < 0.064
    )
      return;
    const now = (this.last = a.currentTime);
    const length = kind === "pump" ? 0.43 : kind === "add" ? 0.155 : 0.105;
    const buffer = a.createBuffer(
        1,
        Math.ceil(length * a.sampleRate),
        a.sampleRate,
      ),
      data = buffer.getChannelData(0);
    let n = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / a.sampleRate,
        u = t / length;
      const noise = Math.random() - 0.5;
      n += (kind === "pump" ? 0.028 : 0.39) * (noise - n);
      data[i] =
        this.volume *
        Math.min(1, u * 24) *
        (1 - u) ** 2 *
        (kind === "pump"
          ? n * 2.7 + 0.1 * Math.sin(406 * t)
          : kind === "add"
            ? n * 0.64 * (0.65 + 0.34 * Math.sin(246 * t))
            : kind === "click"
              ? 0.15 * Math.sin(t * 2930)
              : 0.19 * Math.sin(5711 * t) +
                0.13 * Math.sin(t * 8502) +
                0.22 * n);
    }
    const source = a.createBufferSource();
    source.buffer = buffer;
    source.connect(a.destination);
    source.onended = () => source.disconnect();
    source.start();
  }
}
