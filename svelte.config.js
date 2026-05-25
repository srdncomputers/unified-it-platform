import adapter from '@sveltejs/adapter-vercel';

export default {
  kit: {
    adapter: adapter({
      runtime: 'nodejs20.x',
      maxDuration: 60    // 60 sec for AI streaming on Pro plan
    })
  }
};
