import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

async function publicRepos() {
  const repos = [];
  for (let page = 1; ; page++) {
    const response = await fetch('https://api.github.com/users/GOne0816/repos?type=owner&sort=full_name&per_page=100&page=' + page, {
      headers: {'User-Agent':'GOne0816-profile', ...(process.env.PROFILE_TOKEN ? {Authorization:'Bearer '+process.env.PROFILE_TOKEN} : {})},
      signal: AbortSignal.timeout(30000)
    });
    if (!response.ok) throw Error('GitHub HTTP ' + response.status);
    const batch = await response.json();
    repos.push(...batch.filter(r => !r.private));
    if (batch.length < 100) return repos;
  }
}

const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export function chart(repos) {
  const total = repos.length;
  if (!total) throw Error('No public repos returned');
  const counts = new Map();
  for (const {language} of repos) counts.set(language,(counts.get(language) || 0)+1);
  const unknown = counts.get(null);
  counts.delete(null);
  const groups = [...counts].sort(([a,n],[b,m])=>m-n || a.localeCompare(b));
  if (unknown) groups.push(['Unclassified',unknown]);
  if (groups.length > 5) {
    const tail = groups.splice(4);
    groups.push(['Other',tail.reduce((sum,[,n])=>sum+n,0)]);
  }
  const colors = ['#FF998A','#99D6D7','#FFD0A4','#93BDE5','#8C9BAA'];
  const date = new Date().toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  const labels = groups.map(([name,n])=> (name.length>13 ? name.slice(0,12)+'…' : name)+'  '+n);
  const widths = labels.map(label=>label.length*9+36);
  const scale = Math.min(1,670/widths.reduce((a,b)=>a+b));
  let x=218, lx=218;
  const marks = groups.map(([,n],i)=>{
    const width=670*n/total;
    const color=colors[i];
    const mark=`<rect x="${x}" y="62" width="${Math.max(1,width-4)}" height="14" rx="5" fill="${color}"/>
<circle cx="${lx+6}" cy="111" r="5" fill="${color}"/><text x="${lx+18}" y="117" font-size="${17*scale}">${escape(labels[i])}</text>`;
    x+=width;
    lx+=widths[i]*scale;
    return mark;
  }).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="920" height="156" viewBox="0 0 920 156">
<title>${total} public repositories · ${escape(labels.join(', '))}</title>
<defs><linearGradient id="bg"><stop stop-color="#141C25"/><stop offset=".6" stop-color="#202333"/><stop offset="1" stop-color="#38242F"/></linearGradient></defs>
<rect x=".5" y=".5" width="919" height="155" rx="16" fill="url(#bg)" stroke="#344653"/>
<g font-family="Arial,sans-serif" fill="#EFF4F6">
<text x="30" y="72" font-size="48" font-weight="bold" fill="#99D6D7">${total}</text><text x="30" y="108" font-size="18">Public repos</text>
<path d="M186 28V128" stroke="#45505D"/>
<text x="218" y="40" font-weight="bold" font-size="19">Primary language by repository</text><text x="888" text-anchor="end" y="40" fill="#C5CED9" font-size="16">${date}</text>
${marks}
</g></svg>\n`;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync('assets/stats.svg',chart(await publicRepos()));
}
