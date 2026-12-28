(()=>{'use strict';
 const now=new Date();
 const active=now.getMonth()===11||(now.getMonth()===0&&now.getDate()<=7);
 if(!active||document.querySelector('[data-wbz-seasonal]'))return;
 const reduced=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const banner=document.createElement('aside');
 banner.className='wbz-seasonal-banner';
 banner.setAttribute('data-wbz-seasonal','');
 banner.setAttribute('aria-label','Seasonal greeting');
 banner.innerHTML='<span class="wbz-seasonal-star" aria-hidden="true">✦</span><span class="wbz-seasonal-kicker">SEASON’S GREETINGS</span><span class="wbz-seasonal-message">Wishing you a bright season of ideas, innovation and new beginnings.</span><span class="wbz-seasonal-star" aria-hidden="true">✦</span>';
 const header=document.querySelector('header,nav');
 if(header&&header.parentNode)header.parentNode.insertBefore(banner,header);else document.body.prepend(banner);
 if(reduced)return;
 const snow=document.createElement('div');snow.className='wbz-seasonal-snow';snow.setAttribute('aria-hidden','true');
 const count=window.matchMedia('(max-width: 680px)').matches?14:30;
 for(let i=0;i<count;i++){const flake=document.createElement('i');flake.textContent='·';flake.style.left=((i*37)%100)+'%';flake.style.fontSize=(9+(i%4)*3)+'px';flake.style.animationDuration=(12+(i%7)*2)+'s';flake.style.animationDelay=(-i*.9)+'s';snow.appendChild(flake);}
 document.body.appendChild(snow);
})();