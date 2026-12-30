// 只影响画面。降档快、恢复慢，单次卡顿或切后台不触发降档。
const LIMITS = [220, 128, 72];
const SCALES = [1, 0.84, 0.7];

// 缺失、零和负值视为未知，保留原档和慢帧自适应。
export function lowEndDevice(host?: any) {
  if (host) {
    try {
      const info = host.getDeviceInfo?.() ?? host.getSystemInfoSync?.();
      const ram = Number(info?.memorySize),
        score = Number(info?.benchmarkLevel);
      return (ram > 0 && ram <= 2048) || (score > 0 && score <= 10);
    } catch {
      return false;
    }
  }
  if (typeof navigator === 'undefined') return false;
  const ram = Number((navigator as Navigator & { deviceMemory?: number }).deviceMemory);
  return (ram > 0 && ram <= 2) || (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 2);
}

export class FrameBudget {
  private locked = false;
  private pressure = false;

  configure(smooth: boolean, lowEnd: boolean) {
    this.locked = smooth || lowEnd;
    this.reset();
  }

  memoryWarning() {
    this.pressure = true;
    this.reset();
  }

  get compact() {
    return this.level === 2;
  }

  private level = 0;
  private average = 16.7;
  private slow = 0;
  private fast = 0;

  get limit() {
    return LIMITS[this.level];
  }
  get scale() {
    return SCALES[this.level];
  }

  reset() {
    this.level = this.locked || this.pressure ? 2 : 0;
    this.resume();
  }

  resume() {
    this.average = 16.7;
    this.fast = this.slow = 0;
  }

  sample(ms: number) {
    if (this.locked || this.pressure || ms <= 0 || !Number.isFinite(ms)) return;
    ms = Math.min(ms, 80);
    this.average += (ms - this.average) * 0.12;
    this.slow = this.average > 23 ? this.slow + ms : 0;
    this.fast = this.average < 18.5 ? this.fast + ms : 0;
    if (this.slow >= 650 && this.level < LIMITS.length - 1) this.level++;
    else if (this.fast >= 5000 && this.level > 0) this.level--;
    else return;
    this.fast = this.slow = 0;
    this.average = 16.7;
  }
}
