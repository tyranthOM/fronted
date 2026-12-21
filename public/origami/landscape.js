(() => {
  const canvas = document.querySelector('.landscape');
  const ctx = canvas.getContext('2d');
  const backdrop = document.querySelector('picture img');
  const control = document.querySelector('#motion');
  const portrait = matchMedia('(max-aspect-ratio:1/1)');
  const tau = 2 * Math.PI;
  let width, height, scale, boat, water;
  let time = 0;
  let sailingTime = 0;
  let frame, previous;
  let paused = false;
  const drops = [];
  const weather = createWeather(backdrop,portrait,() => {
    if (water) paint();
  });

  // Use the boat printed in each scene as a separate moving paper cutout.
  // Coordinates refer to the original landscape and portrait artwork.
  const wideBoat = {
    center: 1059, base: 893, left: 978, top: 816, right: 1142, bottom: 923, source: 757,
    hull: new Path2D('M1001 857 L1042 867 L1059 845 L1076 867 L1117 857 L1095 893 L1024 893Z')
  };
  const tallBoat = {
    center: 467, base: 1700, left: 398, top: 1639, right: 536, bottom: 1727, source: 274,
    hull: new Path2D('M419 1672 L451 1678 L467 1660 L481 1678 L513 1672 L497 1700 L438 1700Z')
  };
  function sizeScene() {
    if (!backdrop.naturalWidth) return;
    width = theatre.clientWidth;
    height = theatre.clientHeight;
    const dpr = Math.min(devicePixelRatio, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    weather.resize(width,height);
    scale = Math.min(1.65, Math.max(.66, Math.min(width/1120,height/720)));
    boat = portrait.matches ? tallBoat : wideBoat;

    // Continue the adjacent strip of lake behind the moving boat, feathering the joins.
    water = document.createElement('canvas');
    water.width = boat.right-boat.left;
    water.height = boat.bottom-boat.top;
    const patch = water.getContext('2d');
    patch.drawImage(backdrop,boat.source,boat.top,water.width,water.height,0,0,water.width,water.height);
    const edge = patch.createLinearGradient(0,0,water.width,0);
    edge.addColorStop(0,'transparent');
    edge.addColorStop(.13,'black');
    edge.addColorStop(.87,'black');
    edge.addColorStop(1,'transparent');
    patch.globalCompositeOperation = 'destination-in';
    patch.fillStyle = edge;
    patch.fillRect(0,0,water.width,water.height);
    paint();
  }

  function ripple(x,y,age,radius) {
    ctx.strokeStyle = 'rgba(255,255,233,' + .85*(1-age) + ')';
    ctx.lineWidth = 1.4*scale;
    ctx.beginPath();
    ctx.ellipse(x,y,radius*age,Math.max(.4,radius*age*.145),0,0,tau);
    ctx.stroke();
  }

  function drawLake() {
    const sx = width/backdrop.naturalWidth;
    const sy = height/backdrop.naturalHeight;
    const boatScale = portrait.matches ? width/912 : Math.min(sx,sy*1.18);
    // The red boat lands on the opposite side, so hold this bearing while it sails.
    const x = width*(.52+.14*Math.cos(sailingTime*.36));
    const side = x < width*.50 ? 'left' : 'right';
    if (theatre.dataset.harbour !== side) theatre.dataset.harbour = side;
    const y = boat.base*sy + 2*scale*Math.sin(time*2.8);
    ctx.drawImage(water,boat.left*sx,boat.top*sy,water.width*sx,water.height*sy);
    ctx.fillStyle = '#17504c4a';
    ctx.beginPath();
    ctx.ellipse(x,y+1,47*boatScale,4*boatScale,0,0,tau);
    ctx.fill();
    for (let i=0;i<3;i++) {
      const age = (time*.6+i/3)%1;
      const trailX = width*(.52+.14*Math.cos((sailingTime-age*.95)*.36));
      ripple(trailX,y+1,age,boatScale*100);
    }
    for(const drop of drops) {
      ripple(drop.x*width,drop.y*height,time-drop.start,scale*70);
    }
    for (let i=0;i<5;i++) {
      const age = (time*.45+i*.6)%2.4;
      if (age<1) ripple((.26+i*.12)*width, y+(i%2 ? -10 : 4)*scale,age,23*scale);
    }
    if (weather.rainfall) {
      ctx.save();
      ctx.globalAlpha = weather.rainfall;
      for (let i=0; i<32; i++) {
        const age = (time*1.75 + i*.379)%1;
        const x = (.22+(i*.173)%.56)*width;
        const line = portrait.matches ? .951 : .88;
        ripple(x,(line+(i*.383%1)*(.99-line))*height,age,16*scale);
      }
      ctx.restore();
    }

    ctx.save();
    ctx.translate(x,y);
    ctx.scale(boatScale,boatScale);
    ctx.rotate(.048*Math.sin(time*2.1));
    ctx.translate(-boat.center,-boat.base);
    ctx.save();
    ctx.clip(boat.hull);
    ctx.drawImage(backdrop,0,0);
    ctx.restore();
    const mastTop = boat.base - (portrait.matches ? 61 : 75);
    ctx.translate(boat.center,mastTop);
    ctx.strokeStyle = '#b77d40';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0,0);
    ctx.lineTo(0,boat.base-mastTop-13);
    ctx.stroke();
    ctx.scale(portrait.matches ? .8 : 1,1);
    const flutter = Math.sin(time*5)*3;
    ctx.beginPath();
    ctx.moveTo(1,3);
    ctx.bezierCurveTo(16,2+flutter,24,11-flutter,42,6+flutter);
    ctx.lineTo(29,15+flutter);
    ctx.lineTo(42,23+flutter);
    ctx.bezierCurveTo(25,27-flutter,17,18+flutter,1,23);
    ctx.fillStyle = '#d72816';
    ctx.fill();
    ctx.restore();
  }

  function paper(shape,ink) {
    ctx.fillStyle = ink;
    ctx.fill(shape);
  }
  const wing = new Path2D('M-6 0L-17 -16L1 -10L7 0Z');
  const wingFold = new Path2D('M-17 -16L-6 0L2 -2Z');
  const swallow = new Path2D('M-17 -4L-2 0L6 -3L12 0L7 1L-2 4L-18 6L-11 1Z');
  function flock() {
    for(let i=0; i<3; i++) {
      const progress = (time/19+.19)%1;
      const lane = [0,1,-.32][i];
      const x = progress*1.3-.1-i*(portrait.matches ? .067 : .038);
      const arc = Math.cos(x*tau);
      // The flock passes above the title on desktop and below the crane on phones.
      const headerClearance = .072*Math.exp(-(((x-.687)/.094)**2));
      const y = portrait.matches ? .705-.016*arc : .04+.25*((1+arc)/2)**2.35+headerClearance;
      const flap = Math.sin(time*5+i*1.7);
      const size = scale*(1.14-i*.17);
      ctx.save();
      ctx.translate(x*width,y*height+scale*(lane*13+3*Math.sin(time*1.9+i)));
      ctx.rotate((portrait.matches ? .16 : -.32)*Math.sin(tau*x));
      ctx.scale(size,size);
      ctx.save();
      ctx.transform(-.54,0,-.26,.66+.24*flap,0,0);
      paper(wing,'#549087');
      ctx.restore();
      paper(swallow,'#113d43');
      ctx.scale(1,.28+.65*flap);
      paper(wing,'#28736c');
      paper(wingFold,'#164e4a');
      ctx.restore();
    }
  }

  const upper = new Path2D('M0 1L6 -10L18 -14L15 -3L7 3Z');
  const lower = new Path2D('M0 1L14 0L10 10L4 8Z');
  const fold = new Path2D('M0 1L18 -14L7 3Z');
  function butterfly(side,phase) {
    const t = time+phase;
    const span = portrait.matches ? .095 : .06;
    const x = .5+side*(.3+span*Math.cos(t*.85)+.029*Math.sin(t*1.8));
    const lift = (portrait.matches ? .816 : .65)+.063*Math.sin(t*.93)+.019*Math.sin(t*2.7);
    const wingBeat = Math.sin(t*15+Math.sin(t*2));
    ctx.save();
    ctx.translate(width*x,height*lift+wingBeat*2);
    ctx.rotate(Math.sin(t*1.5)*.57+side*.25);
    ctx.scale(scale,scale);
    ctx.fillStyle = '#583316';
    ctx.fillRect(-1,-5,2,13);
    for(const half of [-1,1]) {
      ctx.save();
      ctx.scale(half*(.61+.37*wingBeat),1);
      paper(lower,side<0 ? '#e35421' : '#c93022');
      paper(upper,side<0 ? '#ffbe27' : '#ff7040');
      paper(fold,side<0 ? '#f48814' : '#ed4626');
      ctx.restore();
    }
    ctx.restore();
  }

  function paint(delta=0) {
    ctx.clearRect(0,0,width,height);
    weather.drawSky(ctx,time,delta);
    if (!still.matches) {
      drawLake();
      ctx.save();
      ctx.globalAlpha = 1-weather.rainfall;
      flock();
      butterfly(-1,1.5);
      butterfly(1,8);
      ctx.restore();
    }
    weather.shower(ctx,time);
  }
  function animate(now) {
    frame = requestAnimationFrame(animate);
    if (now-previous < 1000/40) return;
    const elapsed = Math.min((now-previous)/1000,.08);
    time += elapsed;
    if (!travel.firstElementChild) sailingTime += elapsed;
    previous = now;
    while(drops.length && time-drops[0].start>=1) drops.shift();
    if (water) paint(elapsed);
  }
  function syncMotion() {
    cancelAnimationFrame(frame);
    theatre.classList.toggle('paused',paused || note.open);
    if (still.matches && water) paint();
    if (paused || still.matches || document.hidden || note.open) return;
    previous = performance.now();
    frame = requestAnimationFrame(animate);
  }
  function splash(event) {
    if (still.matches || paused || note.open) return;
    const bounds = canvas.getBoundingClientRect();
    const x = (event.clientX-bounds.left)/width;
    const y = (event.clientY-bounds.top)/height;
    if (y < (portrait.matches ? .946 : .875) || x < .21 || x > .79) return;
    if(event.type==='pointermove' && drops.length && time-drops.at(-1).start<.09) return;
    drops.push({x,y,start:time});
  }
  theatre.addEventListener('pointermove',splash);
  theatre.addEventListener('pointerdown',splash);
  control.onclick = () => {
    paused = !paused;
    const label = paused ? 'Play scenery' : 'Pause scenery';
    control.title = label;
    control.setAttribute('aria-label',label);
    syncMotion();
  };
  backdrop.addEventListener('load',sizeScene);
  new ResizeObserver(sizeScene).observe(theatre);
  new MutationObserver(syncMotion).observe(note,{attributes:true,attributeFilter:['open']});
  document.addEventListener('visibilitychange',syncMotion);
  still.addEventListener('change',syncMotion);
  syncMotion();
})();
