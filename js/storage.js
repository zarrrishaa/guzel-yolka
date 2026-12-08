const plannerStorage = (() => {
  const key = 'guzel.yolka.v1';
  const telegram = window.Telegram?.WebApp;
  const inTelegram = telegram && telegram.platform !== 'unknown';
  const webAccount = inTelegram && ['weba', 'webk', 'web'].includes(telegram.platform)
    ? telegram.initDataUnsafe?.user?.id : null;
  const webKey = webAccount ? key + '.web.' + webAccount : null;
  let localKey = inTelegram ? null : key;

  function deviceCall(method, ...args) {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('storage timeout')), 6000);
      telegram.DeviceStorage[method](key, ...args, (error, value) => {
        clearTimeout(timeout);
        if (error) reject(new Error(error));
        else if (method === 'setItem' && value !== true) reject(new Error('storage unavailable'));
        else resolve(value);
      });
    });
  }

  async function read() {
    if (localKey) return localStorage.getItem(localKey);
    if (webKey && localStorage.getItem(webKey) !== null) {
      localKey = webKey;
      return localStorage.getItem(webKey);
    }
    if (!telegram.isVersionAtLeast('9.0')) throw new Error('update Telegram');
    try {
      const stored = await deviceCall('getItem');
      // Telegram for Android can return an empty string for a missing key.
      return stored === '' || stored === undefined ? null : stored;
    } catch (error) {
      if (!webKey || error.message !== 'UNSUPPORTED') throw error;
      localKey = webKey;
      return localStorage.getItem(webKey);
    }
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
        if (localKey) localStorage.setItem(localKey, value);
        else await deviceCall('setItem', value);
        previous = value;
      }
      if (navigator.locks) await navigator.locks.request(key, write);
      else await write();
    }
  };
})();
