(() => {
  'use strict';

  const CONSENT_KEY = 'webazi_consent_v3';
  const LEGACY_KEYS = ['webazi_consent_v2', 'webazi_cookie', 'webazi_analytics_consent_v1'];
  const GTM_ID = 'GTM-NPQRHP2W';
  const dataLayer = window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { dataLayer.push(arguments); };
  const banner = document.getElementById('webazi-cookie-banner');
  const acceptButton = document.getElementById('webazi-cookie-accept');
  const rejectButton = document.getElementById('webazi-cookie-reject');
  const settingsButton = document.getElementById('webazi-cookie-settings');
  let gtmLoaded = Boolean(document.querySelector('script[data-webazi-consent-gtm]'));

  function applyChoice(choice) {
    const accepted = choice === 'accepted';
    window.gtag('consent', 'update', {
      analytics_storage: accepted ? 'granted' : 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied'
    });
    if (accepted) loadAnalytics();
    else clearAnalyticsCookies();
  }

  function loadAnalytics() {
    if (gtmLoaded) return;
    gtmLoaded = true;
    dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    const script = document.createElement('script');
    script.async = true;
    script.dataset.webaziConsentGtm = 'true';
    script.src = 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(GTM_ID);
    script.onerror = () => {
      gtmLoaded = false;
      console.error('Webazi analytics container could not be loaded.');
    };
    document.head.appendChild(script);
  }

  function clearAnalyticsCookies() {
    document.cookie.split(';').forEach((cookie) => {
      const name = cookie.split('=')[0].trim();
      if (!/^(_ga(?:_|$)|_gid$|_gat(?:_|$))/.test(name)) return;
      document.cookie = name + '=; Max-Age=0; path=/; SameSite=Lax';
      document.cookie = name + '=; Max-Age=0; path=/; domain=.webazi.co.ke; SameSite=Lax';
    });
  }

  function saveChoice(choice) {
    try { window.localStorage.setItem(CONSENT_KEY, choice); }
    catch (error) { console.warn('Webazi consent preference could not be saved.', error); }
    applyChoice(choice);
    if (banner) banner.hidden = true;
    if (settingsButton) settingsButton.hidden = false;
  }

  function openSettings() {
    if (!banner) return;
    banner.hidden = false;
    if (settingsButton) settingsButton.hidden = true;
    acceptButton?.focus();
  }

  function readChoice() {
    try {
      const current = window.localStorage.getItem(CONSENT_KEY);
      if (current === 'accepted' || current === 'rejected') return current;
      for (const key of LEGACY_KEYS) {
        const previous = window.localStorage.getItem(key);
        if (previous === 'accepted') {
          window.localStorage.setItem(CONSENT_KEY, 'accepted');
          return 'accepted';
        }
        if (previous === 'rejected' || previous === 'declined') {
          window.localStorage.setItem(CONSENT_KEY, 'rejected');
          return 'rejected';
        }
      }
    } catch (error) {
      console.warn('Webazi consent preference could not be read.', error);
    }
    return null;
  }

  if (!banner || !acceptButton || !rejectButton || !settingsButton) {
    console.error('Webazi consent interface is incomplete. Check the generated public page.');
    return;
  }

  const savedChoice = readChoice();
  if (savedChoice) {
    applyChoice(savedChoice);
    banner.hidden = true;
    settingsButton.hidden = false;
  } else {
    banner.hidden = false;
    settingsButton.hidden = true;
  }

  acceptButton.addEventListener('click', () => saveChoice('accepted'));
  rejectButton.addEventListener('click', () => saveChoice('rejected'));
  settingsButton.addEventListener('click', openSettings);
})();