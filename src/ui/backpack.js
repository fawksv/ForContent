export const BACKPACK_SLOTS=9;
export function mountBackpack(root){if(!root)return root;root.innerHTML='<div class="backpack-panel" role="dialog" aria-label="背包"><div class="backpack-grid" id="supply-grid" role="grid">'+Array.from({length:9},(_,i)=>'<button class="backpack-slot" role="gridcell" data-slot="'+i+'" aria-label="空格"></button>').join('')+'</div></div>';return root;}
export function setBackpackOpen(root,open){if(root)root.hidden=!open;}
