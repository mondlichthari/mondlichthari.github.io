const root = document.documentElement;
const modeBtn = document.getElementById('mode');
const search = document.getElementById('search');
const query = document.getElementById('query');
const feedback = document.getElementById('feedback');
const matches = document.getElementById('matches');
let indexPromise;
let normalizedIndex;

function displaySearchText(text) {
  return window.kanranChinese?.display(text) ?? text;
}

function updateModeLabel() {
  if (modeBtn) modeBtn.textContent = displaySearchText(root.dataset.mode === 'dark' ? '亮色' : '暗色');
}

function commentSettings() {
  return {
    theme: root.dataset.mode === 'dark' ? 'dark' : 'light',
    lang: /^zh-(Hant|TW)/i.test(root.lang) ? 'zh-TW' : 'zh-CN'
  };
}

function syncComments() {
  const config = { setConfig: commentSettings() };
  document.querySelector('.giscus-frame')?.contentWindow.postMessage({ giscus: config }, 'https://giscus.app');
}

updateModeLabel();
modeBtn?.addEventListener('click', () => {
  root.dataset.mode = root.dataset.mode === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('wiki-mode', root.dataset.mode); } catch {}
  updateModeLabel();
  syncComments();
});

function loadDiscussion(discussion) {
  const script = document.createElement('script');
  script.src = 'https://giscus.app/client.js';
  script.async = true;
  script.crossOrigin = 'anonymous';
  Object.assign(script.dataset, discussion.dataset, commentSettings());
  discussion.append(script);
}

const discussion = document.getElementById('discussion');
if (discussion) {
  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      observer.disconnect();
      loadDiscussion(discussion);
    }
  }, { rootMargin: '160px' });
  observer.observe(discussion);
}

async function loadIndex() {
  const response = await fetch(search.dataset.index);
  if (!response.ok) throw new Error('Index unavailable');
  const xml = new DOMParser().parseFromString(await response.text(), 'application/xml');
  if (xml.querySelector('parsererror')) throw new Error('Invalid index');
  return Array.from(xml.querySelectorAll('entry'), entry => {
    const title = entry.querySelector('title').textContent;
    const content = document.createElement('template');
    content.innerHTML = entry.querySelector('content')?.textContent || '';
    const tags = Array.from(entry.querySelectorAll('tag, category'), el => el.textContent).join(' ');
    const text = [title, content.content.textContent, tags].join(' ').toLowerCase();
    return { title, url: entry.querySelector('url').textContent, text };
  });
}

let searchVersion = 0;
async function findMatches() {
  const version = ++searchVersion;
  const term = query.value.trim().toLowerCase();
  matches.replaceChildren();
  feedback.textContent = '';
  if (!term) return;
  try {
    indexPromise ??= loadIndex().catch(error => {
      indexPromise = undefined;
      throw error;
    });
    const [posts, chinese] = await Promise.all([
      indexPromise,
      window.kanranChinese?.ready().catch(() => null)
    ]);
    if (version !== searchVersion) return;
    if (chinese && !normalizedIndex) {
      normalizedIndex = posts.map(post => ({ ...post, text: chinese.normalize(post.text) }));
    }
    const words = (chinese ? chinese.normalize(term) : term).split(/\s+/);
    const found = (chinese ? normalizedIndex : posts).filter(post => words.every(word => post.text.includes(word)));
    if (!found.length) feedback.textContent = displaySearchText('无匹配结果');
    matches.replaceChildren(...found.map(post => {
      const link = document.createElement('a');
      link.href = post.url;
      link.textContent = displaySearchText(post.title);
      const item = document.createElement('li');
      item.append(link);
      return item;
    }));
  } catch {
    if (version === searchVersion) {
      feedback.textContent = displaySearchText('索引加载失败');
    }
  }
}

document.getElementById('find')?.addEventListener('click', () => {
  search.showModal();
  query.focus();
  findMatches();
});
search?.addEventListener('click', e => {
  if (e.target === search) search.close();
});
query?.addEventListener('input', findMatches);
document.addEventListener('kanranlanguagechange', () => {
  updateModeLabel();
  syncComments();
  if (search?.open) findMatches();
});
