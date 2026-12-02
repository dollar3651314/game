/** 键值存储抽象（由 platform 提供实现），值统一存字符串。 */
export interface KV {
  get(key: string): string | null;
  set(key: string, value: string): void;
}

export class MemoryKV implements KV {
  private m = new Map<string, string>();
  get(key: string): string | null {
    return this.m.has(key) ? (this.m.get(key) as string) : null;
  }
  set(key: string, value: string): void {
    this.m.set(key, value);
  }
}
