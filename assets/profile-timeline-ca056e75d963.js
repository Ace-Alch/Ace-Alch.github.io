import{r as e}from"./rolldown-runtime-S-ySWqyJ.js";import{i as t,r as n}from"./framework-CXnKph_e.js";var r=e(t(),1),i=n();function a({children:e,className:t=``}){let n=(0,r.useRef)(null);return(0,r.useEffect)(()=>{let e=n.current;if(!e||matchMedia(`(prefers-reduced-motion: reduce)`).matches)return;let t=new IntersectionObserver(([n])=>{n.isIntersecting&&(e.dataset.revealed=`true`,t.disconnect())},{threshold:.06});return e.dataset.animate=`true`,t.observe(e),()=>t.disconnect()},[]),(0,i.jsx)(`div`,{ref:n,className:`reveal ${t}`,children:e})}function s(){return null}function c({items:e}){const timeline=(0,r.useRef)(null);
(0,r.useEffect)(()=>{
  const section=timeline.current?.closest('#education');
  if(!section)return;
  let disposed=false,cleanup;
  import('./education-route-7502ddb1df54.mjs').then(module=>{
    if(!disposed)cleanup=module.mountEducation(section);
  }).catch(error=>console.warn('Education road could not load.',error));
  return ()=>{disposed=true;cleanup?.()};
},[]);
return(0,i.jsx)(`div`,{ref:timeline,className:`career-timeline`,children:e.map(e=>(0,i.jsxs)(`details`,{className:`career-entry`,children:[(0,i.jsxs)(`summary`,{children:[(0,i.jsx)(`span`,{className:`career-date`,children:e.period}),(0,i.jsxs)(`span`,{className:`career-title`,children:[(0,i.jsx)(`span`,{className:`eyebrow`,children:e.organization}),(0,i.jsx)(`strong`,{children:e.role}),(0,i.jsx)(`small`,{children:e.duration})]}),(0,i.jsx)(`span`,{className:`expand-symbol`,"aria-hidden":`true`})]}),(0,i.jsx)(`div`,{className:`career-details`,children:(0,i.jsx)(`ul`,{children:e.points.map(e=>(0,i.jsx)(`li`,{children:e},e))})})]},e.role))})}export{c as CareerTimeline,s as ProfileCode,a as Reveal};