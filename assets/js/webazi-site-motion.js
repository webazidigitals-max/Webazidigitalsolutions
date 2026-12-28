(()=>{'use strict';
  const path=window.location.pathname;
  // The SPA homepage already has its own GSAP/ScrollTrigger choreography.
  if(path==='/'||path==='/index.html'||path.startsWith('/admin')||path.startsWith('/request'))return;
  const reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const header=document.querySelector('.site-header,header.top');
  const targetsSelector=[
    '.hero-copy','.hero-panel','.section-heading','.service-card','.feature-item',
    '.step','.price-card','.faq-item','.site-footer','.article','.cta','.cover',
    '.grid article'
  ].join(',');
  const targets=[...document.querySelectorAll(targetsSelector)].filter((el,i,all)=>
    el.getClientRects().length&&all.indexOf(el)===i&&!el.closest('[hidden],[aria-hidden="true"]')
  );
  if(!reduce&&'IntersectionObserver'in window&&targets.length){
    targets.forEach((el,index)=>{
      el.setAttribute('data-wbz-reveal','');
      const siblings=el.parentElement?[...el.parentElement.children].filter(node=>node.matches(targetsSelector)): [];
      const position=Math.max(0,siblings.indexOf(el));
      el.style.setProperty('--wbz-reveal-delay',Math.min(position*75,300)+'ms');
    });
    document.documentElement.classList.add('wbz-motion-ready');
    const observer=new IntersectionObserver((entries)=>{
      entries.forEach(entry=>{
        if(entry.isIntersecting){
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },{rootMargin:'0px 0px -8% 0px',threshold:.08});
    targets.forEach(el=>observer.observe(el));
  }
  const progress=document.createElement('div');
  progress.className='wbz-scroll-progress';
  progress.setAttribute('aria-hidden','true');
  progress.innerHTML='<span></span>';
  document.body.prepend(progress);
  const fill=progress.firstElementChild;
  let queued=false;
  function update(){
    queued=false;
    const max=document.documentElement.scrollHeight-window.innerHeight;
    const pct=max>0?Math.max(0,Math.min(1,window.scrollY/max)):0;
    fill.style.width=(pct*100).toFixed(2)+'%';
    if(header)header.classList.toggle('is-scrolled',window.scrollY>18);
  }
  function requestUpdate(){if(queued)return;queued=true;window.requestAnimationFrame(update);}
  window.addEventListener('scroll',requestUpdate,{passive:true});
  window.addEventListener('resize',requestUpdate,{passive:true});
  update();
  // Keep keyboard and touch navigation usable when the mobile menu is toggled.
  const toggle=document.querySelector('.menu-toggle');
  const nav=document.querySelector('#primary-navigation');
  if(toggle&&nav&&!toggle.hasAttribute('onclick')){
    toggle.addEventListener('click',()=>{
      const open=nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded',String(open));
    });
    nav.addEventListener('click',event=>{
      if(event.target.closest('a')){nav.classList.remove('is-open');toggle.setAttribute('aria-expanded','false');}
    });
  }
})();