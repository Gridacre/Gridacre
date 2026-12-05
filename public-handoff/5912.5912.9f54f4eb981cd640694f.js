!function(){try{var r="undefined"!=typeof window?window:"undefined"!=typeof global?global:"undefined"!=typeof globalThis?globalThis:"undefined"!=typeof self?self:{};r.SENTRY_RELEASE={id:"5e8e5dc06aa42ded5811005ddc9477c7a3ee30fa"};var e=(new r.Error).stack;e&&(r._sentryDebugIds=r._sentryDebugIds||{},r._sentryDebugIds[e]="6de8a8db-0a33-4340-9405-409f86c625ce",r._sentryDebugIdIdentifier="sentry-dbid-6de8a8db-0a33-4340-9405-409f86c625ce")}catch(r){}}(),(self.webpackChunkusers=self.webpackChunkusers||[]).push([[5912],{46831(r,e,t){t.d(e,{A:()=>c});var a=t(96540),o=t(34164),n=t(75659),i=t(33551),s=t(11848),l=t(25669),d=t(61435),u=t(28102),b=t(74848);const f=(0,s.Ay)(i.A,{name:"MuiDialogTitle",slot:"Root",overridesResolver:(r,e)=>e.root})({padding:"16px 24px",flex:"0 0 auto"}),c=a.forwardRef(function(r,e){const t=(0,l.b)({props:r,name:"MuiDialogTitle"}),{className:i,id:s,...c}=t,p=t,m=(r=>{const{classes:e}=r;return(0,n.A)({root:["root"]},d.t,e)})(p),{titleId:y=s}=a.useContext(u.A);return(0,b.jsx)(f,{component:"h2",className:(0,o.A)(m.root,i),ownerState:p,ref:e,variant:"h6",id:s??y,...c})})},87458(r,e,t){t.d(e,{A:()=>B});var a=t(96540),o=t(34164),n=t(75659),i=t(47820),s=t(51303),l=t(17437),d=t(11848),u=t(57305),b=t(78660),f=t(25669),c=t(28466),p=t(38413),m=t(31609);function y(r){return(0,m.Ay)("MuiLinearProgress",r)}(0,p.A)("MuiLinearProgress",["root","colorPrimary","colorSecondary","determinate","indeterminate","buffer","query","dashed","dashedColorPrimary","dashedColorSecondary","bar","bar1","bar2","barColorPrimary","barColorSecondary","bar1Indeterminate","bar1Determinate","bar1Buffer","bar2Indeterminate","bar2Buffer"]);var v=t(74848);const g=l.i7`
  0% {
    left: -35%;
    right: 100%;
  }

  60% {
    left: 100%;
    right: -90%;
  }

  100% {
    left: 100%;
    right: -90%;
  }
`,h="string"!=typeof g?l.AH`
        animation: ${g} 2.1s cubic-bezier(0.65, 0.815, 0.735, 0.395) infinite;
      `:null,A=l.i7`
  0% {
    left: -200%;
    right: 100%;
  }

  60% {
    left: 107%;
    right: -8%;
  }

  100% {
    left: 107%;
    right: -8%;
  }
`,w="string"!=typeof A?l.AH`
        animation: ${A} 2.1s cubic-bezier(0.165, 0.84, 0.44, 1) 1.15s infinite;
      `:null,C=l.i7`
  0% {
    opacity: 1;
    background-position: 0 -23px;
  }

  60% {
    opacity: 0;
    background-position: 0 -23px;
  }

  100% {
    opacity: 1;
    background-position: -200px -23px;
  }
`,S="string"!=typeof C?l.AH`
        animation: ${C} 3s infinite linear;
      `:null,k=(r,e)=>r.vars?r.vars.palette.LinearProgress[`${e}Bg`]:"light"===r.palette.mode?(0,i.a)(r.palette[e].main,.62):(0,i.e$)(r.palette[e].main,.5),$=(0,d.Ay)("span",{name:"MuiLinearProgress",slot:"Root",overridesResolver:(r,e)=>{const{ownerState:t}=r;return[e.root,e[`color${(0,c.A)(t.color)}`],e[t.variant]]}})((0,u.A)(({theme:r})=>({position:"relative",overflow:"hidden",display:"block",height:4,zIndex:0,"@media print":{colorAdjust:"exact"},variants:[...Object.entries(r.palette).filter((0,b.A)()).map(([e])=>({props:{color:e},style:{backgroundColor:k(r,e)}})),{props:({ownerState:r})=>"inherit"===r.color&&"buffer"!==r.variant,style:{"&::before":{content:'""',position:"absolute",left:0,top:0,right:0,bottom:0,backgroundColor:"currentColor",opacity:.3}}},{props:{variant:"buffer"},style:{backgroundColor:"transparent"}},{props:{variant:"query"},style:{transform:"rotate(180deg)"}}]}))),x=(0,d.Ay)("span",{name:"MuiLinearProgress",slot:"Dashed",overridesResolver:(r,e)=>{const{ownerState:t}=r;return[e.dashed,e[`dashedColor${(0,c.A)(t.color)}`]]}})((0,u.A)(({theme:r})=>({position:"absolute",marginTop:0,height:"100%",width:"100%",backgroundSize:"10px 10px",backgroundPosition:"0 -23px",variants:[{props:{color:"inherit"},style:{opacity:.3,backgroundImage:"radial-gradient(currentColor 0%, currentColor 16%, transparent 42%)"}},...Object.entries(r.palette).filter((0,b.A)()).map(([e])=>{const t=k(r,e);return{props:{color:e},style:{backgroundImage:`radial-gradient(${t} 0%, ${t} 16%, transparent 42%)`}}})]})),S||{animation:`${C} 3s infinite linear`}),I=(0,d.Ay)("span",{name:"MuiLinearProgress",slot:"Bar1",overridesResolver:(r,e)=>{const{ownerState:t}=r;return[e.bar,e.bar1,e[`barColor${(0,c.A)(t.color)}`],("indeterminate"===t.variant||"query"===t.variant)&&e.bar1Indeterminate,"determinate"===t.variant&&e.bar1Determinate,"buffer"===t.variant&&e.bar1Buffer]}})((0,u.A)(({theme:r})=>({width:"100%",position:"absolute",left:0,bottom:0,top:0,transition:"transform 0.2s linear",transformOrigin:"left",variants:[{props:{color:"inherit"},style:{backgroundColor:"currentColor"}},...Object.entries(r.palette).filter((0,b.A)()).map(([e])=>({props:{color:e},style:{backgroundColor:(r.vars||r).palette[e].main}})),{props:{variant:"determinate"},style:{transition:"transform .4s linear"}},{props:{variant:"buffer"},style:{zIndex:1,transition:"transform .4s linear"}},{props:({ownerState:r})=>"indeterminate"===r.variant||"query"===r.variant,style:{width:"auto"}},{props:({ownerState:r})=>"indeterminate"===r.variant||"query"===r.variant,style:h||{animation:`${g} 2.1s cubic-bezier(0.65, 0.815, 0.735, 0.395) infinite`}}]}))),P=(0,d.Ay)("span",{name:"MuiLinearProgress",slot:"Bar2",overridesResolver:(r,e)=>{const{ownerState:t}=r;return[e.bar,e.bar2,e[`barColor${(0,c.A)(t.color)}`],("indeterminate"===t.variant||"query"===t.variant)&&e.bar2Indeterminate,"buffer"===t.variant&&e.bar2Buffer]}})((0,u.A)(({theme:r})=>({width:"100%",position:"absolute",left:0,bottom:0,top:0,transition:"transform 0.2s linear",transformOrigin:"left",variants:[...Object.entries(r.palette).filter((0,b.A)()).map(([e])=>({props:{color:e},style:{"--LinearProgressBar2-barColor":(r.vars||r).palette[e].main}})),{props:({ownerState:r})=>"buffer"!==r.variant&&"inherit"!==r.color,style:{backgroundColor:"var(--LinearProgressBar2-barColor, currentColor)"}},{props:({ownerState:r})=>"buffer"!==r.variant&&"inherit"===r.color,style:{backgroundColor:"currentColor"}},{props:{color:"inherit"},style:{opacity:.3}},...Object.entries(r.palette).filter((0,b.A)()).map(([e])=>({props:{color:e,variant:"buffer"},style:{backgroundColor:k(r,e),transition:"transform .4s linear"}})),{props:({ownerState:r})=>"indeterminate"===r.variant||"query"===r.variant,style:{width:"auto"}},{props:({ownerState:r})=>"indeterminate"===r.variant||"query"===r.variant,style:w||{animation:`${A} 2.1s cubic-bezier(0.165, 0.84, 0.44, 1) 1.15s infinite`}}]}))),B=a.forwardRef(function(r,e){const t=(0,f.b)({props:r,name:"MuiLinearProgress"}),{className:a,color:i="primary",value:l,valueBuffer:d,variant:u="indeterminate",...b}=t,p={...t,color:i,variant:u},m=(r=>{const{classes:e,variant:t,color:a}=r,o={root:["root",`color${(0,c.A)(a)}`,t],dashed:["dashed",`dashedColor${(0,c.A)(a)}`],bar1:["bar","bar1",`barColor${(0,c.A)(a)}`,("indeterminate"===t||"query"===t)&&"bar1Indeterminate","determinate"===t&&"bar1Determinate","buffer"===t&&"bar1Buffer"],bar2:["bar","bar2","buffer"!==t&&`barColor${(0,c.A)(a)}`,"buffer"===t&&`color${(0,c.A)(a)}`,("indeterminate"===t||"query"===t)&&"bar2Indeterminate","buffer"===t&&"bar2Buffer"]};return(0,n.A)(o,y,e)})(p),g=(0,s.I)(),h={},A={bar1:{},bar2:{}};if(("determinate"===u||"buffer"===u)&&void 0!==l){h["aria-valuenow"]=Math.round(l),h["aria-valuemin"]=0,h["aria-valuemax"]=100;let r=l-100;g&&(r=-r),A.bar1.transform=`translateX(${r}%)`}if("buffer"===u&&void 0!==d){let r=(d||0)-100;g&&(r=-r),A.bar2.transform=`translateX(${r}%)`}return(0,v.jsxs)($,{className:(0,o.A)(m.root,a),ownerState:p,role:"progressbar",...h,ref:e,...b,children:["buffer"===u?(0,v.jsx)(x,{className:m.dashed,ownerState:p}):null,(0,v.jsx)(I,{className:m.bar1,ownerState:p,style:A.bar1}),"determinate"===u?null:(0,v.jsx)(P,{className:m.bar2,ownerState:p,style:A.bar2})]})})}}]);