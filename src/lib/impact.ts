type Style='shield'|'juice'|'earth'|'beam'|'prism'
const colors={shield:'#43ffcb',juice:'#ff8845',earth:'#995533',beam:'#ff66df',prism:'#74daff'}
export class Impact {
  private hits:{x:number;y:number;t:number}[]=[]
  constructor(private style:Style){}
  hit(x:number,y:number){
    this.hits.push({x,y,t:performance.now()})
    if(this.hits.length>6)this.hits.shift()
  }
  draw(g:CanvasRenderingContext2D,now:number){
    while(this.hits.length && now-this.hits[0].t>420)this.hits.shift()
    for(const {x,y,t} of this.hits){
      const u=Math.max(0,(now-t)/420), r=18+92*(1-(1-u)**3)
      g.save()
      g.translate(x,y)
      g.globalAlpha=(1-u)**2
      g.lineWidth=5
      g.strokeStyle=colors[this.style]
      if(this.style==='shield'){
        for(let k=0;k<2;k++){
          g.beginPath()
          for(let i=0;i<=6;i++) g.lineTo(Math.cos(i*Math.PI/3)*(r+k*12), Math.sin(i*Math.PI/3)*(r+k*12))
          g.stroke()
          g.strokeStyle='white'
        }
      }else if(this.style==='beam'){
        g.globalCompositeOperation='lighter'
        for(const side of [-1,1]){
          g.fillStyle=side===1?'#7038ff77':'#00ddff77'
          g.beginPath(); g.moveTo(0,0);g.lineTo(side*r*2,-900);g.lineTo(side*r*5,-900);g.fill()
        }
      }else if(this.style==='prism'){
        for(let i=0;i<6;i++){
          g.strokeStyle='hsl('+60*i+',95%,72%)'
          g.beginPath();g.arc(0,0,r,i*Math.PI/3+u,(i+1)*Math.PI/3+u);g.stroke()
        }
      }else{
        for(let i=0;i<10;i++){
          const angle=i*Math.PI/5
          g.fillStyle=i%2?colors[this.style]:this.style==='earth'?'#d59962':'#ffda56'
          g.beginPath()
          g.ellipse(Math.cos(angle)*r,Math.sin(angle)*r+155*u*u-45*u,12-i%4,5,angle+u,0,Math.PI*2)
          g.fill()
        }
      }
      g.restore()
    }
  }
}
