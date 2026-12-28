/**
 * Highlight Zen - Popup Script
 */

document.addEventListener('DOMContentLoaded', init);

async function init() {
  await updateStats();
  setupEventListeners();
}

async function updateStats() {
  return new Promise((resolve) => {
    if (typeof chrome !== 'undefined' && chrome.storage) {
      chrome.storage.local.get(['highlights'], (result) => {
        const count = result.highlights ? result.highlights.length : 0;
        document.getElementById('highlight-count').textContent = count;
        resolve();
      });
    } else {
      const stored = localStorage.getItem('highlights');
      const highlights = stored ? JSON.parse(stored) : [];
      document.getElementById('highlight-count').textContent = highlights.length;
      resolve();
    }
  });
}

function setupEventListeners() {
  document.getElementById('open-newtab').addEventListener('click', () => {
    chrome.tabs.create({ url: 'chrome://newtab' });
    window.close();
  });
  
  document.getElementById('refresh-highlights').addEventListener('click', async () => {
    // Send message to active tab to refresh highlights
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && tab.url && tab.url.includes('chrome://newtab')) {
      chrome.tabs.reload(tab.id);
    } else {
      chrome.tabs.create({ url: 'chrome://newtab' });
    }
    window.close();
  });
}
