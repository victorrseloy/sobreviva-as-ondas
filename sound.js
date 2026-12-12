'use strict';
// Sons sintetizados em tempo real. O jogo também funciona sem áudio ou vibração.
const Sound=(()=>{
  let ctx,volume,noise,muted=false;
  const control=document.getElementById('sound');
  try{muted=localStorage.getItem('ondas-mudo')==='1';}catch{}
  function refresh(){
    control.classList.toggle('muted',muted);
    control.title=muted?'Ativar som (M)':'Silenciar (M)';
    control.setAttribute('aria-label',control.title);
    if(volume) volume.gain.value=muted?0:.46;
  }
  refresh();
  function unlock(){
    if(muted) return;
    try{
      if(!ctx){
        const Audio=window.AudioContext||window.webkitAudioContext;
        if(!Audio) return;
        ctx=new Audio();
        volume=ctx.createGain();
        volume.connect(ctx.destination);
        refresh();
        noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.42),ctx.sampleRate);
        const data=noise.getChannelData(0);
        for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
      }
      if(ctx.state==='suspended') ctx.resume().catch(()=>{});
    }catch{}
  }
  for(const event of ['pointerdown','keydown']) window.addEventListener(event,unlock,{capture:true});
  function envelope(source,start,length,gain){
    const env=ctx.createGain();
    env.gain.setValueAtTime(.0001,start);
    env.gain.exponentialRampToValueAtTime(gain,start+.008);
    env.gain.exponentialRampToValueAtTime(.0001,start+length);
    source.connect(env);env.connect(volume);
  }
  function note(f,end,duration,level=.22,offset=0,wave='sine'){
    const t=ctx.currentTime+offset;
    const oscillator=ctx.createOscillator();
    oscillator.type=wave;
    oscillator.frequency.setValueAtTime(f,t);
    oscillator.frequency.exponentialRampToValueAtTime(end,t+duration);
    envelope(oscillator,t,duration,level);
    oscillator.start(t);oscillator.stop(t+duration+.01);
  }
  function rustle(level,cutoff,length){
    const s=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
    s.buffer=noise;
    filter.type='lowpass';filter.frequency.value=cutoff;
    s.connect(filter);
    envelope(filter,ctx.currentTime,length,level);
    s.start();s.stop(ctx.currentTime+length);
  }
  function melody(notes,step=.088){
    notes.forEach((f,i)=>note(f,f,.32,.19,i*step,'triangle'));
  }
  function play(event,n=0){
    if(muted||!ctx||ctx.state!=='running') return;
    switch(event){
      case 'tick':note(570,800,.065,.13);break;
      case 'shot':
        note((n?670:490)+Math.random()*80,135,.112,.14);
        note(290,85,.071,.064,0,'triangle');
        break;
      case 'hit':note(186,78,.093,.19,0,'triangle');rustle(.15,2700,.07);break;
      case 'pop':
        note(289+n*49,920+n*80,.102,.2);
        note(160,88,.13,.16,0,'triangle');rustle(.17,1450,.12);break;
      case 'dash':rustle(.36,1600,.31);note(130,720,.17,.12);break;
      case 'damage':note(220,48,.24,.31,0,'sawtooth');rustle(.35,1200,.27);break;
      case 'down':melody([392,294,220]);break;
      case 'power':melody([523,784,1046,1318],.065);break;
      case 'revive':melody([330,494,659,988]);break;
      case 'pause':melody([700,520],.06);break;
      case 'resume':melody([520,700],.06);break;
      case 'danger':note(187,91,.3,.2,0,'triangle');break;
      case 'wave':melody([392,523,659,784]);break;
      case 'clear':melody([659,784,988,1318],.094);break;
      case 'over':melody([392,330,294,247,196],.155);break;
    }
  }
  control.onclick=()=>{
    muted=!muted;
    try{localStorage.setItem('ondas-mudo',muted?'1':'0');}catch{}
    refresh();unlock();play('resume');
  };
  function vibrate(pad,length,strong,weak=.2){
    try{
      const motor=pad?.vibrationActuator;
      if(motor?.playEffect){
        motor.playEffect('dual-rumble',{startDelay:0,duration:length,strongMagnitude:strong,weakMagnitude:weak})?.catch(()=>{});
      }else pad?.hapticActuators?.[0]?.pulse(strong,length)?.catch(()=>{});
    }catch{}
  }
  return {play,unlock,vibrate};
})();
