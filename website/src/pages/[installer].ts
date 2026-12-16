// The installers are served from the site, so the install commands name a
// stable address. They are the repository's own files, never copies.
import type { APIRoute } from 'astro';
import sh from '../../../install.sh?raw';
import ps1 from '../../../install.ps1?raw';
const files: Record<string, string> = { 'install.sh': sh, 'install.ps1': ps1 };
export const getStaticPaths = () => Object.keys(files).map(installer => ({ params: { installer } }));
export const GET: APIRoute = ({ params }) =>
  new Response(files[params.installer!], { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
