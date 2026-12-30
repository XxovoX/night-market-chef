// 只影响画面。降档快、恢复慢，单次卡顿或切后台不触发降档。
const LIMITS = [220, 128, 72];
const SCALES = [1, 0.84, 0.7];

export class FrameBudget {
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
    this.level = 0;
    this.average = 16.7;
    this.fast = this.slow = 0;
  }

  sample(ms: number) {
    if (ms <= 0 || !Number.isFinite(ms)) return;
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
