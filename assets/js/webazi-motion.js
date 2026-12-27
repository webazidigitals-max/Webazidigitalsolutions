(function(){
  'use strict';

  const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const VERSION = '3.15.1';
  const CDN = 'https://cdn.jsdelivr.net/npm/gsap@' + VERSION + '/dist/';
  const loaded = new Map();

  function loadScript(url){
    if(loaded.has(url)) return loaded.get(url);
    const promise = new Promise((resolve,reject)=>{
      const script = document.createElement('script');
      script.src = url;
      script.async = true;
      script.onload = ()=>resolve(true);
      script.onerror = ()=>reject(new Error('Motion library unavailable'));
      document.head.appendChild(script);
    });
    loaded.set(url,promise);
    return promise;
  }

  function safeSessionGet(key){
    try{return sessionStorage.getItem(key);}catch(_){return null;}
  }
  function safeSessionSet(key,value){
    try{sessionStorage.setItem(key,value);}catch(_){}
  }

  // The intro is user initiated, never autoplayed, and fetched only after the visitor opens it.
  window.openIntroVideo = function(){
    const dialog = document.getElementById('introDialog');
    const video = document.getElementById('introVideo');
    const status = document.getElementById('introVideoStatus');
    if(!dialog || !video) return;
    if(safeSessionGet('webaziIntroPlayed') === '1'){
      video.pause();
      video.hidden = true;
      if(status) status.textContent = 'The introduction has already been played during this visit.';
      if(typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open','');
      return;
    }
    video.hidden = false;
    if(status) status.textContent = 'Press play when you are ready. The video is not loaded until you open this panel.';
    if(typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open','');
    if(video.readyState === 0) video.load();
  };
  window.closeIntroVideo = function(){
    const dialog = document.getElementById('introDialog');
    const video = document.getElementById('introVideo');
    if(video) video.pause();
    if(dialog && typeof dialog.close === 'function' && dialog.open) dialog.close();
    else if(dialog) dialog.removeAttribute('open');
  };
  const introVideo = document.getElementById('introVideo');
  const introDialog = document.getElementById('introDialog');
  if(introVideo){
    introVideo.addEventListener('play',()=>safeSessionSet('webaziIntroPlayed','1'),{once:true});
    introVideo.addEventListener('ended',()=>{const status=document.getElementById('introVideoStatus');if(status)status.textContent='Thanks for watching.';},{once:true});
  }
  if(introDialog && introVideo){
    introDialog.addEventListener('close',()=>introVideo.pause());
    introDialog.addEventListener('click',event=>{if(event.target===introDialog)window.closeIntroVideo();});
  }

  // Header compression is a tiny passive scroll state; it does not hijack or smooth scrolling.
  const nav = document.querySelector('body > nav');
  let scrollQueued = false;
  function updateHeader(){
    scrollQueued = false;
    if(nav) nav.classList.toggle('is-compact', window.scrollY > 64);
  }
  window.addEventListener('scroll',()=>{
    if(scrollQueued) return;
    scrollQueued = true;
    window.requestAnimationFrame(updateHeader);
  },{passive:true});
  updateHeader();

  // Keep the existing page system intact while adding browser history and progressive view transitions.
  const originalShowPage = window.showPage;
  let currentPage = (document.querySelector('.page.active')?.id || 'page-home').replace(/^page-/,'');
  function readHashPage(){
    const match = window.location.hash.match(/^#page-([a-z0-9-]+)$/i);
    const id = match ? match[1] : 'home';
    return document.getElementById('page-' + id) ? id : 'home';
  }
  function refreshActivePage(){
    if(window.webaziMotionRefresh) window.webaziMotionRefresh();
  }
  if(typeof originalShowPage === 'function'){
    window.showPage = function(id, options){
      const next = document.getElementById('page-' + id) ? id : 'home';
      const opts = options || {};
      const update = ()=>{
        if(window.webaziMotionCleanup) window.webaziMotionCleanup();
        originalShowPage(next);
        currentPage = next;
        if(opts.history !== false){
          try{
            const url = new URL(window.location.href);
            url.hash = 'page-' + next;
            window.history.pushState({webaziPage:next},'',url);
          }catch(_){}
        }
      };
      if(!reduceMotion && document.startViewTransition){
        try{
          const transition = document.startViewTransition(update);
          transition.finished.then(refreshActivePage).catch(refreshActivePage);
        }catch(_){update();refreshActivePage();}
      }else{
        update();
        refreshActivePage();
      }
    };
    window.addEventListener('popstate',()=>{
      const id = readHashPage();
      if(id !== currentPage){
        window.showPage(id,{history:false});
      }
    });
    const initial = readHashPage();
    if(initial !== currentPage){
      window.showPage(initial,{history:false});
    }
  }

  // Upgrade pricing controls to tabs without changing the existing package content or prices.
  const tabList = document.querySelector('.ptabs');
  const tabButtons = tabList ? Array.from(tabList.querySelectorAll('.ptab-btn')) : [];
  function syncPricingA11y(){
    if(!tabList) return;
    tabList.setAttribute('role','tablist');
    tabList.setAttribute('aria-label','Pricing categories');
    tabButtons.forEach(button=>{
      const match = (button.getAttribute('onclick') || '').match(/switchPTab\('([^']+)'/);
      if(!match) return;
      const panel = document.getElementById('tp-' + match[1]);
      button.setAttribute('role','tab');
      button.setAttribute('aria-controls','tp-' + match[1]);
      button.setAttribute('aria-selected',String(button.classList.contains('active')));
      button.tabIndex = button.classList.contains('active') ? 0 : -1;
      if(panel){
        panel.setAttribute('role','tabpanel');
        panel.setAttribute('aria-labelledby',button.id || (button.id = 'pricing-tab-' + match[1]));
        panel.setAttribute('aria-hidden',String(!panel.classList.contains('active')));
      }
    });
  }
  syncPricingA11y();
  tabButtons.forEach((button,index)=>{
    button.addEventListener('keydown',event=>{
      if(!['ArrowRight','ArrowLeft','Home','End'].includes(event.key)) return;
      event.preventDefault();
      let next=index;
      if(event.key==='ArrowRight') next=(index+1)%tabButtons.length;
      if(event.key==='ArrowLeft') next=(index-1+tabButtons.length)%tabButtons.length;
      if(event.key==='Home') next=0;
      if(event.key==='End') next=tabButtons.length-1;
      tabButtons[next].focus();
      tabButtons[next].click();
    });
  });

  // Provide an explicit live status for the existing email action without changing its mailto/Supabase flow.
  const emailButton = document.querySelector('#panel-email button[onclick*="sendEmail"]');
  if(emailButton && !document.getElementById('emailStatus')){
    const status = document.createElement('p');
    status.id = 'emailStatus';
    status.className = 'form-status';
    status.setAttribute('role','status');
    status.setAttribute('aria-live','polite');
    emailButton.insertAdjacentElement('afterend',status);
  }

  const originalSendEmail = window.sendEmail;
  if(typeof originalSendEmail === 'function'){
    window.sendEmail = async function(){
      const name=(document.getElementById('e-name')?.value || '').trim();
      const email=(document.getElementById('e-email')?.value || '').trim();
      const message=(document.getElementById('e-msg')?.value || '').trim();
      if(!name || !email || !message) return originalSendEmail();
      const button=document.querySelector('#panel-email button[onclick*="sendEmail"]');
      const status=document.getElementById('emailStatus');
      const oldLabel=button ? button.textContent : '';
      if(button){button.disabled=true;button.setAttribute('aria-busy','true');button.textContent='Preparing email…';}
      if(status){status.dataset.state='';status.textContent='Preparing your message…';}
      try{
        await originalSendEmail();
        if(status){status.dataset.state='success';status.textContent='Your email app should open with the message prepared. If it does not, email info@webazi.co.ke.';}
      }catch(_){
        if(status){status.dataset.state='error';status.textContent='Could not prepare the email. Please use info@webazi.co.ke instead.';}
      }finally{
        if(button){button.disabled=false;button.removeAttribute('aria-busy');button.textContent=oldLabel;}
      }
    };
  }

  if(reduceMotion){
    document.documentElement.classList.add('wbz-reduced-motion');
    window.webaziMotionReady = false;
    return;
  }

  async function initialiseMotion(){
    try{
      await loadScript(CDN + 'gsap.min.js');
      if(!window.gsap) return;
      await loadScript(CDN + 'ScrollTrigger.min.js').catch(()=>false);
      const gsap = window.gsap;
      let ScrollTrigger = window.ScrollTrigger || null;
      let SplitText = window.SplitText || null;
      let Flip = window.Flip || null;
      const pluginPromises = {};
      function ensurePlugin(name,file){
        if(name==='SplitText'&&SplitText) return Promise.resolve(SplitText);
        if(name==='Flip'&&Flip) return Promise.resolve(Flip);
        if(pluginPromises[name]) return pluginPromises[name];
        pluginPromises[name]=loadScript(CDN+file).then(()=>{
          const plugin=window[name]||null;
          if(plugin) gsap.registerPlugin(plugin);
          if(name==='SplitText') SplitText=plugin;
          if(name==='Flip') Flip=plugin;
          return plugin;
        }).catch(()=>null);
        return pluginPromises[name];
      }
      if(ScrollTrigger) gsap.registerPlugin(ScrollTrigger);
      window.webaziMotionReady = true;
      document.addEventListener('visibilitychange',()=>{
        if(document.hidden) gsap.globalTimeline.pause();
        else gsap.globalTimeline.resume();
      });

      let activeContext = null;
      let activeSplit = null;
      let refreshTimer = 0;
      let setupVersion = 0;
      let lastSmallScreen = window.matchMedia('(max-width:760px)').matches;
      const calcCounter = {value:0};
      function cleanup(){
        if(activeSplit){try{activeSplit.revert();}catch(_){} activeSplit=null;}
        if(activeContext){try{activeContext.revert();}catch(_){} activeContext=null;}
        if(ScrollTrigger) ScrollTrigger.getAll().forEach(trigger=>{
          if(trigger.vars && trigger.vars.id && String(trigger.vars.id).startsWith('webazi-')) trigger.kill();
        });
        window.clearTimeout(refreshTimer);
      }
      async function setupPage(){
        const token=++setupVersion;
        cleanup();
        const page = document.querySelector('.page.active');
        if(!page) return;
        if(page.querySelector('.hero-content h1')&&!SplitText) await ensurePlugin('SplitText','SplitText.min.js');
        if(page.id==='page-pricing'&&!Flip) await ensurePlugin('Flip','Flip.min.js');
        if(token!==setupVersion||document.querySelector('.page.active')!==page) return;
        const isSmallScreen = window.matchMedia('(max-width:760px)').matches;
        const revealDistance = isSmallScreen ? 10 : 18;
        const revealDuration = isSmallScreen ? .42 : .56;
        activeContext = gsap.context(()=>{
          const revealTargets = Array.from(page.querySelectorAll('.card,.pstep,.tc,.bc,.vc,.gc,.service-page-link,.pcard,.booking-box,.tracker-box,.tp.active .price-card'))
            .filter(item=>item.getClientRects().length>0&&!item.closest('.tp:not(.active),.contact-panel:not(.show)'));
          revealTargets.forEach((item,index)=>{
            gsap.fromTo(item,{y:revealDistance,autoAlpha:0},{
              y:0,autoAlpha:1,duration:revealDuration,delay:Math.min(index*.025,.15),ease:'power2.out',
              scrollTrigger: ScrollTrigger ? {id:'webazi-reveal-'+index,trigger:item,start:'top 91%',once:true} : undefined
            });
          });

          const heroTitle = page.querySelector('.hero-content h1');
          if(heroTitle && SplitText){
            try{
              activeSplit = SplitText.create(heroTitle,{
                type:'lines',
                linesClass:'hero-line',
                aria:'auto',
                autoSplit:true,
                onSplit(self){
                  return gsap.from(self.lines,{yPercent:105,opacity:0,duration:.72,stagger:.075,ease:'power3.out',delay:.08});
                }
              });
            }catch(_){}
          }
          const heroArt = page.querySelector('.hero-motion-art');
          if(heroArt){
            heroArt.querySelectorAll('.hero-orbit').forEach((path,index)=>{
              try{
                const length=path.getTotalLength();
                gsap.set(path,{strokeDasharray:length,strokeDashoffset:length});
                gsap.to(path,{strokeDashoffset:0,duration:1.5,delay:index*.12,ease:'power2.out'});
              }catch(_){}
            });
            gsap.fromTo(heroArt.querySelectorAll('.hero-node'),{scale:.6,opacity:0,transformOrigin:'50% 50%'},{scale:1,opacity:1,duration:.55,stagger:.12,delay:.45,ease:'back.out(1.6)'});
          }

          const supportStat = Array.from(page.querySelectorAll('.hero-stats .stat-number')).find(node=>/^30\s+Days$/i.test(node.textContent.trim()));
          if(supportStat && ScrollTrigger){
            const counter={value:0};
            gsap.to(counter,{value:30,duration:1.15,ease:'power2.out',snap:{value:1},scrollTrigger:{id:'webazi-stat-count',trigger:supportStat,start:'top 90%',once:true},onUpdate:()=>{supportStat.textContent=Math.round(counter.value)+' Days';},onComplete:()=>{supportStat.textContent='30 Days';}});
          }

          const process = page.querySelector('.process-grid');
          const route = process && process.querySelector('.process-route-line');
          if(process && route && ScrollTrigger && window.innerWidth > 760){
            try{
              const length=route.getTotalLength();
              gsap.set(route,{strokeDasharray:length,strokeDashoffset:length});
              gsap.to(route,{strokeDashoffset:0,ease:'none',scrollTrigger:{id:'webazi-process-line',trigger:process,start:'top 84%',end:'bottom 45%',scrub:true}});
            }catch(_){}
          }

          const mpesa = page.querySelector('.mpesa-illustration');
          if(mpesa){
            const steps=mpesa.querySelectorAll('.flow-step');
            gsap.fromTo(steps,{y:7,opacity:0},{y:0,opacity:1,duration:.42,stagger:.2,ease:'power2.out',scrollTrigger:ScrollTrigger?{id:'webazi-mpesa-flow',trigger:mpesa,start:'top 88%',once:true}:undefined});
          }

          const portfolioImages = page.querySelectorAll('.pcard img');
          portfolioImages.forEach(img=>{
            gsap.fromTo(img,{y:12,scale:1.025,opacity:.72},{y:0,scale:1,opacity:1,duration:.7,ease:'power2.out',scrollTrigger:ScrollTrigger?{id:'webazi-portfolio-image',trigger:img,start:'top 88%',once:true}:undefined});
          });
        },page);
        if(ScrollTrigger){
          refreshTimer=window.setTimeout(()=>ScrollTrigger.refresh(),90);
        }
      }
      window.webaziMotionCleanup = function(){setupVersion++;cleanup();};
      const runPageSetup = ()=>setupPage().catch(error=>{
        if(window.console && console.info) console.info('Webazi page motion skipped:',error.message);
      });
      window.webaziMotionRefresh = runPageSetup;
      window.webaziAnimateFaq = function(panel){
        gsap.killTweensOf(panel);
        gsap.fromTo(panel,{height:0,opacity:0},{height:'auto',opacity:1,duration:.34,ease:'power2.out',clearProps:'height'});
      };
      window.webaziAnimateTracker = function(percent){
        const fill=document.getElementById('trackerProgressFill');
        if(!fill) return;
        gsap.killTweensOf(fill);
        gsap.to(fill,{width:Math.max(0,Math.min(100,percent))+'%',duration:.55,ease:'power2.out'});
      };

      const originalSwitchPTab = window.switchPTab;
      if(typeof originalSwitchPTab === 'function'){
        window.switchPTab = function(tab,button,event){
          const previous = tabList && tabList.querySelector('.ptab-btn.active');
          let state = null;
          if(Flip && previous && button) state = Flip.getState([previous,button]);
          originalSwitchPTab(tab,button,event);
          syncPricingA11y();
          const panel=document.getElementById('tp-'+tab);
          if(state && Flip) Flip.from(state,{duration:.34,ease:'power2.inOut',absolute:true,scale:false});
          if(panel) gsap.fromTo(panel,{opacity:0,y:9},{opacity:1,y:0,duration:.32,ease:'power2.out'});
        };
      }

      const originalUpdateCalc = window.updateCalc;
      if(typeof originalUpdateCalc === 'function'){
        window.updateCalc = function(){
          const total=document.getElementById('calcTotal');
          const beforeText=total ? total.textContent : '';
          const before=Number(beforeText.replace(/[^0-9.]/g,'')) || 0;
          originalUpdateCalc();
          if(!total) return;
          const finalText=total.textContent;
          const finalValue=Number(finalText.replace(/[^0-9.]/g,'')) || 0;
          if(before===finalValue){total.textContent=finalText;return;}
          gsap.killTweensOf(calcCounter);
          calcCounter.value=before;
          total.textContent=beforeText || finalText;
          gsap.to(calcCounter,{value:finalValue,duration:.3,ease:'power2.out',snap:{value:1},onUpdate:()=>{total.textContent='KES '+Math.round(calcCounter.value).toLocaleString('en-KE');},onComplete:()=>{total.textContent=finalText;}});
        };
      }

      runPageSetup();
      window.addEventListener('resize',()=>{
        const nextSmallScreen=window.matchMedia('(max-width:760px)').matches;
        if(nextSmallScreen!==lastSmallScreen){
          lastSmallScreen=nextSmallScreen;
          runPageSetup();
        }else if(ScrollTrigger){
          ScrollTrigger.refresh();
        }
      },{passive:true});
    }catch(error){
      // Fail open: the original page remains visible and usable without motion libraries.
      window.webaziMotionReady = false;
      if(window.console && console.info) console.info('Webazi motion enhancements skipped:',error.message);
    }
  }

  initialiseMotion();
})();