// Sky, sunlight and showers share the landscape clock and its pause controls.
function createWeather(backdrop, portrait, redraw) {
  const picker = document.querySelector('.weather');
  const toggle = document.querySelector('#forecast');
  const label = toggle.querySelector('span');
  const choices = document.querySelector('#scenes');
  const warmth = document.querySelector('.warmth');
  const storm = document.querySelector('.light');
  const cycle = [
    {id:'sunrise', duration:14},
    {id:'day', duration:7},
    {id:'rain', duration:15},
    {id:'sunset', duration:16}
  ];
  const tau = Math.PI*2;
  let mode = 'auto';
  let elapsed = 0;
  let phase = 0;
  let rain = 0;
  let fall = 0;
  let sky, cloud, disc, horizon;
  let width, height;

  function menu(open) {
    toggle.setAttribute('aria-expanded',String(open));
    choices.hidden = !open;
  }
  toggle.onclick = () => menu(choices.hidden);
  document.addEventListener('pointerdown', e => {
    if (!picker.contains(e.target)) menu(false);
  });
  picker.onfocusout = e => {
    if (!picker.contains(e.relatedTarget)) menu(false);
  };
  picker.onkeydown = e => {
    if (e.key === 'Escape') {
      menu(false);
      toggle.focus();
    }
  };
  choices.onclick = e => {
    const button = e.target.closest('button');
    if (!button) return;
    mode = button.dataset.scene;
    elapsed = mode !== 'auto' && theatre.classList.contains('paused') ? 9.5 : 0;
    phase = 0;
    for (const item of choices.children) item.setAttribute('aria-pressed',String(item === button));
    menu(false);
    toggle.focus({preventScroll:true});
    redraw();
  };

  // The ridgelines keep the moving paper sun behind the buildings and trees.
  const wide = new Path2D(`M0 0H1672V280L1661 276 1654 251 1644 215 1631 252 1623 282
    1593 291 1571 304 1557 327 1521 350 1502 345 1489 295 1476 345 1444 363 1425 389
    1425 413 1396 421 1422 434 1423 468 1391 493 1380 458 1363 418 1339 496 1333 531
    1290 542 1255 565 1217 594 1219 635 1252 636 1181 676 1121 673 1020 729 960 731 838 776
    748 738 699 738 602 684 528 688 477 650 454 570 435 609 417 577 393 566 365 471
    345 509 323 476 303 410 289 433 267 422 258 399 246 389 233 378 218 381 205 368
    182 371 166 349 154 332 145 326 135 319 118 318 104 313 92 295 63 280 44 247
    27 170 12 209 0 225Z`);
  const tall = new Path2D(`M0 0H912V1299L899 1284 892 1260 874 1303 835 1325 816 1335
    797 1302 786 1337 758 1350 748 1376 737 1383 756 1394 753 1433 739 1440
    718 1388 693 1456 655 1476 630 1495 643 1526 597 1542 573 1540 465 1606 380 1554
    323 1546 301 1526 282 1468 268 1501 244 1474 229 1419 214 1448 189 1370 180 1392
    142 1378 129 1344 103 1318 69 1312 50 1296 23 1243 0 1287Z`);

  function surface(w,h) {
    const layer = document.createElement('canvas');
    layer.width = w;
    layer.height = h;
    return layer.getContext('2d');
  }

  // Sample plain paper from the artwork so the animated layers keep its grain.
  function cutPaper(context,shape,ink) {
    context.save();
    context.shadowColor = '#68361750';
    context.shadowBlur = 13;
    context.shadowOffsetY = 9;
    context.fillStyle = '#ffefd8';
    context.fill(shape);
    context.restore();
    context.save();
    context.clip(shape);
    context.drawImage(sky,140,75,context.canvas.width,context.canvas.height,0,0,context.canvas.width,context.canvas.height);
    context.globalCompositeOperation = ink;
    context.fillStyle = ink === 'screen' ? '#fbc89488' : '#ff994d';
    context.fill(shape);
    context.restore();
    context.strokeStyle = '#fff8e5ad';
    context.lineWidth = 2;
    context.stroke(shape);
  }

  function resize(w,h) {
    width = w;
    height = h;
    horizon = portrait.matches ? tall : wide;
    const paper = surface(backdrop.naturalWidth,backdrop.naturalHeight);
    const texture = portrait.matches ? [160,382,615,720] : [421,35,820,487];
    paper.drawImage(backdrop,...texture,0,0,paper.canvas.width,paper.canvas.height);
    sky = paper.canvas;

    const circle = surface(260,260);
    const sun = new Path2D();
    sun.arc(130,122,110,0,tau);
    cutPaper(circle,sun,'multiply');
    disc = circle.canvas;

    const folds = surface(594,230);
    cutPaper(folds,new Path2D(`M20 154 Q36 140 70 143 Q80 74 158 94
      C177 -4 317 -14 347 80 Q418 69 435 120 C490 96 504 165 572 140
      Q524 178 465 164 Q429 203 358 176 Q287 212 234 175 Q153 213 104 166 Q74 178 20 154Z`),'screen');
    cutPaper(folds,new Path2D(`M48 153 Q84 158 109 128 Q169 88 214 138 C233 57 336 62 337 118
      Q395 113 434 145 Q468 153 497 146 Q467 178 418 166 Q362 193 294 160 Q239 201 174 159 Q120 182 48 153Z`),'screen');
    cutPaper(folds,new Path2D(`M135 162 Q157 157 178 146 Q203 133 231 148
      C276 187 318 110 271 116 Q259 117 261 135 C228 76 349 70 331 138
      Q344 129 364 145 Q390 165 418 155 C360 191 353 143 318 162 Q277 196 212 160 Q177 175 135 162Z`),'screen');
    cloud = folds.canvas;
  }

  const smooth = (seconds,start,end) => {
    const portion = Math.max(0,Math.min(1,(seconds-start)/(end-start)));
    return portion*portion*(3-2*portion);
  };

  function conditions(delta) {
    elapsed += delta;
    if (mode === 'auto' && elapsed >= cycle[phase].duration) {
      elapsed -= cycle[phase].duration;
      phase = (phase+1)%cycle.length;
    }
    const scene = mode === 'auto' ? (still.matches ? 'day' : cycle[phase].id) : mode;
    const seconds = still.matches ? 9.5 : elapsed;
    const sunset = scene === 'sunset';
    const solar = scene === 'sunrise' || sunset;
    const progress = solar ? smooth(seconds,0,11) : 1;
    // Both golden hours open on ivory, pass through amber and deepen to red.
    const release = mode === 'auto' ? 1-smooth(seconds,cycle[phase].duration-3,cycle[phase].duration) : 1;
    const amber = solar ? smooth(seconds,.5,5.2)*release : 0;
    const scarlet = solar ? smooth(seconds,5,9.3)*release : 0;
    rain = scene === 'rain' ? smooth(seconds,0,mode==='auto' ? 3 : 1.4)*release : 0;
    fall += delta*(.78+rain*.08);
    const west = sunset || (scene === 'rain' && seconds>7);
    const elevation = sunset ? 1-progress : progress;
    if (toggle.dataset.phase !== scene) {
      const title = choices.querySelector('[data-scene="'+scene+'"]').textContent;
      label.textContent = title;
      toggle.dataset.phase = scene;
      toggle.title = 'Choose scenery - '+title;
      toggle.setAttribute('aria-label',toggle.title);
      toggle.classList.toggle('wet',scene==='rain');
    }
    warmth.style.setProperty('--amber',amber.toFixed(3));
    warmth.style.setProperty('--scarlet',scarlet.toFixed(3));
    storm.style.setProperty('--rain',rain.toFixed(3));
    const temperature = amber>.4 ? 'warm' : rain>.36 ? 'rain' : 'light';
    if (temperature!==theatre.dataset.heat) theatre.dataset.heat = temperature;
    theatre.toggleAttribute('data-dusk',scarlet>.66);
    return {west,elevation,rain,scarlet};
  }

  function drawSky(ctx,time,delta) {
    const {west,elevation,rain,scarlet} = conditions(delta);
    const sx = width/sky.width;
    const sy = height/sky.height;
    ctx.save();
    ctx.scale(sx,sy);
    ctx.clip(horizon);
    ctx.drawImage(sky,0,0);
    ctx.scale(1/sx,1/sy);
    if (rain<1) {
      const sunX = width*(west ? .793-.034*elevation : .116+.035*elevation);
      const sunY = height*(portrait.matches ? .821-.16*elevation : (west ? .592-.30*elevation : .45-.165*elevation));
      const size = portrait.matches ? width*.18 : Math.min(width*.135,height*.23);
      warmth.style.setProperty('--sun-x',sunX.toFixed(1)+'px');
      warmth.style.setProperty('--sun-y',sunY.toFixed(1)+'px');
      warmth.style.setProperty('--radius',(size*.41).toFixed(1)+'px');
      ctx.globalAlpha = 1-rain;
      const glow = ctx.createRadialGradient(sunX,sunY,0,sunX,sunY,size*1.25);
      glow.addColorStop(0,'#ffcc4bc9');
      glow.addColorStop(1,'#ffad1900');
      ctx.fillStyle = glow;
      ctx.fillRect(0,0,width,height);
      ctx.drawImage(disc,sunX-size*.5,sunY-size*.47,size,size);
      ctx.globalAlpha *= scarlet*.88;
      ctx.fillStyle = '#fff6c2';
      ctx.beginPath();
      ctx.arc(sunX,sunY,size*110/260,0,tau);
      ctx.fill();
    }
    function drift(x,y,span,flip,opacity=1) {
      const w = span*width;
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.translate(x*width,y*height);
      if (flip) ctx.scale(-1,1);
      ctx.drawImage(cloud,-w/2,-w*.196,w,w*.39);
      ctx.restore();
    }
    const span = portrait.matches ? .36 : .269;
    drift(.035+.089*Math.sin(time*.26),.173+.015*Math.cos(time*.35),span,false);
    drift(.962-.089*Math.sin(time*.21+.7),.205+.012*Math.cos(time*.43),span*.91,true);
    if (rain>0) {
      for (let i=0;i<5;i++) {
        const x = ((time*.03+i*.285)%1.425)-.22;
        drift(x,.04+.06*Math.sin(i*9+time*.3),span*1.75,i%2,rain);
      }
    }
    ctx.restore();
  }

  const streaks = Array.from({length:420},()=>({
    x:Math.random(), y:Math.random(), speed:.55+Math.random()*.55
  }));
  function shower(ctx,time) {
    if (!rain) return;
    const wind = .14+.065*Math.sin(time*.81);
    const amount = Math.min(streaks.length,Math.round(width*height/2500));
    ctx.save();
    ctx.lineCap = 'round';
    for (let layer=0;layer<2;layer++) {
      ctx.strokeStyle = layer ? '#f7ffff' : '#315874';
      ctx.globalAlpha = rain*(layer ? .82 : .33);
      ctx.lineWidth = layer ? 1.45 : 1;
      ctx.beginPath();
      for(let i=layer;i<amount;i+=2) {
        const drop = streaks[i];
        const x = width*((drop.x+time*.1*drop.speed)%1);
        const y = height*((drop.y+fall*drop.speed)%1);
        const length = drop.speed*(layer ? 19 : 12);
        ctx.moveTo(x,y);
        ctx.lineTo(x+length*wind,y+length);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  return {resize, drawSky, shower, get rainfall() {return rain}};
}
