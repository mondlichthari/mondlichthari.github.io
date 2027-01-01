(() => {
  const dictionaryUrl = new URL('vendor/opencc.js', document.currentScript.src);
  const button = document.getElementById('language');
  const originalLang = document.documentElement.lang;
  const key = 'kanran-language';
  const originalValues = new Map();
  const excluded = 'script, style, template, pre, code, kbd, samp, textarea, .highlight, [contenteditable="true"], [translate="no"], [data-no-convert], #discussion, #feedback, #matches';
  let dictionary;
  let toTraditional;
  let toSimplified;
  let traditional = false;

  function ready() {
    if (!dictionary) {
      dictionary = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = dictionaryUrl.href;
        script.onload = () => {
          try {
            toTraditional = window.OpenCC.Converter({ from: 'cn', to: 'tw' });
            toSimplified = window.OpenCC.Converter({ from: 'tw', to: 'cn' });
            resolve(api);
          } catch (error) { reject(error); }
        };
        script.onerror = () => reject(new Error('Could not load the Chinese dictionary'));
        document.head.append(script);
      }).catch(error => {
        dictionary = undefined;
        throw error;
      });
    }
    return dictionary;
  }

  const api = {
    ready,
    normalize: text => toSimplified(text),
    display: text => traditional ? toTraditional(text) : text
  };
  window.kanranChinese = api;

  function convert(node) {
    const original = node.nodeValue;
    if (!/\p{Script=Han}/u.test(original)) return;
    const converted = toTraditional(original);
    if (converted !== original) {
      originalValues.set(node, original);
      node.nodeValue = converted;
    }
  }

  function convertPage() {
    convert(document.querySelector('title').firstChild);
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (node.nodeType === Node.ELEMENT_NODE &&
            (node.matches(excluded) || (node.lang && !/^zh\b/i.test(node.lang)))) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node.nodeType === Node.TEXT_NODE) {
        convert(node);
      } else {
        for (const name of ['alt', 'title', 'placeholder', 'aria-label']) {
          const attr = node.getAttributeNode(name);
          if (attr) convert(attr);
        }
      }
    }
  }

  function restorePage() {
    for (const [node, original] of originalValues) node.nodeValue = original;
    originalValues.clear();
  }

  async function setTraditional(enabled, requestedByReader) {
    button.disabled = true;
    try {
      if (enabled) {
        await ready();
        convertPage();
      } else {
        restorePage();
      }
      traditional = enabled;
      document.documentElement.lang = enabled ? 'zh-TW' : originalLang;
      button.setAttribute('aria-pressed', String(enabled));
      try { localStorage.setItem(key, enabled ? 'traditional' : 'original'); } catch {}
      document.dispatchEvent(new Event('kanranlanguagechange', { bubbles: true }));
    } catch {
      restorePage();
      if (requestedByReader) window.alert('繁體字典載入失敗，請稍後再試。');
    } finally {
      button.disabled = false;
    }
  }

  button?.addEventListener('click', () => setTraditional(!traditional, true));
  function applyPreference() {
    try {
      const enabled = localStorage.getItem(key) === 'traditional';
      if (enabled !== traditional) setTraditional(enabled, false);
    } catch {}
  }
  applyPreference();
  window.addEventListener('pageshow', event => {
    if (event.persisted) applyPreference();
  });
})();
