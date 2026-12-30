const $ = s=>document.querySelector(s)
const menu = $('.menu')
function menuOpen(state) {
  menu.setAttribute('aria-expanded',state)
  $('#nav').classList.toggle('visible',state)
}
menu.onclick = () => menuOpen(menu.getAttribute('aria-expanded')!=='true')
document.addEventListener('click', e=>{if(!menu.contains(e.target)) menuOpen(false)})
document.addEventListener('keydown', e=>{if(e.key === 'Escape') menuOpen(false)})
const links = [...$('#nav').children]
function highlight(){
  const threshold = innerHeight*.35
  let active = links.filter(a=>$(a.hash).getBoundingClientRect().top <= threshold).at(-1)
  if (scrollY + innerHeight >= document.documentElement.scrollHeight - 4) active=links.at(-1)
  links.forEach(a=> a===active?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'))
}
window.addEventListener('scroll',highlight,{passive:true})
window.addEventListener('resize',highlight)
highlight()

const clip=$('video')
function openPanel(id){
  $('dialog[open]')?.close()
  document.getElementById(id).showModal()
  if(id==='preview') clip.play().catch(()=>{})
}
for (const btn of document.querySelectorAll('[data-open]')) btn.onclick=()=>openPanel(btn.dataset.open)
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.querySelector('[data-close]').onclick=()=>dialog.close()
  dialog.addEventListener('click', e=>{if(e.target===dialog)dialog.close()})
}
$('#preview').addEventListener('close',()=>{clip.pause();clip.currentTime=0})
for (const link of document.querySelectorAll('[data-play]')) link.addEventListener('click', e=>{
  if (matchMedia('(max-width: 740px), (pointer: coarse) and (hover: none)').matches && !matchMedia('(any-pointer: fine)').matches) {
    e.preventDefault()
    openPanel('desktop')
  }
})

const topics = [...document.querySelectorAll('#topics details')]
const photo=$('.guideShot img')
for(const topic of topics){
  topic.querySelector('summary').onclick = e=> {
    if(topic.open) { e.preventDefault(); return }
    for(const row of topics) row.open=false
    photo.src='media/'+topic.dataset.shot+'.jpg'
    photo.alt=topic.dataset.caption
  }
}
for (const btn of document.querySelectorAll('.shot')) btn.onclick=()=>{
  const src=btn.querySelector('img')
  $('#viewer img').src=src.src
  $('#viewer img').alt=src.alt
  $('#caption').textContent=src.alt
  openPanel('viewer')
}
