import {fetchWeather, WEATHER_MAX_AGE} from './weather.js';
import {fetchWater, WATER_MAX_AGE} from './water.js';
import {fetchEvents, EONET_DAYS} from './eonet.js';
import {fetchQuakes, QUAKES_MAX_AGE} from './feeds.js';
import {fetchStation, fetchAurora, NOAA} from './space.js';

const min=60000, day=1440*min;
export const providers={
  weather:{label:'Open-Meteo', url:'https://open-meteo.com/', interval:15*min,
    load:fetchWeather, ttl:WEATHER_MAX_AGE, pointAge:()=>WEATHER_MAX_AGE},
  water:{label:'PEGELONLINE', url:'https://pegelonline.wsv.de/',interval:10*min,
    load:fetchWater, ttl:WATER_MAX_AGE, pointAge:()=>WATER_MAX_AGE},
  quakes:{label:'USGS',url:'https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php',
    interval:5*min,ttl:QUAKES_MAX_AGE,load:async options=>{
      const data=await fetchQuakes(options);
      return {...data,points:data.points.map(p=>({...p,layer:'quakes',source:'USGS'}))};
    }},
  events:{label:'NASA EONET',url:'https://eonet.gsfc.nasa.gov/', interval:30*min,
    load:fetchEvents,ageFromReceipt:true,pointAge:p=>EONET_DAYS[p.layer]*day,ttl:60*min},
  iss:{label:'Where the ISS at?',url:'https://wheretheiss.at/',interval:15000,
    load:fetchStation,ttl:min},
  aurora:{label:'NOAA',url:NOAA,interval:5*min,load:fetchAurora,ttl:120*min}
};

// One state and one request per provider, independent of how many layers subscribe.
export class LiveSource {
  constructor(config,changed,now=Date.now){
    this.config=config;
    this.changed=changed;
    this.now=now;
    this.active=false;
    this.controller=null;
    this.snapshot=null;
    this.failure=false;
    this.attempt=-Infinity;
  }
  setActive(on){
    if(this.active===on)return;
    this.active=on;
    if(!on){
      this.controller?.abort();
      this.controller=null;
      // Retain a fresh in-memory snapshot for quick re-enabling, never display when off.
      if(!this.snapshot)this.attempt=-Infinity;
      return;
    }
    this.check();
  }
  get data(){return this.active?this.snapshot:null;}
  check(visible=true){
    if(!this.active)return;
    const now=this.now(), data=this.snapshot;
    if(data){
      const expired=now>data.deadline || now<data.received-60000;
      const filtered=this.config.pointAge?
        data.points.filter(p=>now-p.time<=this.config.pointAge(p)):data.points;
      if(expired || (!filtered.length && data.points.length)){
        this.snapshot=null;this.failure=true;this.attempt=-Infinity;
        this.changed(true);
      }else if(filtered.length!==data.points.length){
        this.snapshot={...data,points:filtered};this.changed(true);
      }
    }
    if(visible && !this.controller && now-this.attempt>=this.config.interval)return this.refresh();
  }
  async refresh(){
    if(!this.active || this.controller)return;
    const job=new AbortController();
    this.controller=job;
    this.attempt=this.now();
    this.changed(false);
    try{
      const data=await this.config.load({signal:job.signal});
      if(job!==this.controller)return;
      const received=this.now();
      // EONET has no generation timestamp. Age individual reports separately.
      const base=this.config.ageFromReceipt?received:data.updated??received;
      const deadline=Math.min(base+this.config.ttl,data.forecast?data.forecast+30*min:Infinity);
      if(received>deadline)throw Error('Expired response');
      this.snapshot={...data,received,deadline};
      this.failure=false;
    }catch{
      if(job!==this.controller)return;
      this.failure=true;
      this.snapshot=null;
    }finally{
      if(job===this.controller){this.controller=null;this.changed(true);}
    }
  }
}
