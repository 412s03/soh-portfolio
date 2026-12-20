(() => {
  const board=document.querySelector('.board'), slider=board.querySelector('input');
  const phone=document.querySelector('[data-azdemo] .azp-device');
  for(const host of board.querySelectorAll('.study-phone')){
    const copy=phone.cloneNode(true);
    copy.inert=true;
    copy.querySelectorAll('[id]').forEach(node=>node.removeAttribute('id'));
    host.append(copy);
  }
  function resize(){board.style.setProperty('--scale',board.offsetWidth/720)}
  resize();
  new ResizeObserver(resize).observe(board);
  const [draft,built]=board.querySelectorAll('.layer');
  const seam=board.querySelector('.seam');
  function display(n){
    draft.style.clipPath='inset(0 '+(100-n)+'% 0 0)';
    built.style.clipPath='inset(0 0 0 '+n+'%)';
    seam.style.left=n+'%';
    slider.value=n;
    slider.setAttribute('aria-valuetext','設計図 '+n+'%、完成画面 '+(100-n)+'%');
  }
  slider.oninput=()=>display(+slider.value);
  slider.onpointermove=e=>{
    if(e.pointerType!=='mouse'||e.buttons||reduced||!e.movementX)return;
    display(Math.round(Math.max(0,Math.min(100,100*e.offsetX/slider.clientWidth))));
  };
  document.querySelectorAll('[data-split]').forEach(b=>b.onclick=()=>display(+b.dataset.split));
  display(49);
})();

if(new URLSearchParams(location.search).get("role")==="manager"){
  document.querySelector('#demo [data-azrole="森"]').click();
}
