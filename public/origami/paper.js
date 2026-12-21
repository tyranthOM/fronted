const theatre = document.querySelector('.theatre');
const note = document.querySelector('dialog');
const crane = document.querySelector('#unfold');
const travel = document.querySelector('.travel');
const statusText = document.querySelector('#status');
const still = matchMedia('(prefers-reduced-motion: reduce)');

crane.onclick = () => {
  theatre.classList.add('busy');
  note.showModal();
  note.scrollTop = 0;
};
note.onclose = () => {
  if (!travel.firstElementChild) theatre.classList.remove('busy');
};
note.addEventListener('click', event => {
  if (event.target === note) note.close();
});

// Both a tap and a downward pull open the fold.
let grip = null;
crane.onpointerdown = event => {
  if (!event.isPrimary || event.button !== 0) return;
  grip = event.clientY;
  crane.setPointerCapture(event.pointerId);
};
crane.onpointermove = event => {
  if (grip === null || still.matches) return;
  const offset = Math.min(85, Math.max(0,event.clientY-grip));
  crane.style.transform = 'translateY(' + offset + 'px) rotate(' + offset/10 + 'deg)';
};
crane.onlostpointercapture = () => {
  crane.style.removeProperty('transform');
  grip = null;
};

const planePath = [
  { transform: 'translate(-50%, -50%) scale(.38) rotate(-20deg)' },
  { transform: 'translate(-50%, -50%) scale(1)', offset: .18 },
  { transform: 'translate(14vw,-22vh) rotate(-14deg) scale(.74)', offset: .49 },
  { transform: 'translate(33vw,-26vh) rotate(27deg) scale(.57)',offset:.76 },
  { transform: 'translate(55vw,-14vh) rotate(50deg) scale(.44)' }
];
const boatPath = [
  { transform:'translate(-50%, -50%) scale(.38) rotate(-20deg)' },
  { transform:'translate(-50%, -50%) scale(1)',offset:.15 },
  { transform:'translate(calc(-50% + var(--landing)), calc(-43% + var(--water))) rotate(6deg) scale(.46)',offset:.47 },
  { transform:'translate(calc(-50% + var(--landing) * .92), calc(-55% + var(--water))) rotate(-7deg) scale(.45)',offset:.64 },
  { transform:'translate(calc(-50% + var(--landing) * .82), calc(-50% + var(--water))) rotate(4deg) scale(.43)',offset:.89,opacity:1 },
  { transform:'translate(calc(-50% + var(--landing) * .8), calc(-50% + var(--water))) scale(.40)', opacity:0 }
];

async function fold(button) {
  const plane = button.value === 'plane';
  travel.replaceChildren(button.querySelector('svg').cloneNode(true));
  const lake = matchMedia('(max-aspect-ratio:1/1)').matches ? .46 : .44;
  travel.style.setProperty('--water',theatre.clientHeight * lake + 'px');
  travel.style.setProperty('--landing', theatre.dataset.harbour === 'left' ? '18vw' : '-18vw');
  note.close();
  statusText.textContent = plane ? 'Your plane flew over the hills.' : 'Your boat sailed across the lake.';
  crane.disabled = true;
  const path = still.matches ? [{ transform:'translate(-50%, -50%)' }] : plane ? planePath : boatPath;
  const duration = still.matches ? 900 : plane ? 2600 : 3500;
  await travel.animate(path,{duration,easing:'ease-in-out'}).finished;
  travel.replaceChildren();
  theatre.classList.remove('busy');
  crane.disabled = false;
  crane.focus({preventScroll:true});
}
for(const button of document.querySelectorAll('.choices button')) {
  button.onclick = () => fold(button);
}

