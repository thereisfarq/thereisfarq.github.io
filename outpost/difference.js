
(function(){
  const overlay=document.getElementById('differenceOverlay');
  const launchButtons=[document.getElementById('launchGame'),document.getElementById('practiceGame')];
  const closeButton=document.getElementById('closeGame');
  const fullscreenButton=document.getElementById('fullscreenGame');
  const pair=document.getElementById('scenePair');
  const hintButton=document.getElementById('hintDifference');
  const nextButton=document.getElementById('nextScene');
  const hintText=document.getElementById('sceneHint');
  const toast=document.getElementById('roundToast');
  const palettes = [
    { name:'Paper proofs', bg:'#fff', ink:'#171418', colors:['#9c2227','#412833','#777','#b6b6b6','#ededed'] },
    { name:'Ink proofs', bg:'#171418', ink:'#fff', colors:['#9c2227','#ececec','#747474','#bbb','#412833'] },
    { name:'Desk proofs', bg:'#412833', ink:'#fff', colors:['#9c2227','#171418','#fff','#9a9a9a','#cecece'] },
  ];
  const positions=[
    [82,125],[202,125],[322,125],[442,125],
    [82,230],[202,230],[322,230],[442,230],
    [82,335],[202,335],[322,335],[442,335]
  ];
  const shapeTypes=['circle','square','triangle','diamond','ring','pill','star'];
  const sceneNames=['Objects with opinions','A very small studio','Colour, out of line','The organised chaos','A study in almost'];
  let round=0,score=0,streak=0,found=new Set(),targets=[],current=null,hintUsed=false,roundLocked=false,toastTimer=null,previousScene=-1,timerRemaining=60,timerInterval=null;
  let practice=false, launcher=null;
  const rand=(n)=>Math.floor(Math.random()*n);
  const pick=(a)=>a[rand(a.length)];
  const shuffle=(a)=>{for(let i=a.length-1;i>0;i--){const j=rand(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
  const esc=(s)=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  function objectSvg(o,fill){
    const x=o.x,y=o.y,s=o.size,r=o.rot||0,stroke=o.stroke||'none',sw=o.strokeWidth||0;
    const transform='translate('+x+' '+y+') rotate('+r+')';
    if(o.shape==='circle')return '<g transform="'+transform+'"><circle r="'+s*.56+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>'+(o.detail?'<circle r="'+s*.22+'" fill="'+o.detail+'"/>':'')+'</g>';
    if(o.shape==='square')return '<g transform="'+transform+'"><rect x="'+(-s*.52)+'" y="'+(-s*.52)+'" width="'+(s*1.04)+'" height="'+(s*1.04)+'" rx="'+(o.round?8:1)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>'+(o.detail?'<path d="M '+(-s*.24)+' 0 H '+(s*.24)+'" stroke="'+o.detail+'" stroke-width="3" stroke-linecap="round"/>':'')+'</g>';
    if(o.shape==='triangle')return '<g transform="'+transform+'"><path d="M 0 '+(-s*.64)+' L '+(s*.62)+' '+(s*.48)+' L '+(-s*.62)+' '+(s*.48)+' Z" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>'+(o.detail?'<circle cy="'+(s*.12)+'" r="'+(s*.13)+'" fill="'+o.detail+'"/>':'')+'</g>';
    if(o.shape==='diamond')return '<g transform="'+transform+'"><path d="M 0 '+(-s*.7)+' L '+(s*.62)+' 0 L 0 '+(s*.7)+' L '+(-s*.62)+' 0 Z" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>'+(o.detail?'<path d="M -5 0 H 5" stroke="'+o.detail+'" stroke-width="3"/>':'')+'</g>';
    if(o.shape==='ring')return '<g transform="'+transform+'"><circle r="'+s*.54+'" fill="none" stroke="'+fill+'" stroke-width="'+Math.max(5,s*.24)+'"/>'+(o.detail?'<circle r="'+s*.15+'" fill="'+o.detail+'"/>':'')+'</g>';
    if(o.shape==='pill')return '<g transform="'+transform+'"><rect x="'+(-s*.72)+'" y="'+(-s*.38)+'" width="'+(s*1.44)+'" height="'+(s*.76)+'" rx="'+(s*.38)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>'+(o.detail?'<circle cx="'+(s*.3)+'" r="'+(s*.12)+'" fill="'+o.detail+'"/>':'')+'</g>';
    return '<g transform="'+transform+'"><path d="M0 '+(-s*.7)+' L'+(s*.18)+' '+(-s*.2)+' L'+(s*.68)+' '+(-s*.2)+' L'+(s*.28)+' '+(s*.12)+' L'+(s*.42)+' '+(s*.62)+' L0 '+(s*.32)+' L'+(-s*.42)+' '+(s*.62)+' L'+(-s*.28)+' '+(s*.12)+' L'+(-s*.68)+' '+(-s*.2)+' L'+(-s*.18)+' '+(-s*.2)+' Z" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>'+(o.detail?'<circle r="'+(s*.12)+'" fill="'+o.detail+'"/>':'')+'</g>';
  }
  function createScene(){
    let paletteIndex=rand(palettes.length);if(paletteIndex===previousScene)paletteIndex=(paletteIndex+1+rand(palettes.length-1))%palettes.length;previousScene=paletteIndex;
    const palette=palettes[paletteIndex],objects=[];
    const chosenPositions=shuffle(positions.map((p,i)=>({p,i}))).slice(0,10).sort((a,b)=>a.i-b.i);
    chosenPositions.forEach(({p,i},j)=>{
      const x=p[0]+rand(21)-10,y=p[1]+rand(17)-8;
      objects.push({id:j,x,y,baseX:x,baseY:y,shape:pick(shapeTypes),size:16+rand(12),rot:rand(50)-25,color:pick(palette.colors.slice(0,4)),detail:Math.random()<.55?pick(palette.colors.slice(0,4)):null,round:Math.random()<.5,stroke:Math.random()<.2?palette.ink:'none',strokeWidth:2});
    });
    const diffIndices=shuffle(objects.map((_,i)=>i)).slice(0,5);
    const right=objects.map(o=>({...o}));
    const changeNames=[];
    diffIndices.forEach(idx=>{
      const o=right[idx];
      const canRotate=o.shape!=='circle'&&o.shape!=='ring';
      const options=canRotate?[0,1,2,3,4]:[0,1,2,4];
      const type=pick(options);
      if(type===0){let c=pick(palette.colors.filter(c=>c!==o.color));o.color=c;changeNames.push('colour');}
      else if(type===1){o.shape=shapeTypes[(shapeTypes.indexOf(o.shape)+1+rand(shapeTypes.length-1))%shapeTypes.length];changeNames.push('shape');}
      else if(type===2){o.size=Math.max(12,Math.min(34,o.size+(Math.random()<.5?-1:1)*(7+rand(8))));changeNames.push('size');}
      else if(type===3){o.rot=(o.rot+28+rand(25))%360;changeNames.push('angle');}
      else{
        const detailColours=palette.colors.filter(c=>c!==o.color&&c!==palette.bg);
        const visibleDetail=o.detail&&o.detail!==o.color&&o.detail!==palette.bg;
        o.detail=visibleDetail?null:pick(detailColours);
        changeNames.push('detail');
      }
    });
    const label=pick(sceneNames);
    return {palette,objects,right,diffIndices,label,changeNames};
  }
  function sceneSvg(scene,side){
    const isRight=side==='right',list=isRight?scene.right:scene.objects;
    const title=isRight?'Right — find the changes':'Left — original';
    let s='<svg class="scene-svg" viewBox="0 0 600 420" role="img" aria-label="'+title+'" data-side="'+side+'" xmlns="http://www.w3.org/2000/svg">';
    s+='<rect width="600" height="420" fill="'+scene.palette.bg+'"/>';
    s+='<path d="M0 76 H600" stroke="'+scene.palette.ink+'" stroke-opacity=".18"/>';
    s+='<text x="32" y="34" class="scene-label" fill="'+scene.palette.ink+'">'+esc(scene.palette.name.toUpperCase())+'</text>';
    s+='<text x="32" y="56" class="tiny-copy" fill="'+scene.palette.ink+'" opacity=".7">'+esc(scene.label.toUpperCase())+'</text>';
    s+='<circle cx="556" cy="34" r="10" fill="'+scene.palette.colors[0]+'"/><circle cx="556" cy="34" r="3" fill="'+scene.palette.bg+'"/>';
    s+='<path d="M30 390 H570" stroke="'+scene.palette.ink+'" stroke-opacity=".2"/>';
    s+='<text x="32" y="407" class="tiny-copy" fill="'+scene.palette.ink+'" opacity=".6">STUDY NO. '+String(round).padStart(3,'0')+'</text>';
    s+='<text x="568" y="407" text-anchor="end" class="tiny-copy" fill="'+scene.palette.ink+'" opacity=".6">THEREISFARQ®</text>';
    list.forEach(o=>{s+=objectSvg(o,o.color)});
    scene.diffIndices.forEach(idx=>{
      const o=scene.objects[idx];
      s+='<circle class="hit-target" tabindex="0" role="button" aria-label="Mark difference '+(scene.diffIndices.indexOf(idx)+1)+' on '+(isRight?'right':'left')+' image" data-target="'+idx+'" cx="'+o.x+'" cy="'+o.y+'" r="34"/>';
      if(found.has(idx))s+='<circle class="found-ring" cx="'+o.x+'" cy="'+o.y+'" r="25"/><text class="found-number" x="'+o.x+'" y="'+o.y+'">'+(scene.diffIndices.indexOf(idx)+1)+'</text>';
    });
    s+='</svg>';
    return s;
  }
  function renderScene(){
    stopTimer();
    toast.textContent='';toast.classList.remove('show');
    current=createScene();found=new Set();hintUsed=false;roundLocked=false;targets=current.diffIndices.slice();timerRemaining=60;updateTimer();
    document.getElementById('endlessRound').textContent=String(round).padStart(2,'0');
    document.getElementById('endlessScore').textContent=score;
    document.getElementById('endlessStreak').textContent=streak+'×';
    document.getElementById('endlessFound').textContent='0/5';
    document.getElementById('differenceStatus').textContent='0 of 5 found';
    document.getElementById('differenceTitle').innerHTML='Look closer<span>.</span>';
    document.getElementById('differenceProgress').style.width='0%';
    document.querySelector('.scene-pair').innerHTML='<section class="scene-card"><div class="scene-card-head"><b>01 / ORIGINAL</b><span>Take it in</span></div>'+sceneSvg(current,'left')+'</section><section class="scene-card"><div class="scene-card-head"><b>02 / THE DIFFERENCE</b><span>Tap the changes</span></div>'+sceneSvg(current,'right')+'</section>';
    hintText.innerHTML=practice?'Find all five differences at your own pace.':'Every round is a new composition. <strong>&nbsp;You have 60 seconds.</strong>';
    hintButton.disabled=false;hintButton.textContent='Give me a hint';nextButton.disabled=true;nextButton.textContent='Next scene ↗';
    pair.querySelectorAll('.hit-target').forEach(el=>{
      el.addEventListener('click',()=>findDifference(Number(el.dataset.target)));
      el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();findDifference(Number(el.dataset.target));}});
    });
  }
  function updateTimer(){
    const timer=document.getElementById('roundTimer');
    if(!timer)return;
    timer.textContent=practice?'Untimed':timerRemaining+'s';
    timer.classList.toggle('timer-urgent',!practice&&timerRemaining<=10);
  }
  function stopTimer(){
    if(timerInterval!==null){clearInterval(timerInterval);timerInterval=null;}
  }
  function startTimer(){
    stopTimer();
    if(practice||roundLocked||!overlay.classList.contains('is-open'))return;
    updateTimer();
    timerInterval=setInterval(()=>{
      if(!overlay.classList.contains('is-open')||roundLocked){stopTimer();return;}
      timerRemaining=Math.max(0,timerRemaining-1);updateTimer();
      if(timerRemaining===0){
        stopTimer();roundLocked=true;streak=0;
        document.getElementById('endlessStreak').textContent='0×';
        document.getElementById('differenceTitle').innerHTML='Time is up<span>.</span>';
        const missed = current.diffIndices.filter(idx => !found.has(idx));
        for (const idx of missed) {
          const object = current.objects[idx];
          pair.querySelectorAll('[data-target="' + idx + '"]').forEach(target => {
            target.style.pointerEvents = 'none';
            target.setAttribute('tabindex', '-1');
            target.insertAdjacentHTML('afterend', '<circle class="found-ring" cx="' + object.x +
              '" cy="' + object.y + '" r="25" stroke-dasharray="4 4"/>');
          });
        }
        const changes = missed.map(idx => current.changeNames[current.diffIndices.indexOf(idx)]);
        hintText.textContent = 'Found ' + found.size + ' of 5. The dashed rings show what you missed: ' + changes.join(', ') + '.';
        nextButton.disabled=false;nextButton.textContent='Try another scene ↗';
        showToast('Time is up · '+found.size+'/5 found');
      }
    },1000);
  }
  function findDifference(idx){
    if(roundLocked||found.has(idx)||!current.diffIndices.includes(idx))return;
    found.add(idx);score+=hintUsed?5:10;streak++;
    document.getElementById('endlessScore').textContent=score;
    document.getElementById('endlessStreak').textContent=streak+'×';
    document.getElementById('endlessFound').textContent=found.size+'/5';
    document.getElementById('differenceStatus').textContent=found.size+' of 5 found';
    document.getElementById('differenceProgress').style.width=(found.size/5*100)+'%';
    pair.querySelectorAll('[data-target="'+idx+'"]').forEach(target=>{
      target.setAttribute('aria-label','Difference found');target.setAttribute('tabindex','-1');target.style.pointerEvents='none';
      target.insertAdjacentHTML('afterend','<circle class="found-ring" cx="'+current.objects[idx].x+'" cy="'+current.objects[idx].y+'" r="25"/><text class="found-number" x="'+current.objects[idx].x+'" y="'+current.objects[idx].y+'">'+found.size+'</text>');
    });
    hintText.innerHTML='<strong>Nice catch.</strong> '+(5-found.size===0?'You found every difference.':' '+(5-found.size)+' '+((5-found.size)===1?'detail':'details')+' left to find.');
    if(found.size===5){
      roundLocked=true;stopTimer();nextButton.disabled=false;nextButton.textContent='Next scene ↗';
      document.getElementById('differenceTitle').innerHTML='All found<span>!</span>';
      hintText.innerHTML='<strong>Five for five.</strong> New scene, new details — keep going.';
      showToast('All differences found! +'+(hintUsed?25:50)+' points');
    }
  }
  function showToast(message){
    toast.textContent=message;toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('show'),1150);
  }
  function giveHint(){
    if(roundLocked||hintUsed)return;
    const missing=current.diffIndices.filter(i=>!found.has(i));
    if(!missing.length)return;
    hintUsed=true;streak=0;document.getElementById('endlessStreak').textContent='0×';
    const idx=missing[0],o=current.objects[idx];
    const svg=pair.querySelector('[data-side="right"]');
    const target=svg.querySelector('[data-target="'+idx+'"]');
    if(target){target.style.stroke='rgba(255,255,255,.8)';target.style.strokeDasharray='5 5';target.setAttribute('r','38');}
    hintText.innerHTML='Hint: inspect the area around <strong>'+Math.round(o.x/600*100)+'% across</strong> the scene. Points are halved for this find.';
    hintButton.disabled=true;hintButton.textContent='Hint used';
  }
  function launch(button){
    const nextPractice=button.id==='practiceGame';
    if(practice!==nextPractice)round=0;
    practice=nextPractice;launcher=button;
    overlay.classList.add('is-open');overlay.setAttribute('aria-hidden','false');document.body.style.overflow='hidden';document.querySelector('.canvas').inert=true;
    if(!round){round=1;score=0;streak=0;renderScene();}
    startTimer();closeButton.focus();
  }
  async function close(){
    stopTimer();overlay.classList.remove('is-open');overlay.setAttribute('aria-hidden','true');document.body.style.overflow='';document.querySelector('.canvas').inert=false;
    if(document.fullscreenElement){try{await document.exitFullscreen()}catch(e){}}
    launcher?.focus();
  }
  launchButtons.forEach(b=>{if(b)b.addEventListener('click',e=>{e.preventDefault();launch(b)})});
  closeButton.addEventListener('click',close);
  overlay.addEventListener('click',e=>{if(e.target===overlay)close()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&overlay.classList.contains('is-open'))close()});
  fullscreenButton.addEventListener('click',async()=>{
    try{if(!document.fullscreenElement){await overlay.requestFullscreen();fullscreenButton.innerHTML='⛶ <span class="fullscreen-label">Exit fullscreen</span>'}else{await document.exitFullscreen();fullscreenButton.innerHTML='⛶ <span class="fullscreen-label">Fullscreen</span>'}}catch(e){showToast('Your browser keeps this in-app fullscreen.');}
  });
  document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)fullscreenButton.innerHTML='⛶ <span class="fullscreen-label">Fullscreen</span>'});
  hintButton.addEventListener('click',giveHint);
  nextButton.addEventListener('click',()=>{
    if(!roundLocked)return;
    round++;renderScene();startTimer();
    const main=overlay.querySelector('.difference-main');if(main)main.scrollTop=0;
  });
  // Accessible mobile-friendly hit targets remain keyboard operable.
  renderScene();
})();
