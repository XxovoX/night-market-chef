// 项目自用接口。默认游客模式，不假设任何 TapTap SDK 全局变量或方法名。
(function (w) {
  "use strict";
  const prefix = "zhenxiang:1244605:v1:";
  const memory = new Map();
  let adapter = null;
  let user = null;

  async function invoke(api, method, ...args) {
    let timer;
    try {
      if (!api || typeof api[method] !== "function") return null;
      return await Promise.race([
        Promise.resolve().then(() => api[method](...args)),
        new Promise(resolve => { timer = setTimeout(() => resolve(null), 3000); })
      ]);
    } catch (_) {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  function key(slot) {
    return prefix + JSON.stringify([user, String(slot)]);
  }

  function write(k, raw) {
    memory.set(k, raw);
    try {
      w.localStorage.setItem(k, raw);
      return "local";
    } catch (_) {
      return "memory";
    }
  }

  function read(k) {
    try {
      return JSON.parse(memory.has(k) ? memory.get(k) : w.localStorage.getItem(k));
    } catch (_) {
      return null;
    }
  }

  w.ZXTap = Object.freeze({
    // 先接入项目适配器，再在用户触发登录时调用 login()。
    configure(api) {
      adapter = api;
      user = null;
    },
    async login() {
      const api = adapter;
      const id = await invoke(api, "login");
      if (api === adapter) user = typeof id === "string" && id.trim() ? id : null;
      return { guest: user === null, id: user };
    },
    async save(value, slot = "main") {
      const k = key(slot);
      let raw;
      try { raw = JSON.stringify(value); } catch (_) {}
      if (!raw || raw === "null") return { storage: "none", cloud: false };
      const storage = write(k, raw);
      const cloud = user !== null && await invoke(adapter, "save", String(slot), JSON.parse(raw)) === true;
      return { storage, cloud };
    },
    async load(slot = "main") {
      const k = key(slot);
      const local = read(k);
      // 本机优先，旧云档不能覆盖断网后写入的新进度。
      if (local !== null || user === null) return local;
      const value = await invoke(adapter, "load", String(slot));
      if (k !== key(slot)) return null;
      if (value != null && read(k) === null) {
        try {
          const raw = JSON.stringify(value);
          if (raw) write(k, raw);
        } catch (_) {}
      }
      return read(k);
    }
  });
})(window);
