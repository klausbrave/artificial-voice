import vork;
struct Inputs {}
CameraRay camera(CameraContext ctx, Inputs inputs) {
    float longitude = (ctx.uv.x - 0.5) * 6.283185307;
    float latitude = (0.5 - ctx.uv.y) * 3.141592654;
    CameraRay ray = {};
    ray.origin = ctx.origin;
    ray.direction = float3(cos(longitude) * cos(latitude), sin(latitude), sin(longitude) * cos(latitude));
    ray.t_min = 0.01;
    ray.t_max = 100.0;
    return ray;
}
