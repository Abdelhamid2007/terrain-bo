'use strict';
/* Petits conforts d'interface : barre d'outils qui signale qu'elle défile, bouton « Retour » d'Android qui ferme les fenêtres */
{
const $=s=>document.querySelector(s);

/* Barre du bas : fondu sur le bord quand d'autres outils sont cachés à droite (à gauche en arabe) */
const bar=$('.bar');
function plus(){if(!bar)return;const max=bar.scrollWidth-bar.clientWidth,x=Math.abs(bar.scrollLeft);bar.classList.toggle('more',max>4&&x<max-4)}
if(bar){bar.addEventListener('scroll',plus,{passive:true});window.addEventListener('resize',plus);new MutationObserver(plus).observe(bar,{subtree:true,attributes:true,childList:true});setTimeout(plus,300)}

/* Application Android : le bouton « Retour » ferme d'abord la fenêtre ouverte au lieu de quitter l'application */
const App=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.App;
function fermerOuvert(){
  if(document.documentElement.classList.contains('locked'))return true;
  const m=[...document.querySelectorAll('.modal.open')].pop();if(m){m.classList.remove('open');return true}
  const a=$('aside.open');if(a){a.classList.remove('open');document.body.classList.remove('side');return true}
  return false}
if(App&&App.addListener)App.addListener('backButton',({canGoBack})=>{if(fermerOuvert())return;if(canGoBack)history.back();else App.exitApp&&App.exitApp()});
}
