// Only restyle startup. Later notices and recovery actions use the native UI.
for(const node of document.querySelectorAll('[data-ww-loading]')){
  if(node.id==='scene-loader')continue; // Reused for each page lookup.
  function sync(){
    if(node.hidden || node.classList.contains('error') || !node.textContent.trim() ||
       node.querySelector('#recovery:not([hidden])') || [...node.querySelectorAll('button')].some(button=>!button.closest('[hidden]')) ||
       /unable|cannot|could not|unavailable|failed|error|please open|taking longer|실패|오류/i.test(node.textContent)){
      node.removeAttribute('data-ww-loading');
      observer.disconnect();
    }
  }
  const observer=new MutationObserver(sync);
  observer.observe(node,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['hidden','class']});
  sync();
}
