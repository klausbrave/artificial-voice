const releaseArchive = "https://github.com/klausbrave/artificial-voice/archive/refs/tags/v1.0.0.zip";

export default {
  fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === "/source.zip" || pathname === "/speak-spell/source.zip") {
      return Response.redirect(releaseArchive, 302);
    }
    return env.ASSETS.fetch(request);
  },
};
