export type Job = {
  id: string; company: string; role: string; location: string; mode: 'Remote'|'Hybrid'|'On-site';
  type: 'Internship'|'Full-time'; match: number; source: string; url: string; skills: string[]; posted: string;
};
export const seedJobs: Job[] = [
 {id:'sample-1',company:'Example AI Labs',role:'Backend Engineering Intern',location:'India',mode:'Remote',type:'Internship',match:94,source:'Sample data',url:'https://example.com/jobs/backend-intern',skills:['Python','FastAPI','PostgreSQL','Docker'],posted:'Sample'},
 {id:'sample-2',company:'Example Systems',role:'Software Engineer - New Grad',location:'Bengaluru, India',mode:'Hybrid',type:'Full-time',match:87,source:'Sample data',url:'https://example.com/jobs/new-grad',skills:['Java','Distributed Systems','SQL'],posted:'Sample'},
 {id:'sample-3',company:'Example DevTools',role:'Full Stack Developer Intern',location:'Worldwide',mode:'Remote',type:'Internship',match:82,source:'Sample data',url:'https://example.com/jobs/fullstack',skills:['TypeScript','React','Node.js'],posted:'Sample'}
];
