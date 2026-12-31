/* Made by make-levels.js, checked by check.js. g: glasses bottom to top, e: empty glasses, h: how many glasses start covered,
   v: colours to serve first, par: pours in the solver's best answer. */
const SB_LEVELS = [
  {"g":"ddff ddff","e":1,"h":0,"v":"","par":3},
  {"g":"baab hbhh aahb","e":2,"h":0,"v":"","par":7},
  {"g":"aifh hafa hffi aihi","e":2,"h":0,"v":"","par":13},
  {"g":"gdda aafg agff fddg","e":2,"h":0,"v":"","par":10},
  {"g":"acgc agff acfb cgbb bfga","e":2,"h":0,"v":"","par":15},
  {"g":"effe addf bfea bade bdba","e":2,"h":2,"v":"","par":15},
  {"g":"gedg eaha egda gade hdhh","e":2,"h":3,"v":"","par":17},
  {"g":"baih cabg bgac gicb gaci hhih","e":2,"h":0,"v":"","par":20},
  {"g":"dddf iihh ifch fchd ifcc","e":2,"h":0,"v":"h","par":13},
  {"g":"aaid aiie cfef effi cdcd dcea","e":2,"h":0,"v":"i","par":18},
  {"g":"aggb cbba habc hhcc higi aiig","e":2,"h":3,"v":"","par":16},
  {"g":"didh chah dcga ehci gege eaag icdi","e":2,"h":0,"v":"","par":23},
  {"g":"bddi bdbf dgef fiae aage igae ifgb","e":2,"h":0,"v":"e","par":22},
  {"g":"cggh cidf cbdh cbif fdih fdhi gbbg","e":2,"h":4,"v":"","par":23},
  {"g":"ifaa ebhh fice habf ebhb ccia eicf","e":2,"h":4,"v":"c","par":21},
  {"g":"faab bfgg iffi abee acdd ibed dggc icec","e":2,"h":0,"v":"","par":21},
  {"g":"fccf iace ehad iceb hida ddbf ihah bbfe","e":2,"h":0,"v":"ab","par":24},
  {"g":"abad dcgb dcbb fgcd hgci ifaa iffi hhgh","e":2,"h":5,"v":"","par":24},
  {"g":"bffi gcae gchc adia fgeh bbee ghih bdad idcf","e":2,"h":5,"v":"","par":29},
  {"g":"dehc hade dicc hged bgaa effg cbii baig ffbh","e":2,"h":6,"v":"fe","par":26}
];
if (typeof module !== 'undefined') module.exports = SB_LEVELS;
