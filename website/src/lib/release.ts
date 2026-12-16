// The release the installers would install, as CI finds it (NEX_RELEASE, e.g.
// "0.1.0"). Empty until one is published: the page then says how to build Nex
// instead of showing commands that would find nothing.
export const release = (process.env.NEX_RELEASE ?? '').replace(/^v/, '');
