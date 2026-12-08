const plannerStorage = (() => {
  const key = 'guzel.yolka.v1';
  const telegram = window.Telegram?.WebApp;
  const inTelegram = telegram && telegram.platform !== 'unknown';

  function deviceCall(method, ...args) {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('storage timeout')), 6000);
      telegram.DeviceStorage[method](key, ...args, (error, value) => {
        clearTimeout(timeout);
        if (error || (method === 'setItem' && value !== true)) reject(new Error('storage unavailable'));
        else resolve(value);
      });
    });
  }

  function read() {
    if (!inTelegram) return localStorage.getItem(key);
    if (!telegram.isVersionAtLeast('9.0')) throw new Error('update Telegram');
    return deviceCall('getItem');
  }

  let previous;
  return {
    async load() {
      previous = await read();
      if (previous === null) return null;
      const state = JSON.parse(previous);
      if (!state) throw new Error("invalid state");
      return state;
    },
    async save(state) {
      const value = JSON.stringify(state);
      async function write() {
        if (await read() !== previous) throw new Error('conflict');
        if (inTelegram) await deviceCall('setItem', value);
        else localStorage.setItem(key, value);
        previous = value;
      }
      if (navigator.locks) await navigator.locks.request(key, write);
      else await write();
    }
  };
})();
