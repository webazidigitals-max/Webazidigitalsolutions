(() => {
  'use strict';

  const CONSENT_KEY = 'webazi_analytics_consent_v1';
  const GTM_ID = 'GTM-NPQRHP2W';
  const dataLayer = window.dataLayer = window.dataLayer || [];
  const gtag = function () { dataLayer.push(arguments); };
  const denied = {
    analytics_storage: 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied'
  };

  // Default-deny optional measurement before any Google tag is loaded.
  gtag('consent', 'default', denied);
  gtag('js', new Date());

  let gtmLoaded = false;
  const banner = document.getElementById('webazi-cookie-banner');
  const acceptButton = document.getElementById('webazi-cookie-accept');
  const rejectButton = document.getElementById('webazi-cookie-reject');
  const settingsButton = document.getElementById('webazi-cookie-settings');

  function loadAnalytics() {
    gtag('consent', 'update', {
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied'
    });
    if (gtmLoaded) return;
    gtmLoaded = true;
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtm.js?id=' + GTM_ID;
    script.dataset.webaziConsent = 'analytics';
    document.head.appendChild(script);
  }

  function clearAnalyticsCookies() {
    document.cookie.split(';').forEach((cookie) => {
      const name = cookie.split('=')[0].trim();
      if (name === '_ga' || name.startsWith('_ga_')) {
        document.cookie = name + '=; Max-Age=0; path=/; SameSite=Lax';
        document.cookie = name + '=; Max-Age=0; path=/; domain=.webazi.co.ke; SameSite=Lax';
      }
    });
  }

  function saveChoice(choice) {
    try { window.localStorage.setItem(CONSENT_KEY, choice); } catch (_) {}
    if (choice === 'accepted') {
      loadAnalytics();
    } else {
      gtag('consent', 'update', denied);
      clearAnalyticsCookies();
    }
    if (banner) banner.hidden = true;
    if (settingsButton) settingsButton.hidden = false;
  }

  function openSettings() {
    if (!banner) return;
    banner.hidden = false;
    if (acceptButton) acceptButton.focus();
  }

  let savedChoice = null;
  try { savedChoice = window.localStorage.getItem(CONSENT_KEY); } catch (_) {}
  if (savedChoice && settingsButton) settingsButton.hidden = false;
  if (savedChoice === 'accepted') {
    loadAnalytics();
  } else if (savedChoice === 'rejected') {
    gtag('consent', 'update', denied);
    if (banner) banner.hidden = true;
  } else if (banner) {
    banner.hidden = false;
  }

  if (acceptButton) acceptButton.addEventListener('click', () => saveChoice('accepted'));
  if (rejectButton) rejectButton.addEventListener('click', () => saveChoice('rejected'));
  if (settingsButton) settingsButton.addEventListener('click', openSettings);
})();
