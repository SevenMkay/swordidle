(async () => {
  const sky=window.InkWeather, old=sky.get();
  const trial=window.WebGLBigWorld?.setWorldStorm || sky.trial;
  const frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const ready=async test=>{
      for(let i=0;i<18;i++){await frame();if(test())return true;}
      return false;
  };
  try {
      for(const weather of ['array','storm','tribulation','meteor','aurora','downpour','blizzard']){
          sky.set({weather});
          sky.strike(true);
          await frame();
      }
      sky.set({weather:'snow',style:'ink'});
      if(!await ready(()=>sky.snow.value>0&&sky.rain.value===0))return 'snow';
      trial(true);
      if(!await ready(()=>sky.rain.value>0&&sky.snow.value===0))return 'storm';
      trial(false);
      if(!await ready(()=>sky.snow.value>0&&sky.rain.value===0))return 'restore';
      sky.set({weather:'clear',style:'natural'});
      if(!await ready(()=>sky.snow.value===0&&sky.rain.value===0))return 'clear';
      return 'ok';
  }finally{
      trial(false);
      sky.set(old);
  }
})()
